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
export function layout(monitors, mobile, aspect, distance) {
  // Mobile centres and widths in units of the scene width, measured from its top.
  const small = [
    [-0.24, 0.964, 0.45],
    [-0.232, 0.578, 0.357],
    [0.24, 0.964, 0.45],
    [-0.24, 0.15, 0.45],
    [0.24, 0.15, 0.45],
    [0.232, 0.578, 0.37],
    [0, 1.245, 0.58],
  ];
  monitors.forEach((m, i) => {
    const d = projects[i];
    if (mobile) {
      const [x, y, width] = small[i];
      const unit =
        2 * (distance - 0.15) * Math.tan((43 * Math.PI) / 360) * Math.min(aspect, 1 / 1.41);
      m.position.set(x * unit, 0.4 + (0.705 - y) * unit, 0);
      m.rotation.set(0.015, -x * 0.24, -x * 0.075);
      m.scale.setScalar((width * unit) / d.size[0]);
      return;
    }

    m.position.fromArray(d.pos);
    const half = (distance - d.pos[2]) * Math.tan((43 * Math.PI) / 360) * aspect;
    const x = [-0.017, -0.695, 0.68, 0.021, 0.535, -0.345, -0.643][i];
    const extent = Math.max(0, half * 0.974 - d.size[0] * (i === 1 ? 0.74 : 0.605));
    m.position.y = [-0.34, -0.16, -0.22, 4.08, 3.72, 3.77, 3.87][i];
    m.position.x = Math.sign(x) * Math.min(extent, Math.abs(x) * half);
    m.rotation.fromArray(d.rot);
    m.scale.setScalar([1.16, 1.08, 1.1, 1.17, 1.21, 1.2, 1.27][i]);
  });
}
