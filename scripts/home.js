// Home entry: ordinary navigation remains available when WebGL cannot start.
const host = document.getElementById('scene');
if (!navigator.connection?.saveData && !(navigator.deviceMemory && navigator.deviceMemory < 3)) {
  import('./hero/hero-controller.js').then(m => m.startHero(host)).catch(error => {
    console.warn('Workspace unavailable; project links remain available.', error);
    document.body.classList.remove('scene-ready');document.body.classList.add('scene-failed');
  });
} else document.body.classList.add('scene-failed');
window.addEventListener('pageshow', () => document.querySelector('.screen-transition')?.remove());
