import * as T from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

export async function show(host) {
  const response = await fetch('assets/car.glb', { signal: AbortSignal.timeout(45000) });
  if (!response.ok) throw new Error('Model unavailable');
  const { scene: car } = await new GLTFLoader().parseAsync(await response.arrayBuffer(), 'assets/');
  const canvas = host.querySelector('canvas'),
    renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.65));
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.96;
  const scene = new T.Scene(),
    room = new RoomEnvironment(),
    pm = new T.PMREMGenerator(renderer);
  scene.environment = pm.fromScene(room, 0.04).texture;
  room.dispose();
  pm.dispose();

  // Both glass slots in the export contain only a name and doubleSided.
  // Keep the GLB intact and give these slots a smoked finish in this renderer.
  car.traverse((o) => {
    if (!['glass', 'glass_side'].includes(o.material?.name)) return;
    const m = o.material.clone();
    m.color.setHex(0x1b2025);
    m.roughness = 0.16;
    m.metalness = 0.32;
    m.transparent = true;
    m.opacity = 0.66;
    m.depthWrite = false;
    m.side = T.DoubleSide;
    o.material = m;
  });
  const center = new T.Box3().setFromObject(car, true).getCenter(new T.Vector3());
  car.position.sub(center);
  scene.add(car);
  const light = new T.DirectionalLight(0xffffff, 1.5);
  light.position.set(-4, 7, 3);
  scene.add(light);

  const camera = new T.OrthographicCamera(-3, 3, 2, -2, 0.1, 40);
  camera.position.set(6, 3.8, 8);
  const controls = new OrbitControls(camera, canvas),
    reduce = matchMedia('(prefers-reduced-motion: reduce)');
  controls.enablePan = false;
  controls.enableDamping = !reduce.matches;
  controls.dampingFactor = 0.11;
  controls.minPolarAngle = Math.PI / 4;
  controls.maxPolarAngle = (80 * Math.PI) / 180;
  controls.minZoom = 0.86;
  const compact = matchMedia('(max-width:850px)');
  const limits = () => {
    controls.maxZoom = compact.matches ? 1.46 : 1.5;
    camera.zoom = Math.min(camera.zoom, controls.maxZoom);
    camera.updateProjectionMatrix();
  };
  limits();
  compact.addEventListener('change', limits);
  controls.touches.TWO = T.TOUCH.DOLLY_ROTATE;
  controls.saveState();
  const axis = new T.Vector3(0, 0, 1);
  const doors = ['LEFT', 'RIGHT'].map((name, i) => {
    const node = car.getObjectByName(name + '_DOOR_EMPTY'),
      open = node.quaternion.clone();
    const closed = open
      .clone()
      .multiply(
        new T.Quaternion().setFromAxisAngle(axis, ([-41.14096844, 39.17812321][i] * Math.PI) / 180),
      );
    const button = document.querySelectorAll('[data-door]')[i];
    const door = { node, open, closed, button, x: 0, to: 0 };
    button.onclick = () => {
      door.to = 1 - door.to;
      label(door);
      wake();
    };
    return door;
  });
  function label(d) {
    d.button.textContent = d.to ? d.button.dataset.open : d.button.dataset.close;
  }
  let frame = 0,
    last = 0;
  function wake() {
    if (!frame) frame = requestAnimationFrame(draw);
  }
  function draw(now) {
    frame = 0;
    const delta = reduce.matches ? 1 : Math.min(0.08, (now - last) / 1000) / 0.68;
    last = now;
    for (const d of doors) {
      d.x += Math.sign(d.to - d.x) * Math.min(delta, Math.abs(d.to - d.x));
      d.node.quaternion.slerpQuaternions(d.open, d.closed, d.x * d.x * (3 - 2 * d.x));
      if (d.x !== d.to) wake();
    }
    controls.update();
    const ratio = host.clientWidth / host.clientHeight,
      angle = controls.getPolarAngle();
    const w = Math.max(6.08, ratio * (1.9 * Math.sin(angle) + 5.95 * Math.cos(angle) + 0.18));
    // Orthographic zoom never changes the camera distance. Add space
    // towards the copy and compensate the projection at the starting pose.
    const extra = compact.matches ? 0 : 0.32;
    const rise = compact.matches ? 1.1 : 1.22;
    const pull = T.MathUtils.smoothstep(camera.zoom, 1, controls.maxZoom);
    camera.left = -w * (0.5 + extra - extra * 0.34 * pull);
    camera.right = w * (0.5 + extra * 0.34 * pull);
    camera.top = (w / 2 / ratio) * rise;
    camera.bottom = -camera.top;
    canvas.style.clipPath = extra
      ? 'inset(0 0 0 ' + (100 * extra * (1 - pull)) / (1 + extra) + '%)'
      : 'none';
    camera.updateProjectionMatrix();
    renderer.render(scene, camera);
  }
  controls.addEventListener('change', wake);
  let start;
  canvas.addEventListener(
    'pointerdown',
    (e) => (start = e.isPrimary ? [e.clientX, e.clientY] : null),
  );
  canvas.addEventListener('pointerup', (e) => {
    if (!start || Math.hypot(start[0] - e.clientX, start[1] - e.clientY) > 6) return;
    const r = canvas.getBoundingClientRect(),
      ray = new T.Raycaster();
    ray.setFromCamera(
      { x: (2 * (e.clientX - r.left)) / r.width - 1, y: 1 - (2 * (e.clientY - r.top)) / r.height },
      camera,
    );
    let hit = ray.intersectObject(car)[0]?.object;
    while (hit) {
      const d = doors.find((d) => d.node === hit);
      if (d) {
        d.button.click();
        break;
      }
      hit = hit.parent;
    }
  });
  canvas.onkeydown = (e) => {
    if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', '+', '=', '-'].includes(e.key)) return;
    e.preventDefault();
    const s = new T.Spherical().setFromVector3(camera.position);
    if (e.key.startsWith('Arrow')) {
      s.theta += (e.key === 'ArrowRight') * 0.15 - (e.key === 'ArrowLeft') * 0.15;
      s.phi += (e.key === 'ArrowDown') * 0.09 - (e.key === 'ArrowUp') * 0.09;
      camera.position.setFromSpherical(s);
    } else
      camera.zoom = T.MathUtils.clamp(
        camera.zoom + (e.key === '-' ? -0.05 : 0.05),
        controls.minZoom,
        controls.maxZoom,
      );
    controls.update();
    wake();
  };
  document.querySelector('[data-reset]').onclick = () => {
    controls.enableDamping = false;
    controls.update();
    controls.reset();
    controls.enableDamping = !reduce.matches;
    doors.forEach((d) => {
      d.to = 0;
      label(d);
    });
    wake();
  };
  new ResizeObserver(() => {
    renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
    wake();
  }).observe(host);
  canvas.addEventListener('webglcontextlost', () => {
    host.classList.remove('ready');
    host.classList.add('still');
    document.getElementById('hint').textContent =
      document.documentElement.lang === 'en' ? '3D view interrupted' : 'Просмотр 3D прерван';
    const button = host.querySelector('button');
    button.hidden = false;
    button.disabled = false;
    button.textContent = document.documentElement.lang === 'en' ? 'Reload 3D' : 'Перезагрузить 3D';
    button.onclick = () => location.reload();
  });
  host.classList.add('ready');
  host.querySelector('button').hidden = true;
  wake();
}
