import { connectGallery } from './gallery.js';
import * as T from '../vendor/three.module.js';
import { projects, layout } from './projects.js';
import { createMonitor, peripherals } from './monitors.js';
import { beginFlight, updateFlight } from './transitions.js';

export async function startHero(host) {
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
  const rim = new T.DirectionalLight(0xdce6ff, 2.1);
  rim.position.set(1, 5, -3);
  scene.add(rim);
  const monitors = await Promise.all(projects.map(createMonitor));
  monitors.forEach((m) => scene.add(m));
  const edge = new T.DirectionalLight(0x92182f, 1.35);
  edge.position.set(6, 0, -2);
  scene.add(edge);
  const graphite = new T.MeshStandardMaterial({
    color: 0x30333e,
    metalness: 0.48,
    roughness: 0.43,
  });
  const rail = new T.InstancedMesh(new T.BoxGeometry(), graphite, 11);
  let instance = 0;
  function brace(x, y, z, w, h, d) {
    const matrix = new T.Matrix4().makeScale(w, h, d).setPosition(x, y, z);
    rail.setMatrixAt(instance++, matrix);
  }
  for (const x of [-5.9, -2.4, 2.9, 5.9]) {
    brace(x, 0.96, -0.55, 0.14, 8, 0.18);
    brace(x, 0.65, -0.48, 0.32, 0.68, 0.34);
  }
  for (const y of [0.65, 2.65, -1.15]) brace(0, y, -0.6, 14.5, 0.14, 0.16);
  scene.add(rail);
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

  const label = document.createElement('span');
  label.className = 'screen-label';
  host.append(label);
  const aim = new T.Vector3();
  const bridge = connectGallery(host, monitors, wake, media, playback);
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
      visible &&
      !document.hidden &&
      !paused &&
      !finished &&
      !bridge.inGrid &&
      !bridge.flat &&
      !navigator.connection?.saveData;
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

    desk.visible = rail.visible = !mobile;
    home.set(
      0,
      mobile ? 0.4 : 0.67,
      mobile ? Math.max(10.7, 6.95 / camera.aspect) : Math.max(13.15, 25.4 / camera.aspect),
    );
    layout(monitors, mobile, camera.aspect, home.z);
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
  function pick(e) {
    const r = host.getBoundingClientRect();
    pointer.set(
      ((e.clientX - r.left) / r.width) * 2 - 1,
      (-(e.clientY - r.top) / r.height) * 2 + 1,
    );
    ray.setFromCamera(pointer, camera);
    hits.length = 0;
    return ray.intersectObjects(screens, false, hits)[0]?.object || null;
  }
  function setHover(next) {
    if (hover === next) return;
    hover = next;
    playback();
    if (hover) {
      const link = document.querySelector('.screens a[href="' + hover.userData.url + '"]');
      label.textContent = link?.getAttribute('aria-label') || hover.userData.title;
      const { cx, cy, height } = hover.userData.group.userData.flat;
      label.style.left = cx * 100 + '%';
      label.style.top = (cy + height * 0.33) * 100 + '%';
    }
    host.classList.toggle('aim', Boolean(hover));
    renderer.domElement.style.cursor = hover ? 'pointer' : 'default';
  }
  host.addEventListener(
    'pointermove',
    (e) => {
      if (!visible || flight || mobile || e.pointerType === 'touch') return;

      settle = performance.now() + 900;
      pending = e;
      wake();
    },
    { passive: true },
  );
  host.addEventListener('pointerleave', () => {
    settle = performance.now() + 900;
    pending = null;
    pointer.set(0, 0);
    setHover(null);
    wake();
  });
  let down = null;
  host.addEventListener('pointerdown', (e) => {
    down = { x: e.clientX, y: e.clientY };
  });
  host.addEventListener('pointercancel', () => (down = null));
  host.addEventListener('pointerup', (e) => {
    if (!down || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 10 || flight) return;
    const target = pick(e) || (e.pointerType === 'mouse' ? hover : null);
    down = null;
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
    if (!visible || document.hidden || finished || (bridge.inGrid && !flight)) return;
    if (bridge.flat > 0 || bridge.pull > 0.015) {
      pending = null;
      if (hover) setHover(null);

      pointer.set(0, 0);
    }
    if (pending && !bridge.flat && bridge.pull < 0.015) {
      setHover(pick(pending));
      pending = null;
    }
    const dt = Math.min((now - last) / 1000, 0.05);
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
      const flat = bridge.flat;
      const live = paused ? 0 : 1 - flat;
      const focus = hover?.userData.group.userData.pose;
      const k = paused ? 1 : 1 - live * Math.exp(-dt * 6.4);
      const px = mobile ? 0 : pointer.x,
        py = mobile ? 0 : pointer.y;
      // Pan towards the picked panel. A stationary pointer
      // keeps its target until the user actually moves again.
      const fx = (focus?.x || 0) * live,
        fy = (focus?.y || 0) * live;
      camera.position.lerp(
        goal.set(
          px * 0.32 * live + fx * 0.025,
          home.y + py * 0.16 * live + fy * 0.02,
          home.z + 3.2 * bridge.pull,
        ),
        k,
      );
      aim.lerp(
        goal.set(fx * 0.042 + px * 0.012 * live, home.y + fy * 0.045 + py * 0.02 * live, 0),
        k,
      );
      camera.lookAt(aim);
      monitors.forEach((m) => {
        const { x, y, z, angles } = m.userData.pose;
        m.position.set(x, home.y + y, z);
        m.rotation.set(angles[0] * (1 - flat), angles[1] * (1 - flat), 0);
      });
      desk.position.y = -0.29 - Math.max(0, home.z - 13.15) * 0.3;
    }

    monitors.forEach((m, i) => {
      const active = hover === m.userData.screen;
      const target = bridge.flat ? 1 : active ? 1.23 : hover ? 0.79 : 1;
      const material = m.userData.material;
      material.color.setScalar(
        paused ? target : T.MathUtils.lerp(material.color.r, target, 1 - Math.exp(-dt * 9)),
      );

      if (m.userData.spill) m.userData.spill.intensity = (active ? 1.65 : 1) * (i === 0 ? 9 : 3);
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
