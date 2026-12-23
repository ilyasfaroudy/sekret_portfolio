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

  const items = [...gallery.children];
  const mobile = matchMedia('(max-width:680px)');
  const ratio = (a) => {
    const im = a.querySelector('img');
    return +im.getAttribute('width') / +im.getAttribute('height');
  };
  let selected = 0;
  function arrange() {
    const nodes = items.filter(
      (a) => !selected || a.dataset.type.includes(filters[selected].textContent),
    );
    const rows = [];
    if (!selected && !mobile.matches) {
      const lengths = [3, 3, 3, 2];
      for (const count of lengths) rows.push(nodes.splice(0, count));
    } else {
      // Minimize deviation from a common target row height without cropping.
      const n = nodes.length,
        score = Array(n + 1).fill(Infinity),
        take = [],
        goal = mobile.matches ? 1.85 : 3.85;
      score[n] = 0;
      for (let i = n - 1; i >= 0; i--) {
        let sum = 0;
        for (let j = i; j < Math.min(n, i + (mobile.matches ? 2 : 4)); j++) {
          sum += ratio(nodes[j]);
          const cost = (sum - goal) ** 2 + score[j + 1];
          if (cost < score[i]) {
            score[i] = cost;
            take[i] = j - i + 1;
          }
        }
      }
      for (let i = 0; i < n; i += take[i]) rows.push(nodes.slice(i, i + take[i]));
    }
    gallery.replaceChildren(
      ...rows.map((group) => {
        const row = document.createElement('div');
        row.className = 'spread';

        group.forEach((a) => {
          a.style.flex = ratio(a) + ' 1 0%';
          row.append(a);
        });
        return row;
      }),
    );
  }
  filters.forEach(
    (button, i) =>
      (button.onclick = () => {
        selected = i;
        filters.forEach((b) => b.setAttribute('aria-pressed', String(b === button)));
        arrange();
      }),
  );
  mobile.addEventListener('change', arrange);
  arrange();
  if (location.hash === '#archive') location.replace('#work');
  const word = document.querySelector('.word');
  const about = word.parentElement;
  function typeset() {
    word.style.setProperty('--sx', (about.clientWidth * 0.96) / word.offsetWidth);
    word.style.setProperty('--sy', (about.clientHeight * 1.35) / word.offsetHeight);
  }
  new ResizeObserver(typeset).observe(about);
  document.fonts.ready.then(typeset);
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
