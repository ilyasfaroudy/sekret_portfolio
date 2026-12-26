const en = document.documentElement.lang === 'en';
const works = [
  ['DeLorean', 'delorean', 'monitor1.webp', 6.15, 3.46],
  ['Sekret Posters', '1', 'poster-lyfe.webp', 2.85, 3.632],
  [en ? 'Women Safety' : 'Женская безопасность', 'safety', 'promo.webp', 4.9, 2.16],
  [en ? 'Admiralty Needle' : 'Адмиралтейская игла', 'runway', 'show.webp', 4.65, 2.616],
  ['NODA', 'noda', 'monitor2.webp', 4.1, 2.306],
  ['ADL', 'adl', 'adl5.webp', 1.86, 2.29],
  ['Module 25', '4', 'module-detail.webp', 3.65, 1.61],
];
export const projects = works.map(([title, id, file, w, h]) => ({
  title,
  url: (en ? 'en-' : '') + 'project-' + id + '.html',
  image: 'assets/work/' + file,
  size: [w, h],
}));
// Screen centres are fractions of the viewport. Depth changes the viewing angle,
// so compensate for perspective at the centre of each physical display.
// centre, width, distance from the central rail, inward angle
const wide = [
  [0.478, 0.627, 0.406, 1, 0],
  [0.146, 0.549, 0.209, 1.9, 0.26],
  [0.837, 0.607, 0.273, 1.72, -0.26],
  [0.432, 0.218, 0.298, 0.5, 0.025],
  [0.85, 0.242, 0.241, 1.52, -0.26],
  [0.646, 0.221, 0.112, 0.6, -0.04],
  [0.147, 0.151, 0.208, 1.73, 0.26],
];
const portrait = [
  [0.252, 0.447, 0.441, 0.55, 0.045],
  [0.256, 0.692, 0.328, 0.48, 0.045],
  [0.748, 0.447, 0.441, 0.55, -0.045],
  [0.5, 0.183, 0.919, 0, 0],
  [0.252, 0.919, 0.431, 0.7, 0.045],
  [0.744, 0.692, 0.335, 0.48, -0.045],
  [0.748, 0.919, 0.431, 0.7, -0.045],
];
export function layout(monitors, mobile, aspect, distance) {
  const viewHeight = 2 * Math.tan((43 * Math.PI) / 360);
  monitors.forEach((m, i) => {
    const [cx, cy, width, z, yaw] = (mobile ? portrait : wide)[i];
    const [w, h] = projects[i].size;
    const cap = mobile ? 1 / 1.65 : 1.88;
    const scale =
      (width * Math.min(aspect, cap) * viewHeight * (distance - z)) /
      (w + 0.145 * width * Math.min(aspect, cap) * viewHeight);
    const full = viewHeight * (distance - z - 0.145 * scale);
    const x = (cx - 0.5) * full * (mobile ? aspect : Math.min(aspect, 1.98));
    const y = (0.5 - cy) * full * (mobile ? Math.min(1, aspect / cap) : 1);
    const angles = [mobile ? 0 : cy < 0.4 ? 0.055 : -0.025, yaw, 0];
    m.userData.pose = { x, y, z, angles, scale };
    m.userData.flat = {
      cx: 0.5 + x / (full * aspect),
      cy: 0.5 - y / full,
      width: (w * scale) / (full * aspect),
      height: (h * scale) / full,
    };
    m.position.set(x, y, z);
    m.scale.setScalar(scale);
    m.rotation.fromArray(angles);
  });
}
