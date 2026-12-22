const en = document.documentElement.lang === 'en';
const locale = document.querySelector('#locale');
function localize() {
  locale.hash = location.hash;
}
localize();
addEventListener('hashchange', localize);
const scene = document.querySelector('#scene');
if (scene) {
  import('./hero/hero-controller.js')
    .then((m) => m.startHero(scene))
    .catch(() => document.body.classList.add('failed'));
  const filters = [...document.querySelectorAll('.filters button')];
  const gallery = document.querySelector('.gallery');
  filters.forEach(
    (button, i) =>
      (button.onclick = () => {
        filters.forEach((b) => b.setAttribute('aria-pressed', String(b === button)));
        gallery.classList.toggle('filtered', !!i);
        for (const a of gallery.children)
          a.hidden = !!i && !a.dataset.type.includes(button.textContent);
      }),
  );
}
const load = document.querySelector('#load');
if (load)
  load.onclick = async () => {
    const hint = document.querySelector('#hint');
    load.disabled = true;
    load.textContent = en ? 'Loading…' : 'Загрузка…';
    try {
      await (await import('./viewer.js')).show(document.querySelector('#stage'));
      hint.textContent = en
        ? 'Drag or use arrow keys to rotate. Select a door to move it.'
        : 'Вращайте мышью, касанием или стрелками. Нажмите на дверь, чтобы сдвинуть её.';
    } catch (err) {
      hint.textContent = en
        ? '3D unavailable. Check WebGL or your connection.'
        : '3D недоступно. Проверьте WebGL и соединение.';
      load.textContent = en ? 'Try again' : 'Повторить';
      load.disabled = false;
    }
  };

const menu = document.querySelector('#menu');
function closeMenu() {
  menu.setAttribute('aria-expanded', 'false');
}
menu.onclick = () =>
  menu.setAttribute('aria-expanded', String(menu.getAttribute('aria-expanded') !== 'true'));
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && menu.getAttribute('aria-expanded') === 'true') {
    closeMenu();
    menu.focus();
  }
});
document.addEventListener('click', (e) => {
  if (!menu.contains(e.target)) closeMenu();
});
document.addEventListener('focusin', (e) => {
  if (!e.target.closest('header')) closeMenu();
});
