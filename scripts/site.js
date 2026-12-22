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
if (load) {
  const host = document.querySelector('#stage'),
    hint = document.querySelector('#hint');
  const fallback = () => {
    host.classList.add('still');
    hint.textContent = en ? 'Still view' : 'Статичный вид';
    load.hidden = false;
    load.disabled = false;
  };
  async function start() {
    load.hidden = true;
    load.disabled = true;
    hint.textContent = en ? 'Loading 3D model…' : 'Загрузка модели…';
    try {
      await (await import('./viewer.js')).show(host);
      hint.textContent = '';
    } catch {
      fallback();
    }
  }
  load.onclick = start;
  if (navigator.connection?.saveData || navigator.deviceMemory <= 2 || !window.WebGL2RenderingContext)
    fallback();
  else start();
}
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
const fine = matchMedia('(hover:hover) and (pointer:fine)');
if (fine.matches) {
  const eye = document.createElement('div');
  eye.id = 'eye';
  eye.hidden = true;
  eye.setAttribute('aria-hidden', 'true');
  eye.innerHTML = '<img alt="" src="assets/sekret_main_logo_half.svg">';
  document.body.append(eye);
  function hideEye() {
    eye.hidden = true;
    document.documentElement.classList.remove('eye');
  }
  document.addEventListener(
    'pointermove',
    (event) => {
      if (
        !fine.matches ||
        event.pointerType !== 'mouse' ||
        event.target.closest('input,textarea,select,option,video,#stage canvas')
      ) {
        hideEye();
        return;
      }
      eye.style.transform = 'translate3d(' + event.clientX + 'px,' + event.clientY + 'px,0)';
      eye.classList.toggle('hot', !!event.target.closest('a,button,.aim'));
      eye.hidden = false;
      document.documentElement.classList.add('eye');
    },
    { passive: true },
  );
  document.documentElement.addEventListener('pointerleave', hideEye);
  window.addEventListener('blur', hideEye);
  fine.addEventListener('change', hideEye);
}
