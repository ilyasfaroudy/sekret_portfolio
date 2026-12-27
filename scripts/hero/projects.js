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
  [0.475, 0.634, 0.403, 1, 0],
  [0.145, 0.565, 0.19, 2.45, 0.48],
  [0.842, 0.616, 0.237, 2.1, -0.46],
  [0.422, 0.212, 0.285, 0.5, 0.045],
  [0.851, 0.242, 0.213, 2.04, -0.48],
  [0.641, 0.217, 0.104, 0.75, -0.08],
  [0.144, 0.159, 0.189, 2.25, 0.46],
];

// Stack the two columns in units of canvas width. Include the bezel and
// mounting lug in the clearance, even when the viewport is shorter than the rig.
const portrait = [];
function stack(index, x, top, width, yaw) {
  const [w, h] = projects[index].size;
  const height = width * h / w;
  portrait[index] = [x, top + height / 2, width, index === 3 ? 0 : 0.55, yaw];
  return top + height + 0.045 + 0.27 * width / w;
}
const row = stack(3, 0.5, 0.038, 0.906, 0);
const left = stack(1, 0.256, stack(0, 0.256, row, 0.434, 0.105), 0.369, 0.1);
const right = stack(5, 0.744, stack(2, 0.744, row + 0.024, 0.432, -0.105), 0.378, -0.1);
export const stationHeight = Math.max(
  stack(4, 0.256, left, 0.423, 0.1),
  stack(6, 0.744, right, 0.424, -0.1),
);
export function layout(monitors, mobile, aspect, distance) {
  const viewHeight = 2 * Math.tan((43 * Math.PI) / 360);
  monitors.forEach((m, i) => {
    const [cx, cy, width, z, yaw] = (mobile ? portrait : wide)[i];
    const [w, h] = projects[i].size;
    const cap = mobile ? aspect : 1.89;
    const scale =
      (width * Math.min(aspect, cap) * viewHeight * (distance - z)) /
      (w + 0.145 * width * Math.min(aspect, cap) * viewHeight);
    const full = viewHeight * (distance - z - 0.145 * scale);
    const x = (cx - 0.5) * full * aspect;
    const y = (0.5 - (mobile ? cy * aspect : cy)) * full;
    const angles = [mobile ? 0 : cy < 0.4 ? 0.055 : -0.025, yaw, 0];
    m.userData.pose = { x, y };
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
