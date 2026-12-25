import { connectGallery } from './gallery.js';
import * as T from '../vendor/three.module.js';
import { projects, layout } from './projects.js';
import { createMonitor, peripherals } from './monitors.js';
import { beginFlight, updateFlight } from './transitions.js';

export async function startHero(host) {
  const renderer = new T.WebGLRenderer({
    antialias: true,
    alpha: false,
    powerPreference: 'low-power',
  });

  renderer.setClearColor(0x030303);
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

  // A single short excerpt is shared by the exhibit and its hover replay.
  const frequencies = [1.05, 1.17, 0.98, 1.12, 1.21, 1.08, 1.16];
  const phases = [0.6, -0.36, 1.8, 1.52, 2.51, 0.58, -0.54];
  const aim = new T.Vector3();
  const bridge = connectGallery(host, monitors, wake, media, playback);
  const panel = monitors[3].userData.material;
  const still = panel.map,
    film = document.createElement('video');
  film.muted = true;
  film.playsInline = true;
  film.preload = 'none';
  film.src = 'assets/work/screen.mp4';
  const feed = new T.VideoTexture(film);
  feed.colorSpace = T.SRGBColorSpace;
  let began = false;
  function playback(replay = false) {
    if (!visible || document.hidden || paused || finished || bridge.flat > 0 || !host.isConnected) {
      film.pause();
      if (paused) panel.map = still;
      return;
    }
    if ((!film.ended || replay === true) && !navigator.connection?.saveData) {
      film
        .play()
        .then(() => {
          began = true;
          wake();
        })
        .catch(() => {});
    }
  }
  film.onplaying = () => {
    panel.map = feed;
    wake();
  };
  film.onended = () => {
    panel.map = still;
    wake();
  };
  film.onerror = () => {
    panel.map = still;
    wake();
  };
  media.addEventListener('change', playback);
  document.addEventListener('visibilitychange', playback);
  function resize() {
    const r = host.getBoundingClientRect();
    mobile = r.width / r.height < 1.17;
    camera.aspect = r.width / r.height;
    camera.updateProjectionMatrix();
    const pixelRatio = Math.min(
      devicePixelRatio,
      mobile ? 1.2 : 1.4,
      Math.sqrt(1540000 / Math.max(1, r.width * r.height)),
    );
    renderer.setDrawingBufferSize(Math.round(r.width), Math.round(r.height), pixelRatio);

    desk.visible = !mobile;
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
    if (hover === monitors[3].userData.screen && began && film.ended && !paused) {
      playback(true);
    }
    host.classList.toggle('aim', Boolean(hover));
    renderer.domElement.style.cursor = hover ? 'pointer' : 'default';
  }
  host.addEventListener(
    'pointermove',
    (e) => {
      if (!visible || flight || e.pointerType === 'touch') return;

      pending = e;
      wake();
    },
    { passive: true },
  );
  host.addEventListener('pointerleave', () => {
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
    if (paused || e.pointerType === 'touch') {
      location.href = target.userData.url;
      return;
    }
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
    resize();
  });
  function frame(now) {
    raf = 0;
    if (!visible || document.hidden || finished || (bridge.inGrid && !flight)) return;
    if (bridge.flat > 0) {
      pending = null;
      if (hover) setHover(null);
      panel.map = still;
      pointer.set(0, 0);
    } else if (!paused && !film.paused && !film.ended) panel.map = feed;
    if (pending && !bridge.flat) {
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
      // Dolly in and orbit towards the picked panel. A stationary pointer
      // keeps its target until the user actually moves again.
      const fx = (focus?.x || 0) * live,
        fy = (focus?.y || 0) * live;
      camera.position.lerp(
        goal.set(
          px * 0.36 * live + fx * 0.09,
          home.y + py * 0.25 * live + fy * 0.1,
          home.z - (focus ? 1.02 : 0) * live - 0.32 * Math.sin(flat * Math.PI),
        ),
        k,
      );
      aim.lerp(
        goal.set(fx * 0.125 + px * 0.08 * live, home.y + fy * 0.14 + py * 0.08 * live, 0),
        k,
      );
      camera.lookAt(aim);
      const phase = now * 0.001;
      monitors.forEach((m, i) => {
        const { x, y, z, angles, scale } = m.userData.pose;
        const t = phase * frequencies[i] + phases[i];
        const amplitude = live * (mobile ? 0.42 : 1);
        const wave = Math.sin(t),
          sway = Math.cos(t);
        const base = 1 - flat;
        m.position.set(
          x + amplitude * 0.055 * sway,
          home.y + y + amplitude * 0.106 * wave,
          z + amplitude * 0.21 * Math.sin(t + 0.72),
        );
        m.rotation.set(
          angles[0] * base + 0.035 * amplitude * wave,
          angles[1] * base + 0.047 * amplitude * sway,
          angles[2] * base + 0.027 * amplitude * Math.sin(t - 0.5),
        );
        m.scale.setScalar(scale);
        for (const shell of m.userData.shells) shell.scale.set(1 - flat * 0.1, 1 - flat * 0.12, 1);
      });
      desk.position.y = -0.44 - 2.2 * flat;
    }

    monitors.forEach((m, i) => {
      const active = hover === m.userData.screen;
      const target = bridge.flat ? 1 : active ? 1.44 : hover ? 0.69 : 1;
      const material = m.userData.material;
      material.color.setScalar(
        paused ? target : T.MathUtils.lerp(material.color.r, target, 1 - Math.exp(-dt * 9)),
      );

      if (m.userData.spill) m.userData.spill.intensity = (active ? 1.65 : 1) * (i === 0 ? 9 : 3);
    });
    renderer.render(scene, camera);
    if (!drawn) {
      drawn = true;
      document.body.classList.add('scene-ready');
      // Present again after the canvas replaces the still, even in reduced motion.
      wake();
    }
    if (flight || !paused) wake();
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
