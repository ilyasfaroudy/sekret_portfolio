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
  const glass = new T.Mesh(
    screen.geometry,
    new T.ShaderMaterial({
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
    }),
  );
  glass.position.z = 0.148;
  group.add(glass);
  group.userData = { screen, material, data, caption: screenCaption(material, data.title, w / h) };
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
  const shell = new T.MeshStandardMaterial({ color: 0x0d0e11, metalness: 0.48, roughness: 0.51 });
  const keyMaterial = new T.MeshStandardMaterial({
    color: 0x101115,
    metalness: 0.11,
    roughness: 0.64,
  });
  const white = new T.MeshBasicMaterial({ color: 0x8892a6 });
  const keyboard = new T.Group();
  keyboard.position.set(-0.63, -2.71, 2.12);
  keyboard.rotation.set(0.22, 0, -0.035);
  const base = rounded(4.6, 1.65, 0.17, 0.12, shell);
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
  deck.position.y = 0.111;
  keyboard.add(deck);
  // Staggered compact layout, sculpted caps and individually lit legends.
  // Fourteen units per row, including the staggered modifier keys.
  const rows = [
    [...'1234567890-=', ['←', 2]],
    [['⇥', 1.5], ...'QWERTYUIOP[]', ['', 0.5]],
    [['', 1.75], ...'ASDFGHJKL;', ['↵', 2.25]],
    [['↑', 2.25], ...'ZXCVBNM,./', ['↑', 1.75]],
    [
      ['', 1.25],
      ['', 1.25],
      ['', 1.25],
      ['', 6],
      ['', 1.25],
      ['', 1],
      ['', 1],
      ['', 1],
    ],
  ];
  const legend = document.createElement('canvas');
  legend.width = 512;
  legend.height = 256;
  const ctx = legend.getContext('2d');
  ctx.fillStyle = '#9da7b7';
  ctx.font = 'bold 24px monospace';
  const key = rounded(0.25, 0.241, 0.098, 0.03, keyMaterial);
  const corners = key.geometry.attributes.position;
  for (let i = 0; i < corners.count; i++) {
    const taper = 1 - (corners.getZ(i) + 0.067) * 1.05;
    corners.setXY(i, corners.getX(i) * taper, corners.getY(i) * taper);
  }
  key.geometry.computeVertexNormals();
  key.rotation.x = -Math.PI / 2;
  const keys = new T.InstancedMesh(key.geometry, keyMaterial, rows.flat().length);
  keyboard.add(keys);
  const positions = [],
    uvs = [],
    indices = [];
  let index = 0;
  rows.forEach((row, r) => {
    let edge = -2.135;
    for (const token of row) {
      const [letter, units] = Array.isArray(token) ? token : [token, 1];
      const width = units * 0.305;
      const x = edge + width / 2,
        z = (r - 2) * 0.287;
      edge += width;
      key.scale.x = (width - 0.02) / 0.285;
      key.position.set(x, 0.203, z);
      key.updateMatrix();
      keys.setMatrixAt(index, key.matrix);
      const u = (index % 16) / 16,
        v = 1 - (Math.floor(index / 16) * 48) / 256;
      if (letter) {
        const n = positions.length / 3;
        for (const [a, b] of [
          [0, 0],
          [1, 0],
          [0, 1],
          [1, 1],
        ]) {
          positions.push(x + (a - 0.5) * 0.165, 0.272, z + (b - 0.5) * 0.187);
          uvs.push(u + a / 16, v - (b * 48) / 256);
        }
        indices.push(n, n + 2, n + 1, n + 1, n + 2, n + 3);
        ctx.fillText(letter, (index % 16) * 32 + 8, Math.floor(index / 16) * 48 + 32);
      }
      index++;
    }
  });
  const tex = new T.CanvasTexture(legend);
  tex.colorSpace = T.SRGBColorSpace;
  tex.anisotropy = 4;
  const glyphs = new T.BufferGeometry();
  glyphs.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  glyphs.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2));
  glyphs.setIndex(indices);
  keyboard.add(
    new T.Mesh(glyphs, new T.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false })),
    box(0.145, 0.013, 0.012, white, 1.86, 0.017, 0.844),
  );
  const spill = new T.PointLight(0xc3d2e8, 0.38, 2.9, 2);
  spill.position.set(-0.35, 1.05, -0.17);
  keyboard.add(spill);
  group.add(keyboard);
  const mouse = new T.Group();
  mouse.position.set(2.81, -2.84, 2.08);
  mouse.rotation.set(0.18, 0.62, 0);
  const satin = new T.MeshStandardMaterial({
    color: 0x17181c,
    metalness: 0.14,
    roughness: 0.58,
  });
  // A narrower waist near the switches and a higher palm rest at the rear.
  const shape = new T.SphereGeometry(1, 40, 24);
  const vertices = shape.attributes.position;
  for (let i = 0; i < vertices.count; i++) {
    const x = vertices.getX(i),
      y = vertices.getY(i),
      z = vertices.getZ(i);
    vertices.setXYZ(
      i,
      x * (0.445 + 0.045 * z - 0.038 * Math.cos(5 * z)),
      y > 0 ? y * (0.285 + z * 0.1) : y * 0.085,
      z * 0.73,
    );
  }
  shape.computeVertexNormals();
  mouse.add(new T.Mesh(shape, satin));
  function contour(points, radius, material) {
    const path = new T.CatmullRomCurve3(points);
    mouse.add(new T.Mesh(new T.TubeGeometry(path, 40, radius, 6), material));
  }
  const seam = [],
    edge = [];
  for (let j = 0; j <= 40; j++) {
    const t = j / 40,
      z = t - 1;
    seam.push(new T.Vector3(0, Math.sqrt(1 - z * z) * (0.285 + z * 0.1), z * 0.73));
    const a = Math.PI * (t * 1.28 - 0.14),
      v = Math.sin(a);
    edge.push(
      new T.Vector3(Math.cos(a) * (0.445 + 0.045 * v - 0.038 * Math.cos(5 * v)), 0, v * 0.73),
    );
  }
  contour(seam, 0.013, gasket);
  contour(edge, 0.006, white);
  const split = [];
  for (let j = 0; j <= 32; j++) {
    const a = (Math.PI * j) / 32;
    split.push(new T.Vector3(0.409 * Math.cos(a), 0.285 * Math.sin(a), 0));
  }
  contour(split, 0.009, gasket);
  const wheel = new T.Mesh(new T.CylinderGeometry(0.098, 0.098, 0.107, 32), gasket);
  wheel.rotation.z = Math.PI / 2;
  wheel.position.set(0, 0.224, -0.255);
  const grip = new T.InstancedMesh(new T.BoxGeometry(0.012, 0.103, 0.015), back, 24);
  for (let n = 0; n < 24; n++) {
    const angle = (n * Math.PI) / 12;
    grip.setMatrixAt(
      n,
      new T.Matrix4()
        .makeRotationY(angle)
        .setPosition(0.098 * Math.cos(angle), 0, -0.098 * Math.sin(angle)),
    );
  }
  wheel.add(grip);
  for (const side of [-1, 1]) {
    const lip = new T.Mesh(new T.CylinderGeometry(0.096, 0.096, 0.008, 32), metal);
    lip.position.y = side * 0.058;
    wheel.add(lip);
  }
  mouse.add(wheel);
  const keyLight = new T.PointLight(0xdce6ff, 0.76, 2.1, 2);
  keyLight.position.set(-0.66, 0.82, -0.26);
  mouse.add(keyLight);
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
        float v=.12*reflection(vec3(-.63,-2.49,2.12),ray,58.)
               +.075*reflection(vec3(2.81,-2.72,2.08),ray,96.)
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

