const en = document.documentElement.lang === 'en';
const works = [
  [
    'DeLorean',
    'delorean',
    'monitor1.webp',
    6.15,
    3.46,
    [-0.24, -0.48, 1.6],
    [-0.025, 0.06, -0.025],
  ],
  ['Dangerous Lyfe', '1', 'poster-lyfe.webp', 2.85, 3.632, [-5.1, -0.42, 3.4], [0.06, 0.43, 0.08]],
  ['Women safety', 'safety', 'promo.webp', 4.9, 2.16, [5.25, -0.3, -0.8], [-0.04, -0.48, -0.09]],
  [
    en ? 'Admiralty Needle' : 'Адмиралтейская игла',
    'runway',
    'show.webp',
    4.65,
    2.616,
    [0.25, 3.82, -3.0],
    [0.14, -0.16, -0.13],
  ],
  ['NODA', 'noda', 'monitor2.webp', 4.1, 2.306, [6.2, 3.5, -4.6], [0.04, -0.22, -0.03]],
  ['ADL', 'adl', 'adl5.webp', 1.86, 2.29, [-3.7, 3.6, -3.1], [0.07, 0.15, 0.12]],
  ['Module 25', '4', 'module-detail.webp', 3.65, 1.61, [-7.3, 3.58, -5.6], [0.02, 0.3, 0.13]],
];
export const projects = works.map(([title, id, file, w, h, pos, rot]) => ({
  title,
  url: (en ? 'en-' : '') + 'project-' + id + '.html',
  image: 'assets/work/' + file,
  size: [w, h],
  pos,
  rot,
}));
// Screen centres are fractions of the viewport. Depth changes the viewing angle,
// so compensate for perspective at the centre of each physical display.
const wide = [
  [0.464, 0.663, 0.395, 1.35],
  [0.151, 0.664, 0.185, 2.25],
  [0.824, 0.664, 0.276, 0.35],
  [0.566, 0.234, 0.285, -1.7],
  [0.854, 0.25, 0.229, -3.3],
  [0.348, 0.23, 0.118, -0.65],
  [0.154, 0.237, 0.221, -2.35],
];
const portrait = [
  [0.252, 0.683, 0.446, 0.72],
  [0.258, 0.406, 0.351, 0.94],
  [0.748, 0.683, 0.453, 0.2],
  [0.252, 0.107, 0.45, -0.5],
  [0.748, 0.107, 0.45, -1.1],
  [0.742, 0.406, 0.366, -0.2],
  [0.5, 0.882, 0.57, 0.45],
];
export function layout(monitors, mobile, aspect, distance) {
  const viewHeight = 2 * Math.tan((43 * Math.PI) / 360);
  monitors.forEach((m, i) => {
    const [cx, cy, width, z] = (mobile ? portrait : wide)[i];
    const [w, h] = projects[i].size;
    const cap = mobile ? 1 / 1.41 : 1.93;
    const scale =
      (width * Math.min(aspect, cap) * viewHeight * (distance - z)) /
      (w + 0.145 * width * Math.min(aspect, cap) * viewHeight);
    const full = viewHeight * (distance - z - 0.145 * scale);
    const x = (cx - 0.5) * full * aspect;
    const y = (0.5 - cy) * full * (mobile ? Math.min(1, aspect / cap) : 1);
    const angles = mobile
      ? [0.025, -(cx - 0.5) * 0.24, -(cx - 0.5) * 0.085]
      : projects[i].rot.map((a, j) => (j === 1 ? a * 0.78 : a));
    m.userData.pose = { x, y, z, angles, scale };
    m.userData.flat = {
      cx,
      cy: 0.5 - y / full,
      width: (w * scale) / (full * aspect),
      height: (h * scale) / full,
    };
    m.position.set(x, y, z);
    m.scale.setScalar(scale);
    m.rotation.fromArray(angles);
  });
}
