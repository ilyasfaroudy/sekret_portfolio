// The gallery stays in flow. Its leading edge covers the station on the
// same scroll that tilts the camera, so reversing never queues a tween.
export function connectGallery(host, wake, motion, playback) {
  const station = host.parentElement;
  const work = document.querySelector('#work');
  const intro = station.querySelector('.positioning');
  const state = { pull: 0, inGrid: false };
  let queued = false;
  function update() {
    queued = false;
    const end = work.offsetTop;
    const y = Math.min(end, Math.max(0, scrollY));
    const disabled = motion.matches || document.body.classList.contains('scene-failed');
    const narrow = innerWidth <= 850;
    const start = Math.max(narrow ? end - host.offsetHeight : 0, end - innerHeight + 18);
    const shift = disabled ? 0 : Math.max(0, y - start);
    const t = Math.min(1, shift / Math.max(1, end - start));
    const progress = t * t * (3 - 2 * t);
    const covered = y >= end - 2;
    if (covered !== state.inGrid) {
      state.inGrid = covered;
      playback();
    }
    state.pull = progress;
    host.style.translate = shift ? '0 ' + shift * (narrow ? 0.71 : 0.8) + 'px' : '';
    const edge = Math.round(Math.min(innerWidth * 0.064, 100) * Math.sin(Math.PI * t));
    work.style.setProperty('--edge', edge + 'px');
    work.style.setProperty('--half', edge * 0.5 + 'px');
    intro.style.opacity = String(Math.max(0, 1 - t * 6));
    intro.style.pointerEvents = t > 0.16 ? 'none' : '';
    wake();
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
  host.addEventListener('webglcontextlost', schedule, true);
  schedule();
  return state;
}
