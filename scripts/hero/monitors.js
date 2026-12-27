import * as T from '../vendor/three.module.js';
export function box(w, h, d, material, x = 0, y = 0, z = 0) {
  const mesh = new T.Mesh(new T.BoxGeometry(w, h, d), material);
  mesh.position.set(x, y, z);
  return mesh;
}
const metal = new T.MeshStandardMaterial({ color: 0x677281, metalness: 0.54, roughness: 0.32 });
const back = new T.MeshStandardMaterial({ color: 0x14161b, metalness: 0.12, roughness: 0.51 });
const led = new T.MeshBasicMaterial({ color: 0xaab4c6 });
const gasket = new T.MeshStandardMaterial({ color: 0x040507, roughness: 0.72 });
const collar = new T.MeshStandardMaterial({ color: 0x333843, metalness: 0.48, roughness: 0.34 });
export async function createMonitor(data, i) {
  const group = new T.Group(),
    [w, h] = data.size;
  // Datum at the glass. The rear tray, rolled edge and inner gasket
  // have separate profiles, with a deeper lower lip on the bezel.
  function layer(width, height, depth, radius, front, offset, material) {
    const part = rounded(width, height, depth, radius, material);
    part.position.set(0, offset, front - depth / 2);
    group.add(part);
  }
  layer(w + 0.14, h + 0.2, 0.35, 0.118, -0.09, -0.03, back);
  layer(w + 0.193, h + 0.258, 0.155, 0.091, 0.065, -0.034, metal);
  layer(w + 0.146, h + 0.207, 0.052, 0.079, 0.117, -0.027, back);
  layer(w + 0.062, h + 0.062, 0.01, 0.038, 0.126, 0, gasket);
  const pivot = new T.Mesh(new T.CylinderGeometry(0.17, 0.17, 0.48, 16), collar);
  pivot.rotation.z = Math.PI / 2;
  pivot.position.set(0, -h * 0.34, -0.53);
  group.add(
    pivot,
    box(0.22, 0.31, 2.38, back, 0, -h * 0.34, -1.69),
    box(0.39, 0.26, 0.34, collar, 0, -h / 2 - 0.163, -0.19),
  );
  const img = await new Promise((resolve, reject) => {
    const im = new Image();
    im.onload = () => resolve(im);
    im.onerror = reject;
    im.src = data.image;
  });
  const canvas = document.createElement('canvas');
  const limit = i === 0 ? 1024 : i < 3 ? 896 : 640;
  canvas.width = limit;
  canvas.height = Math.round((limit * h) / w);
  if (canvas.height > limit) {
    canvas.width = Math.round((limit * w) / h);
    canvas.height = limit;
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
  // A broad overhead reflection moves with the viewing angle, including on video.
  const glass = new T.Mesh(screen.geometry, new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    vertexShader: `
      varying vec3 eye;
      varying vec3 n;
      void main() {
        vec4 p = modelViewMatrix * vec4(position, 1.);
        n = normalMatrix * normal;
        eye = -p.xyz;
        gl_Position = projectionMatrix * p;
      }`,
    fragmentShader: `
      varying vec3 eye;
      varying vec3 n;
      void main() {
        vec3 ray = reflect(-normalize(eye), normalize(n));
        float softbox = smoothstep(.02, .38, ray.y + ray.x * .24);
        gl_FragColor = vec4(.82, .88, 1., .055 * softbox);
      }`,
  }));
  glass.position.z = 0.148;
  group.add(glass);
  group.userData = { screen, material, data };
  group.add(box(0.048, 0.009, 0.007, led, w * 0.43, -h / 2 - 0.084, 0.139));
  // Local screen spill, pointed toward the viewer and neighboring edges.
  if (i >= 3) return group;
  const spill = new T.PointLight(0xffffff, i === 0 ? 9 : 3, 6, 2);
  spill.position.set(0, -h * 0.2, 0.6);
  group.add(spill);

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
    curveSegments: 3,
  });
  geo.translate(0, 0, -d / 2);
  return new T.Mesh(geo, material);
}
export function peripherals() {
  const group = new T.Group();
  const shell = new T.MeshStandardMaterial({ color: 0x111318, metalness: 0.72, roughness: 0.26 });
  const keyMaterial = new T.MeshStandardMaterial({
    color: 0x15171b,
    metalness: 0.22,
    roughness: 0.4,
  });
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
  // One shared keycap and one indexed sheet of glyphs.
  const key = rounded(0.278, 0.255, 0.085, 0.027, keyMaterial);
  key.rotation.x = -Math.PI / 2;
  const keys = new T.InstancedMesh(key.geometry, keyMaterial, rows.join('').length);
  keyboard.add(keys);
  const positions = [],
    uvs = [],
    indices = [];
  let index = 0;
  rows.forEach((row, r) => {
    [...row].forEach((letter, c) => {
      const x = -1.96 + c * 0.315 + r * 0.045,
        z = -0.56 + r * 0.3;
      key.position.set(x, 0.165, z);
      key.updateMatrix();
      keys.setMatrixAt(index, key.matrix);
      const u = (index % 16) / 16,
        v = 1 - (Math.floor(index / 16) * 48) / 256,
        n = index * 4;
      for (const [a, b] of [
        [0, 0],
        [1, 0],
        [0, 1],
        [1, 1],
      ]) {
        positions.push(x + (a - 0.5) * 0.14, 0.229, z + (b - 0.5) * 0.15);
        uvs.push(u + a / 16, v - (b * 48) / 256);
      }
      indices.push(n, n + 2, n + 1, n + 1, n + 2, n + 3);
      ctx.fillText(letter, (index % 16) * 32 + 9, Math.floor(index / 16) * 48 + 26);
      index++;
    });
  });
  const tex = new T.CanvasTexture(legend);
  tex.colorSpace = T.SRGBColorSpace;
  const glyphs = new T.BufferGeometry();
  glyphs.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  glyphs.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2));
  glyphs.setIndex(indices);
  keyboard.add(
    new T.Mesh(glyphs, new T.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false })),
  );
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
  const seam = box(
    0.012,
    0.012,
    0.45,
    new T.MeshBasicMaterial({ color: 0x020203 }),
    0,
    0.165,
    -0.24,
  );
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
    new T.PlaneGeometry(36, 16),
    new T.ShaderMaterial({
      vertexShader: `varying vec3 world;
      void main(){
        vec4 p=modelMatrix*vec4(position,1.);
        world=p.xyz;
        gl_Position=projectionMatrix*viewMatrix*p;
      }`,
      fragmentShader: `varying vec3 world;
      float reflection(vec3 source,vec3 ray,float focus){
        vec3 delta=source-world;
        return pow(max(0.,dot(normalize(delta),ray)),focus);
      }
      void main(){
        vec3 ray=reflect(normalize(world-cameraPosition),vec3(0.,1.,0.));
        float v=.23*reflection(vec3(-.65,-2.2,2.1),ray,32.)
               +.13*reflection(vec3(5.25,-.6,-.2),ray,90.)
               +.08*reflection(vec3(-5.,-.6,4.),ray,76.);
        gl_FragColor=vec4(vec3(.011)+v*vec3(.87,.91,1.),1.);
      }`,
    }),
  );
  surface.rotation.x = -Math.PI / 2;
  surface.position.set(0, -3.04, 3);
  surface.renderOrder = 2;
  group.add(surface);
  return group;
}
