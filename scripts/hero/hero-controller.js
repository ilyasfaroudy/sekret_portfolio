import * as T from '../vendor/three.module.js';
import { projects, layout } from './projects.js';
import { createMonitor, peripherals } from './monitors.js';
import { beginFlight, updateFlight } from './transitions.js';
const en = document.documentElement.lang === 'en';
export async function startHero(host) {
  const renderer = new T.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'low-power' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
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
  document.body.classList.add('scene-ready');
  const media = matchMedia('(prefers-reduced-motion: reduce)'),
    toggle = document.getElementById('motion-toggle');
  let paused = media.matches;
  toggle.hidden = false;
  function toggleUI() {
    toggle.setAttribute('aria-pressed', String(paused));
    toggle.textContent = paused
      ? en
        ? 'Enable motion'
        : 'Включить движение'
      : en
        ? 'Pause motion'
        : 'Остановить движение';
  }
  toggleUI();
  toggle.onclick = () => {
    paused = !paused;
    until = performance.now() + 1200;
    toggleUI();
    wake();
  };
  media.addEventListener('change', () => {
    paused = media.matches;
    toggleUI();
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
    ray = new T.Raycaster(),
    label = document.getElementById('scene-label');
  const started = performance.now();
  function resize() {
    const r = host.getBoundingClientRect();
    mobile = r.width / r.height < 1.17;
    camera.aspect = r.width / r.height;
    camera.updateProjectionMatrix();
    renderer.setSize(r.width, r.height, false);
    layout(monitors, mobile);
    desk.visible = !mobile;
    home.set(
      0,
      mobile ? 0.4 : 0.9,
      mobile ? Math.max(10.7, 6.95 / camera.aspect) : Math.max(14.2, 22.7 / camera.aspect),
    );
    if (!flight) {
      camera.position.copy(home);
      camera.lookAt(0, mobile ? 0.4 : 0.65, 0);
    }
    wake();
  }
  const observer = new ResizeObserver(resize);
  observer.observe(host);
  function pick(e) {
    const r = host.getBoundingClientRect();
    pointer.set(((e.clientX - r.left) / r.width) * 2 - 1, (-(e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(pointer, camera);
    return (
      ray.intersectObjects(monitors.filter((m) => m.visible).map((m) => m.userData.screen))[0]
        ?.object || null
    );
  }
  function setHover(next) {
    if (hover === next) return;
    hover = next;
    label.textContent = hover
      ? hover.userData.title + ' ↗'
      : en
        ? 'Select a screen'
        : 'Выберите экран — откройте проект';
    renderer.domElement.style.cursor = hover ? 'pointer' : 'default';
  }
  host.addEventListener(
    'pointermove',
    (e) => {
      if (flight) return;
      until = performance.now() + 1200;
      setHover(pick(e));
      wake();
    },
    { passive: true },
  );
  host.addEventListener('pointerleave', () => {
    until = performance.now() + 1200;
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
    label.textContent = (en ? 'Opening ' : 'Открываем ') + target.userData.title;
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
      const k = 1 - Math.exp(-dt * 5);
      const x = paused || mobile ? 0 : pointer.x * 0.42,
        y = paused || mobile ? 0 : pointer.y * 0.23;
      camera.position.lerp(new T.Vector3(home.x + x, home.y + y, home.z), k);
      camera.lookAt(x * 1.14, (mobile ? 0.4 : 0.65) + y * 1.14, 0);
    }
    const illumination = paused ? 1 : T.MathUtils.clamp((now - started - 350) / 1200, 0, 1);
    light.intensity = illumination * 0.7;
    fill.intensity = illumination * 0.5;
    monitors.forEach((m, i) => {
      const elapsed = (now - started - (i === 0 ? 0 : 180 + i * 85)) / 650;
      const intro = paused ? 1 : T.MathUtils.clamp(elapsed, 0, 1);
      const selected = !hover || hover === m.userData.screen;
      const base = [1, 0.96, 0.96, 0.85, 0.85, 0.85, 0.85, 0.85][i];
      const target = intro * (selected ? base : base * 0.68);
      const current = m.userData.material.color.r;
      m.userData.material.color.setScalar(
        paused ? target : T.MathUtils.lerp(current, target, 1 - Math.exp(-dt * 7)),
      );
      m.userData.focusMaterial.opacity = T.MathUtils.lerp(
        m.userData.focusMaterial.opacity,
        hover === m.userData.screen ? 0.65 : 0,
        1 - Math.exp(-dt * 8),
      );
      m.userData.spill.intensity = intro * (i === 0 ? 9 : 3);
    });
    renderer.render(scene, camera);
    if (flight || (!paused && (now - started < 2600 || now < until))) wake();
  }
  function wake() {
    if (!raf && visible && !document.hidden && !finished) raf = requestAnimationFrame(frame);
  }
  new IntersectionObserver(
    (entries) => {
      visible = entries[0].isIntersecting;
      if (visible) wake();
      else {
        cancelAnimationFrame(raf);
        raf = 0;
      }
    },
    { threshold: 0.01 },
  ).observe(host);
  document.addEventListener('visibilitychange', wake);
  renderer.domElement.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    cancelAnimationFrame(raf);
    finished = true;
    document.body.classList.remove('scene-ready');
    document.body.classList.add('scene-failed');
    toggle.hidden = true;
  });
  resize();
  wake();
}
