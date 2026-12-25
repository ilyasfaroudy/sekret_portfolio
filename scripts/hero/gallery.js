// The last flat WebGL frame and the first moving DOM frame share the same rectangles.
export function connectGallery(host, monitors, wake, motion, playback) {
  const work = document.querySelector('#work'),
    gallery = work.querySelector('.gallery');
  const station = host.parentElement;
  const sheet = document.createElement('div');
  sheet.className = 'work-sheet';
  sheet.append(...work.children);
  work.append(sheet);
  const pairs = monitors.map(({ userData: d }) => {
    const img = gallery.querySelector('a[href="' + d.data.url + '"] img');
    if (img) {
      img.loading = 'eager';
      img.classList.add('matched');
    }
    return { d, img };
  });
  // Interleaved arrival times keep long, crossing paths apart.
  const paths = [
    [0.23, 0.64, -0.015, 0.06],
    [0.225, 0.645, 0.207, 0.14],
    [0.21, 0.565, -0.06, -0.095],
    [0.18, 0.53, -0.085, -0.085],
    [0.26, 0.655, 0.06, 0.1],
    [0.18, 0.59, -0.245, 0.02],
    [0.18, 0.56, -0.12, 0.08],
  ];
  const ease = (a, b, x) => {
    const u = Math.max(0, Math.min(1, (x - a) / (b - a)));
    return u * u * (3 - 2 * u);
  };
  const state = { flat: 0, inGrid: false };
  let queued = false,
    active = false;
  function update() {
    queued = false;
    const top = work.getBoundingClientRect().top;
    const end = top + scrollY;
    const p =
      motion.matches || document.body.classList.contains('scene-failed')
        ? 0
        : Math.min(1, Math.max(0, scrollY / end));
    if ((p === 1 || p === 0) && !active && state.inGrid === (p === 1)) return;
    const wasGrid = state.inGrid;
    const unfolding = state.flat === 0;
    state.flat = ease(0.02, 0.18, p);
    if (unfolding !== (state.flat === 0)) playback();
    state.inGrid = p >= 0.18;
    active = p > 0 && p < 1;
    const joining = p >= 0.18 && p < 1;
    station.classList.toggle('transferred', joining);
    work.classList.toggle('joining', joining);
    work.style.setProperty('--intro', String(p >= 0.18 ? 1 : 1 - state.flat));
    station.style.setProperty('--fold', String(state.flat));
    const rise = 0.72 * Math.min(p, 0.18) * end;
    host.style.translate = active ? '0 ' + rise + 'px' : '';
    if (joining) {
      const grow = ease(0.62, 1, p);
      const small = innerWidth <= 680 ? 0.49 : 0.56;
      const scale = small + (1 - small) * grow;

      const y = (1 - grow) * Math.max(0, innerHeight * 0.04);
      sheet.style.transform = 'translateY(' + (y - top) + 'px) scale(' + scale + ')';
      work.style.setProperty('--paper', ease(0.49, 0.69, p));
      work.style.setProperty('--reveal', ease(0.41, 0.64, p));
      if (p < 0.68) {
        const r = host.getBoundingClientRect();
        // Read untransformed links together before moving any artwork.
        const boxes = pairs.map(
          ({ img }) => img && [img.parentElement.getBoundingClientRect(), img.offsetHeight],
        );
        pairs.forEach(({ d, img }, i) => {
          const [rect, height] = boxes[i] || [];
          if (!rect?.width) return;
          const [start, finish, bendX, bendY] = paths[i];
          const f = d.flat,
            amount = 1 - ease(start, finish, p);
          const arc = 4 * amount * (1 - amount);
          const sourceX = r.left + f.cx * r.width,
            sourceY = r.top + f.cy * r.height;
          const dx =
            ((sourceX - rect.left - rect.width / 2) * amount + arc * r.width * bendX) / scale;
          const dy =
            ((sourceY - rect.top - (height * scale) / 2) * amount + arc * r.height * bendY) / scale;
          const ratio = (1 + ((f.width * r.width) / rect.width - 1) * amount) * (1 - arc * 0.17);
          img.style.transform = 'translate3d(' + dx + 'px,' + dy + 'px,0) scale(' + ratio + ')';
          img.classList.add('landing');
        });
      }
    } else sheet.style.transform = '';
    if (!joining || p >= 0.68)
      for (const { img } of pairs)
        if (img?.classList.contains('landing')) {
          img.style.transform = '';
          img.classList.remove('landing');
        }
    if (!state.inGrid || !wasGrid) wake();
  }
  function schedule() {
    if (!queued) {
      queued = true;
      requestAnimationFrame(update);
    }
  }
  addEventListener('scroll', schedule, { passive: true });
  addEventListener('resize', schedule);
  addEventListener('pageshow', schedule);
  motion.addEventListener('change', schedule);
  new ResizeObserver(schedule).observe(gallery);
  host.addEventListener('webglcontextlost', schedule, true);
  schedule();
  return state;
}
