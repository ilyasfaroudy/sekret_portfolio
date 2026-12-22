const en = document.documentElement.lang === 'en';
const works = [
  ['DeLorean', 'delorean', 'monitor1.webp', 5.5, 3.094, [-0.35, -0.35, 1.6], [-0.025, 0.06, -0.025]],
  ['Dangerous Lyfe', '1', 'poster-lyfe.webp', 2.5, 3.186, [-4.82, -0.38, 3.4], [0.06, 0.43, 0.08]],
  ['NODA', 'noda', 'monitor2.webp', 4.2, 2.36, [5.25, -0.3, -0.8], [-0.04, -0.48, -0.09]],
  ['SEKRET', 'identity', 'lettering.webp', 4.95, 2.5, [0.8, 3.95, -3.8], [0.14, -0.16, -0.13]],
  ['ADL', 'adl', 'adl6.webp', 3.65, 2.16, [6.2, 3.3, -4.6], [0.04, -0.22, -0.03]],
  [
    'Bro we’re waiting for ADL',
    '1',
    'poster-adl.webp',
    1.8,
    2.294,
    [-3.7, 3.6, -3.1],
    [0.07, 0.15, 0.12],
  ],
  ['Module 25', '4', 'module-detail.webp', 3.65, 1.61, [-7.3, 2.1, -5.6], [0.02, 0.3, 0.13]],
];
export const projects = works.map(([title, id, file, w, h, pos, rot]) => ({
  title,
  url: (en ? 'en-' : '') + 'project-' + id + '.html',
  image: 'assets/work/' + file,
  size: [w, h],
  pos,
  rot,
}));
export function layout(monitors, mobile) {
  const small = [
    { p: [0, 0, 1], s: 0.78, r: [0, 0, 0] },
    { p: [-1.42, 2.5, -1], s: 0.63, r: [0.04, 0.22, 0.08] },
    { p: [1.04, -2, -0.5], s: 0.62, r: [0, -0.25, -0.05] },
    { p: [1.3, 2.8, -3], s: 0.52, r: [0.05, -0.16, -0.07] },
  ];
  monitors.forEach((m, i) => {
    const d = projects[i],
      l = small[i];
    m.visible = !mobile || i < 4;
    m.position.fromArray(mobile && l ? l.p : d.pos);
    m.rotation.fromArray(mobile && l ? l.r : d.rot);
    m.scale.setScalar(mobile && l ? l.s : 1);
  });
}
