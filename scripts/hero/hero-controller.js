import * as T from '../vendor/three.module.js';
import { projects, layout, stationHeight } from './projects.js';
import { createMonitor, peripherals } from './monitors.js';
import { beginFlight, updateFlight } from './transitions.js';

export async function startHero(host) {
  host.parentElement.style.setProperty('--rig', stationHeight);
  const renderer = new T.WebGLRenderer({
    antialias: true,
    alpha: true,
    powerPreference: 'low-power',
  });

  renderer.setClearColor(0x030303, 0);
  renderer.outputColorSpace = T.SRGBColorSpace;
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(43, 1, 0.05, 100);
  const home = new T.Vector3();
  scene.add(new T.HemisphereLight(0xffffff, 0x222334, 0.48));
  const light = new T.DirectionalLight(0xffffff, 0.7);
  light.position.set(-5, 8, 6);
  scene.add(light);
  const fill = new T.PointLight(0xffffff, 0.5, 5);
  fill.position.set(3, -2, 4);
  scene.add(fill);
  const rim = new T.DirectionalLight(0xdce6ff, 2.65);
  rim.position.set(1, 5, -3);
  scene.add(rim);
  const monitors = await Promise.all(projects.map(createMonitor));
  await document.fonts.load('600 18px InterMotion', 'SEKRET Работы').catch(() => {});
  monitors.forEach((m) => scene.add(m));
  const edge = new T.DirectionalLight(0x8c122b, 1.95);
  edge.position.set(6, 0, -2);
  scene.add(edge);
  const desk = peripherals();
  scene.add(desk);
  host.append(renderer.domElement);
  let drawn = false;
  const media = matchMedia('(prefers-reduced-motion: reduce)');
  let paused = media.matches;
  media.addEventListener('change', () => {
    paused = media.matches;
    wake();
  });
  let mobile = false,
    visible = true,
    raf = 0,
    flight = null,
    hover = null,
    last = 0,
    finished = false;
  const pointer = new T.Vector2(0, 0),
    ray = new T.Raycaster();

  // Hit-test the unscaled station with a fixed lens. A moving bezel cannot
  // repeatedly pick and unpick itself under a stationary pointer.
  const neutral = camera.clone();
  const targets = monitors.map(({ userData }) => {
    const target = new T.Mesh(userData.screen.geometry, userData.material);
    target.userData.screen = userData.screen;
    return target;
  });
  const drift = new T.Vector2();
  const aim = new T.Vector3();
  const bounce = new T.PointLight(0xb9c4ed, 4, 9);
  bounce.position.set(0, -1.2, 2);
  scene.add(bounce);
  const sampler = document.createElement('canvas');
  sampler.width = sampler.height = 1;
  const sample = sampler.getContext('2d', { willReadFrequently: true });
  const reflection = new T.Color();
  let measured = 0,
    settle = 0;
  // Only one decoder runs. NODA takes over the feed on hover.
  const films = [3, 4].map((index) => {
    const panel = monitors[index].userData.material,
      still = panel.map;
    const film = document.createElement('video');
    film.muted = true;
    film.loop = true;
    film.playsInline = true;
    film.preload = 'none';
    const feed = new T.VideoTexture(film);
    feed.colorSpace = T.SRGBColorSpace;
    // Between pointer gestures render only newly decoded frames.
    let callback;
    function tick() {
      if (film.paused) return;
      wake();
      callback = film.requestVideoFrameCallback(tick);
    }
    film.onplaying = () => {
      if (film.requestVideoFrameCallback) {
        if (callback !== undefined) film.cancelVideoFrameCallback(callback);
        tick();
      }
      if (!film.paused) {
        panel.map = feed;
        wake();
      }
    };
    film.onerror = () => {
      panel.map = still;
      wake();
    };
    return { panel, still, film, index };
  });
  function playback() {
    const play =
      visible && !document.hidden && !paused && !finished && !navigator.connection?.saveData;
    const selected = hover === screens[4] ? 4 : 3;
    for (const { panel, still, film, index } of films) {
      if (!play || index !== selected) {
        film.pause();
        panel.map = still;
        continue;
      }
      if (!film.src) film.src = index === 3 ? 'assets/work/screen.mp4' : 'assets/work/noda.mp4';
      if (film.paused)
        film.play().catch(() => {
          panel.map = still;
        });
    }
  }
  media.addEventListener('change', playback);
  document.addEventListener('visibilitychange', playback);
  function resize() {
    const r = host.getBoundingClientRect();
    mobile = matchMedia('(max-width:850px)').matches;
    camera.aspect = r.width / r.height;
    camera.updateProjectionMatrix();
    const pixelRatio = Math.min(
      devicePixelRatio,
      mobile ? 1.2 : 1.4,
      Math.sqrt(1540000 / Math.max(1, r.width * r.height)),
    );
    renderer.setDrawingBufferSize(Math.round(r.width), Math.round(r.height), pixelRatio);

    if (mobile && hover) setHover(null);
    desk.visible = !mobile;
    home.set(
      0,
      mobile ? 0.4 : 0.67,
      mobile ? Math.max(10.7, 6.95 / camera.aspect) : Math.max(13.15, 25.4 / camera.aspect),
    );
    layout(monitors, mobile, camera.aspect, home.z);
    neutral.copy(camera);
    neutral.position.copy(home);
    neutral.lookAt(0, home.y, 0);
    neutral.updateMatrixWorld();
    monitors.forEach((monitor, i) => {
      monitor.position.y += home.y;
      const data = monitor.userData;
      data.restScale = monitor.scale.x;
      monitor.updateMatrixWorld(true);
      targets[i].matrixWorld.copy(data.screen.matrixWorld);
      if (!mobile) data.caption.fit(Math.round(r.width * data.flat.width));
    });
    desk.position.y = -0.448 - Math.max(0, home.z - 13.15) * 0.3;
    if (!flight) {
      camera.position.copy(home);
      camera.lookAt(aim.set(0, home.y, 0));
    }
    wake();
  }
  const observer = new ResizeObserver(resize);
  observer.observe(host);
  let pending = null;
  const screens = monitors.map((m) => m.userData.screen);

  const hits = [];
  const goal = new T.Vector3();
  function pick(e, stable = false) {
    const r = host.getBoundingClientRect();
    pointer.set(
      ((e.clientX - r.left) / r.width) * 2 - 1,
      (-(e.clientY - r.top) / r.height) * 2 + 1,
    );
    ray.setFromCamera(pointer, stable ? neutral : camera);
    hits.length = 0;
    const hit = ray.intersectObjects(stable ? targets : screens, false, hits)[0]?.object;
    if (!stable) return hit || null;
    if (hit) return hit.userData.screen;
    if (hover) {
      ray.setFromCamera(pointer, camera);
      if (ray.intersectObject(hover, false).length) return hover;
    }
    return null;
  }
  function setHover(next) {
    if (hover === next) return;
    hover = next;
    playback();
    settle = performance.now() + 1600;
    renderer.domElement.style.cursor = hover ? 'pointer' : 'default';
  }
  host.addEventListener(
    'pointermove',
    (e) => {
      if (!visible || flight || mobile || e.pointerType === 'touch') return;

      settle = performance.now() + 1600;
      pending = e;
      wake();
    },
    { passive: true },
  );
  function resetPointer() {
    settle = performance.now() + 1600;
    pending = null;
    pointer.set(0, 0);
    setHover(null);
    wake();
  }
  host.addEventListener('pointerleave', resetPointer);
  window.addEventListener(
    'scroll',
    () => {
      if (hover || pending) resetPointer();
    },
    { passive: true },
  );
  let down = null;
  host.addEventListener('pointerdown', (e) => {
    if (flight || (e.button !== 0 && e.button !== 1)) return;
    down = { x: e.clientX, y: e.clientY, screen: pick(e) };
    wake();
  });
  function release() {
    down = null;
    settle = performance.now() + 1150;
    wake();
  }
  host.addEventListener('pointercancel', release);
  host.addEventListener('pointerleave', release);
  host.addEventListener('pointerup', (e) => {
    const start = down;
    release();
    if (!start || Math.hypot(e.clientX - start.x, e.clientY - start.y) > 10 || flight) return;
    const target = pick(e) || start.screen;
    if (!target) return;
    if (e.ctrlKey || e.metaKey || e.shiftKey || e.button === 1) {
      window.open(target.userData.url, '_blank', 'noopener');
      return;
    }
    if (e.button !== 0) return;
    if (paused || e.pointerType === 'touch') {
      location.href = target.userData.url;
      return;
    }
    setHover(null);
    flight = beginFlight(camera, target);

    wake();
  });
  addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && flight) {
      flight = null;
      camera.position.copy(home);
      camera.lookAt(aim.set(0, home.y, 0));
      wake();
    }
  });
  addEventListener('pageshow', () => {
    finished = false;
    flight = null;
    playback();
    resize();
  });
  function frame(now) {
    raf = 0;
    if (!visible || document.hidden || finished) return;
    if (pending) {
      setHover(pick(pending, true));
      pending = null;
    }
    const dt = Math.min((now - last) / 1000, 0.04);
    last = now;
    if (flight) {
      if (updateFlight(camera, flight, now)) {
        renderer.render(scene, camera);
        finished = true;
        const url = flight.screen.userData.url;
        if (url.startsWith('#')) {
          flight = null;
          finished = false;
          location.hash = url;
          resize();
        } else {
          location.href = url;
        }
        return;
      }
    } else {
      const focus = hover?.userData.group.userData.pose;
      const k = paused ? 1 : 1 - Math.exp(-dt * 5.6);
      if (paused || mobile) drift.set(0, 0);
      else drift.lerp(pointer, 1 - Math.exp(-dt * 8));
      const fx = paused ? 0 : focus?.x || 0;
      const fy = paused ? 0 : focus?.y || 0;
      camera.position.lerp(
        goal.set(drift.x * 0.105 + fx * 0.005, home.y + drift.y * 0.055 + fy * 0.006, home.z),
        k,
      );
      aim.lerp(goal.set(fx * 0.009, home.y + fy * 0.01, 0), k);
      camera.lookAt(aim);
    }

    monitors.forEach((m, i) => {
      const active = hover === m.userData.screen;
      const pressed = down?.screen === m.userData.screen;
      const { material, caption, restScale } = m.userData;
      const t = paused ? 1 : 1 - Math.exp(-dt * 10);
      const mix = caption.amount;
      mix.value = T.MathUtils.lerp(mix.value, active ? 1 : 0, t);
      m.scale.setScalar(restScale * (paused ? 1 : 1 + 0.026 * mix.value));
      material.color.setScalar(pressed ? 0.7 : T.MathUtils.lerp(material.color.r, 1, t));
      if (m.userData.spill) m.userData.spill.intensity = (1 + 0.16 * mix.value) * (i === 0 ? 9 : 3);
    });
    if (!paused && now - measured > 140) {
      measured = now;
      const playing = films.find(({ film }) => !film.paused && film.readyState >= 2);
      if (playing) {
        sample.drawImage(playing.film, 0, 0, 1, 1);
        const [r, g, b] = sample.getImageData(0, 0, 1, 1).data;
        reflection.setRGB(r / 255, g / 255, b / 255);
        bounce.color.lerp(reflection, 0.45);
      }
    }
    renderer.render(scene, camera);
    if (!drawn) {
      drawn = true;
      document.body.classList.add('scene-ready');
      // Present again after the canvas replaces the still, even in reduced motion.
      wake();
    }
    if (
      flight ||
      (!paused &&
        (now < settle || films.some(({ film }) => !film.paused && !film.requestVideoFrameCallback)))
    )
      wake();
  }
  function wake() {
    if (!raf && visible && !document.hidden && !finished) raf = requestAnimationFrame(frame);
  }
  new IntersectionObserver(
    (entries) => {
      visible = entries[0].isIntersecting;
      playback();
      if (visible) wake();
      else {
        cancelAnimationFrame(raf);
        raf = 0;
      }
    },
    { threshold: 0.01 },
  ).observe(host);
  document.addEventListener('visibilitychange', wake);
  addEventListener('pageshow', wake);
  renderer.domElement.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    cancelAnimationFrame(raf);
    finished = true;
    document.body.classList.remove('scene-ready');
    document.body.classList.add('scene-failed');
  });
  resize();
  wake();
}
