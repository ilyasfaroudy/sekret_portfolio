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
  scene.add(new T.HemisphereLight(0xffffff, 0x030303, 0.12));
  const light = new T.DirectionalLight(0xffffff, 0.7);
  light.position.set(-5, 8, 6);
  scene.add(light);
  const fill = new T.PointLight(0xffffff, 0.5, 5);
  fill.position.set(3, -2, 4);
  scene.add(fill);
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
  let until = 0,
    mobile = false,
    visible = true,
    raf = 0,
    flight = null,
    hover = null,
    last = 0,
    finished = false;
  const pointer = new T.Vector2(0, 0),
    ray = new T.Raycaster();

  // A single short excerpt is shared by the exhibit and its hover replay.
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
    if (!visible || document.hidden || paused || finished || !host.isConnected) {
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
  // The panel only changes at the source frame rate. Keep camera movement independent.
  let frameToken;
  function videoTick() {
    if (film.paused || !visible || document.hidden || paused) return;
    wake();
    frameToken = film.requestVideoFrameCallback(videoTick);
  }
  film.onplaying = () => {
    panel.map = feed;
    if (film.requestVideoFrameCallback) {
      if (frameToken !== undefined) film.cancelVideoFrameCallback(frameToken);
      videoTick();
    }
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
      1.5,
      Math.sqrt(1900000 / Math.max(1, r.width * r.height)),
    );
    renderer.setDrawingBufferSize(Math.round(r.width), Math.round(r.height), pixelRatio);

    desk.visible = !mobile;
    home.set(
      0,
      mobile ? 0.4 : 0.9,
      mobile ? Math.max(10.7, 6.95 / camera.aspect) : Math.max(13.15, 25.4 / camera.aspect),
    );
    layout(monitors, mobile, camera.aspect, home.z);
    if (!flight) {
      camera.position.copy(home);
      camera.lookAt(0, mobile ? 0.4 : 0.65, 0);
    }
    wake();
  }
  const observer = new ResizeObserver(resize);
  observer.observe(host);
  let pending = null;
  const screens = monitors.map((m) => m.userData.screen);
  const compactScreens = screens.slice(0, 4);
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
    return ray.intersectObjects(mobile ? compactScreens : screens, false, hits)[0]?.object || null;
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
      until = performance.now() + 1200;
      pending = e;
      wake();
    },
    { passive: true },
  );
  host.addEventListener('pointerleave', () => {
    until = performance.now() + 1200;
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
    const target = pick(e);
    down = null;
    if (!target) return;
    if (paused) {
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
      camera.lookAt(0, 0.65, 0);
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
    if (!visible || document.hidden || finished) return;
    if (pending) {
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
      const k = 1 - Math.exp(-dt * 5.8);
      const x = paused || mobile ? 0 : pointer.x * 0.255,
        y = paused || mobile ? 0 : pointer.y * 0.28;
      camera.position.lerp(goal.set(home.x + x, home.y + y, home.z), k);
      // Follow the interpolated position so a fast pointer reversal cannot clip the outer screens.
      camera.lookAt(
        camera.position.x * 0.19,
        (mobile ? 0.4 : 0.65) + (camera.position.y - home.y) * 0.58,
        0,
      );
    }
    monitors.forEach((m, i) => {
      const active = hover === m.userData.screen;
      const target = active ? 1.24 : hover ? 0.56 : 1;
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
    if (
      flight ||
      (!paused && (now < until || (!film.requestVideoFrameCallback && !film.paused && !film.ended)))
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
