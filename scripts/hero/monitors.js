import * as T from '../vendor/three.module.js';
export function box(w, h, d, material, x = 0, y = 0, z = 0) {
  const mesh = new T.Mesh(new T.BoxGeometry(w, h, d), material);
  mesh.position.set(x, y, z);
  return mesh;
}
export async function createMonitor(data, i) {
  const group = new T.Group(),
    [w, h] = data.size;
  const metal = new T.MeshStandardMaterial({ color: 0x242529, metalness: 0.8, roughness: 0.32 });
  const back = new T.MeshStandardMaterial({ color: 0x09090b, metalness: 0.5, roughness: 0.5 });
  group.add(
    rounded(w + 0.17, h + 0.17, 0.19, 0.055, metal),
    rounded(w + 0.08, h + 0.08, 0.2, 0.045, back),
  );
  const img = await new Promise((resolve, reject) => {
    const im = new Image();
    im.onload = () => resolve(im);
    im.onerror = reject;
    im.src = data.image;
  });
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = Math.round((1024 * h) / w);
  if (canvas.height > 1024) {
    canvas.width = Math.round((1024 * w) / h);
    canvas.height = 1024;
  }
  const c = canvas.getContext('2d');
  c.fillStyle = '#080808';
  c.fillRect(0, 0, canvas.width, canvas.height);
  // Preserve the whole artwork, with black letterboxing where formats differ.
  const [sx, sy, sw, sh] = data.crop || [0, 0, img.width, img.height];
  const scale = Math.min(canvas.width / sw, canvas.height / sh),
    iw = sw * scale,
    ih = sh * scale;
  c.drawImage(img, sx, sy, sw, sh, (canvas.width - iw) / 2, (canvas.height - ih) / 2, iw, ih);
  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  texture.anisotropy = 4;
  const material = new T.MeshBasicMaterial({ map: texture, color: 0xffffff, toneMapped: false });
  const screen = new T.Mesh(new T.PlaneGeometry(w, h), material);
  screen.position.z = 0.145;
  screen.userData = { ...data, group, index: i };
  group.add(screen);
  group.userData = { screen, material, data };
  const led = new T.MeshBasicMaterial({ color: 0xaab4c6 });
  group.add(box(0.035, 0.012, 0.01, led, w * 0.44, -h / 2 - 0.04, 0.1));
  // Local screen spill, pointed toward the viewer and neighboring edges.
  const spill = new T.PointLight(0xffffff, i === 0 ? 9 : 3, 6, 2);
  spill.position.set(0, -h * 0.2, 0.6);
  group.add(spill);
  const focusMaterial = new T.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const focus = new T.Group();
  for (const x of [-1, 1])
    for (const y of [-1, 1]) {
      focus.add(
        box(0.2, 0.012, 0.008, focusMaterial, x * (w / 2 - 0.13), y * (h / 2 - 0.06), 0.17),
        box(0.012, 0.2, 0.008, focusMaterial, x * (w / 2 - 0.06), y * (h / 2 - 0.13), 0.17),
      );
    }
  group.add(focus);
  group.userData.focusMaterial = focusMaterial;
  group.userData.spill = spill;
  return group;
}
// Rounded physical shells: subtle machining, no office stands.
function rounded(w, h, d, r, material) {
  const shape = new T.Shape();
  const x = -w / 2,
    y = -h / 2;
  shape.moveTo(x + r, y);
  shape.lineTo(x + w - r, y);
  shape.quadraticCurveTo(x + w, y, x + w, y + r);
  shape.lineTo(x + w, y + h - r);
  shape.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  shape.lineTo(x + r, y + h);
  shape.quadraticCurveTo(x, y + h, x, y + h - r);
  shape.lineTo(x, y + r);
  shape.quadraticCurveTo(x, y, x + r, y);
  const geo = new T.ExtrudeGeometry(shape, {
    depth: d,
    bevelEnabled: true,
    bevelSize: 0.018,
    bevelThickness: 0.018,
    bevelSegments: 2,
    steps: 1,
    curveSegments: 5,
  });
  geo.translate(0, 0, -d / 2);
  return new T.Mesh(geo, material);
}
export function peripherals() {
  const group = new T.Group();
  const shell = new T.MeshStandardMaterial({ color: 0x111318, metalness: 0.72, roughness: 0.26 });
  const keyMaterial = new T.MeshStandardMaterial({ color: 0x15171b, metalness: 0.22, roughness: 0.4 });
  const white = new T.MeshBasicMaterial({ color: 0xe0e9f6 });
  const keyboard = new T.Group();
  keyboard.position.set(-0.65, -2.7, 2.15);
  keyboard.rotation.set(0.22, 0, -0.035);
  const base = rounded(4.6, 1.65, 0.13, 0.12, shell);
  base.rotation.x = -Math.PI / 2;
  keyboard.add(base);
  const deck = rounded(
    4.45,
    1.5,
    0.025,
    0.08,
    new T.MeshStandardMaterial({ color: 0x050608, metalness: 0.45, roughness: 0.3 }),
  );
  deck.rotation.x = -Math.PI / 2;
  deck.position.y = 0.09;
  keyboard.add(deck);
  // Staggered compact layout, sculpted caps and individually lit legends.
  const rows = ['1234567890-=', 'QWERTYUIOP[]', 'ASDFGHJKL;', 'ZXCVBNM,./'];
  const legend = document.createElement('canvas');
  legend.width = 512;
  legend.height = 256;
  const ctx = legend.getContext('2d');
  ctx.fillStyle = '#c3d2e8';
  ctx.font = '20px monospace';
  const caps = [];
  rows.forEach((row, r) => {
    [...row].forEach((letter, c) => {
      const x = -1.96 + c * 0.315 + r * 0.045,
        z = -0.56 + r * 0.3;
      const cap = rounded(0.278, 0.255, 0.085, 0.027, keyMaterial);
      cap.rotation.x = -Math.PI / 2;
      cap.position.set(x, 0.165, z);
      keyboard.add(cap);
      const index = caps.length;
      caps.push({ x, z, letter, index });
      ctx.fillText(letter, (index % 16) * 32 + 9, Math.floor(index / 16) * 48 + 26);
    });
  });
  const tex = new T.CanvasTexture(legend);
  tex.colorSpace = T.SRGBColorSpace;
  caps.forEach(({ x, z, index }) => {
    const t = tex.clone();
    t.repeat.set(1 / 16, 48 / 256);
    t.offset.set((index % 16) / 16, 1 - ((Math.floor(index / 16) + 1) * 48) / 256);
    const mark = new T.Mesh(
      new T.PlaneGeometry(0.14, 0.15),
      new T.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false }),
    );
    mark.rotation.x = -Math.PI / 2;
    mark.position.set(x, 0.229, z);
    keyboard.add(mark);
  });
  for (const [x, w] of [
    [-1.95, 0.4],
    [-1.43, 0.4],
    [-0.25, 1.75],
    [1, 0.4],
    [1.52, 0.4],
    [1.98, 0.32],
  ]) {
    const cap = rounded(w, 0.24, 0.085, 0.025, keyMaterial);
    cap.rotation.x = -Math.PI / 2;
    cap.position.set(x, 0.165, 0.64);
    keyboard.add(cap);
  }
  for (const x of [-2.22, 2.22]) keyboard.add(box(0.009, 0.012, 1.25, white, x, 0.1, 0));
  const spill = new T.PointLight(0xc3d2e8, 2.4, 3, 2);
  spill.position.set(0, 0.5, 0);
  keyboard.add(spill);
  group.add(keyboard);
  const mouse = new T.Group();
  mouse.position.set(2.7, -2.8, 2.2);
  mouse.rotation.y = -0.16;
  const body = new T.Mesh(new T.SphereGeometry(1, 40, 24), shell);
  body.scale.set(0.34, 0.19, 0.57);
  mouse.add(body);
  // Split primary buttons, recessed wheel and a restrained lower contour.
  const seam = box(0.012, 0.012, 0.45, new T.MeshBasicMaterial({ color: 0x020203 }), 0, 0.165, -0.24);
  mouse.add(seam);
  const wheel = new T.Mesh(
    new T.CylinderGeometry(0.052, 0.052, 0.105, 20),
    new T.MeshStandardMaterial({ color: 0x30343c, roughness: 0.7 }),
  );
  wheel.rotation.z = Math.PI / 2;
  wheel.position.set(0, 0.19, -0.16);
  mouse.add(wheel);
  const curve = new T.EllipseCurve(0, 0, 0.32, 0.53, Math.PI * 0.05, Math.PI * 0.95, false, 0);
  const points = curve.getPoints(40).map((v) => new T.Vector3(v.x, 0.015, v.y));
  const contour = new T.Line(
    new T.BufferGeometry().setFromPoints(points),
    new T.LineBasicMaterial({ color: 0xa9b8d1, transparent: true, opacity: 0.65 }),
  );
  mouse.add(contour);
  group.add(mouse);
  // Only a soft local reflection remains; no visible table perimeter.
  const surface = new T.Mesh(
    new T.PlaneGeometry(200, 200),
    new T.MeshStandardMaterial({ color: 0x020203, metalness: 0.35, roughness: 0.32 }),
  );
  surface.rotation.x = -Math.PI / 2;
  surface.position.y = -3.04;
  group.add(surface);
  return group;
}
