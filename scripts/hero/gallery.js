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
    const narrow = matchMedia('(max-width:850px)').matches;
    const edgeTop = work.getBoundingClientRect().top;
    const disabled = motion.matches || document.body.classList.contains('scene-failed');
    // Mobile scrolls in normal flow. Only animate the seam once the bottom
    // of the entire rig has entered the viewport. Keep camera travel independent.
    const viewport = window.visualViewport?.height || innerHeight;
    const travel = Math.max(1, narrow ? viewport : Math.min(viewport, work.offsetTop));
    const shift = Math.max(0, Math.min(travel, travel - edgeTop));
    const t = disabled ? 0 : shift / travel;
    const cameraT = narrow && !disabled
      ? Math.min(1, Math.max(0, -host.getBoundingClientRect().top / host.offsetHeight))
      : t;
    const covered = edgeTop <= 0;
    if (covered !== state.inGrid) {
      state.inGrid = covered;
      playback();
    }
    state.pull = cameraT * cameraT * (3 - 2 * cameraT);
    host.style.translate = narrow || !t ? '' : '0 ' + shift * 0.53 + 'px';
    const module = Math.min(innerWidth / (narrow ? 12 : 16), 100);
    const edge = module * Math.sin(Math.PI * t);
    work.style.setProperty('--edge', edge + 'px');
    work.style.setProperty('--half', edge * 0.5 + 'px');
    intro.style.opacity = narrow ? '' : String(Math.max(0, 1 - t * 6));
    intro.style.pointerEvents = !narrow && t > 0.16 ? 'none' : '';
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
  window.visualViewport?.addEventListener('resize', schedule);
  new ResizeObserver(schedule).observe(station);
  motion.addEventListener('change', schedule);
  host.addEventListener('webglcontextlost', schedule, true);
  schedule();
  return state;
}