// The text texture and the artwork share screen UVs, including during a flight.
// Only the lower strip samples neighbouring pixels, and only while highlighted.
function screenCaption(material, title, aspect) {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  const ink = new T.CanvasTexture(canvas);
  ink.generateMipmaps = false;
  ink.minFilter = T.LinearFilter;
  const amount = { value: 0 };
  const blurStep = { value: new T.Vector2() };
  let previousWidth = 0;
  function fit(width) {
    if (previousWidth === width) return;
    previousWidth = width;
    const height = width / aspect;
    canvas.width = Math.ceil(width * 2);
    canvas.height = Math.ceil(height * 2);
    ctx.scale(2, 2);
    const pad = Math.max(10, Math.min(20, width * 0.048));
    const size = Math.max(15, Math.min(24, width * 0.061));
    ctx.font = '600 ' + size + 'px InterMotion, Inter, sans-serif';
    const fitSize = Math.min(size, (size * (width - 2 * pad)) / ctx.measureText(title).width);
    ctx.font = '600 ' + fitSize + 'px InterMotion, Inter, sans-serif';
    ctx.fillStyle = '#fff';
    ctx.fillText(title, pad, height - pad);
    ink.needsUpdate = true;
    blurStep.value.set(2.4 / width, 2.4 / height);
  }
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { caption: { value: ink }, emphasis: amount, blurStep });
    shader.fragmentShader =
      `
      uniform sampler2D caption;
      uniform float emphasis;
      uniform vec2 blurStep;
    ` +
      shader.fragmentShader.replace(
        '#include <map_fragment>',
        `
      #include <map_fragment>
      if (emphasis > .001 && vMapUv.y < .52) {
        float fade = 1. - smoothstep(.015, .52, vMapUv.y);
        vec3 soft = vec3(0.);
        for (int i = 0; i < 12; ++i) {
          float angle = float(i) * 2.39996;
          vec2 offset = vec2(cos(angle), sin(angle)) * sqrt(float(i) + .5);
          vec3 tap = texture2D(map, vMapUv + offset * blurStep * fade * .56).rgb;
          #ifdef DECODE_VIDEO_TEXTURE
            tap = sRGBTransferEOTF(vec4(tap, 1.)).rgb;
          #endif
          soft += tap;
        }
        float alpha = texture2D(caption, vMapUv).a;
        vec3 base = mix(diffuseColor.rgb, soft / 12., fade);
        base *= 1. - .94 * fade;
        diffuseColor.rgb = mix(diffuseColor.rgb, mix(base,vec3(1.),alpha), emphasis * emphasis);
      }
    `,
      );
  };
  return { fit, amount };
}
