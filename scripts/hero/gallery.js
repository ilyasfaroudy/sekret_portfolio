// Desktop uses a camera pullback. On phones the real links take over from
// the flat projection, each following its own path without scaling the grid.
export function connectGallery(host, monitors, wake, motion, playback) {
  const station = host.parentElement,
    work = document.querySelector('#work'),
    gallery = work.querySelector('.gallery');
  const mobile = matchMedia('(max-width:850px)');
  const links = monitors.map(({ userData: d }) => ({
    d,
    img: gallery.querySelector('a[href="' + d.data.url + '"] img'),
  }));
  const state = { flat: 0, inGrid: false, pull: 0 };
  const ease = (a, b, x) => {
    const u = Math.max(0, Math.min(1, (x - a) / (b - a)));
    return u * u * (3 - 2 * u);
  };
  let pending = false,
    last = -1;
  function update() {
    pending = false;
    const end = work.offsetTop;
    const p =
      motion.matches || document.body.classList.contains('scene-failed')
        ? 0
        : Math.min(1, Math.max(0, scrollY / end));
    if (last === p && (p === 0 || p === 1)) return;
    last = p;
    const phone = mobile.matches;
    const stopped = state.flat > 0 || state.inGrid;
    state.pull = phone ? 0 : ease(0, 0.82, p);
    state.flat = phone ? ease(0.035, 0.22, p) : 0;
    state.inGrid = p >= (phone ? 0.22 : 0.86);
    if (stopped !== (state.flat > 0 || state.inGrid)) playback();
    work.style.setProperty('--intro', phone && p < 0.22 ? 1 - state.flat : 1);
    const join = phone && p >= 0.22 && p < 1;
    work.classList.toggle('joining', join);
    station.classList.toggle('transferred', join);
    station.style.setProperty('--fold', state.flat);
    host.style.opacity = 1 - ease(0.08, 1, state.pull);

    if (join) {
      const show = ease(0.46, 0.69, p);
      work.style.setProperty('--paper', ease(0.64, 0.82, p));
      work.style.setProperty('--reveal', show);
      const offset = -Math.max(0, end - scrollY);
      work.style.translate = '0 ' + offset + 'px';
      work.style.setProperty('--tiles', ease(0.62, 0.82, p));
      const r = host.getBoundingClientRect();
      const boxes = links.map(
        ({ img }) => img && [img.parentElement.getBoundingClientRect(), img.offsetHeight],
      );
      // Make space from the bottom up. Keep the two columns at the edges
      // until each image has a full row available to expand into.
      const blend = (a, b, t) => a + (b - a) * t;
      let bottom = 0;
      for (const row of [[3], [0, 2], [1, 5], [4, 6]]) {
        let next = bottom;
        for (const i of row) {
          const { d, img } = links[i];
          const [box, h] = boxes[i] || [];
          if (!box?.width) continue;
          const f = d.flat;
          const move = ease(
            [0.54, 0.56, 0.47, 0.22, 0.59, 0.56, 0.59][i],
            [0.9, 0.94, 0.83, 0.68, 0.96, 0.94, 0.96][i],
            p,
          );
          // Hand the second row to Safety once the car has cleared it.
          const expand = i === 2 ? ease(0.64, 0.83, p) : move;
          const scale = blend((f.width * r.width) / box.width, 1, expand);
          const x = blend(r.left + f.cx * r.width, box.left + box.width / 2, expand);
          const origin =
            r.top + Math.max(0, scrollY - end * 0.22) + (f.cy - f.height / 2) * r.height;
          const track = blend(origin, box.top, i === 0 ? ease(0.45, 0.83, p) : move);
          const top = blend(Math.max(track, bottom), track, ease(0.79, 0.96, p));
          const dx = x - box.left - box.width / 2,
            dy = top - box.top + ((scale - 1) * h) / 2;
          img.style.transform = 'translate3d(' + dx + 'px,' + dy + 'px,0) scale(' + scale + ')';
          img.classList.add('landing');
          next = Math.max(next, top + scale * h + 8);
        }
        bottom = next;
      }
    } else {
      work.style.translate = '';
      for (const { img } of links)
        if (img?.classList.contains('landing')) {
          img.style.transform = '';
          img.classList.remove('landing');
        }
    }
    wake();
  }
  function schedule() {
    if (!pending) {
      pending = true;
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
