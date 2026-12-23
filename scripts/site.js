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
  if (
    navigator.connection?.saveData ||
    navigator.deviceMemory <= 2 ||
    !window.WebGL2RenderingContext
  )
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
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
const fine = matchMedia('(hover:hover) and (pointer:fine)');
const label = (ru, english) => (en ? english : ru);
const trail = [];
let last;
function clearTrail() {
  last = null;
  trail.splice(0).forEach((node) => node.remove());
}
document.addEventListener(
  'pointermove',
  (e) => {
    if (
      !fine.matches ||
      reduceMotion.matches ||
      e.pointerType !== 'mouse' ||
      e.buttons ||
      e.target.closest('input,select,textarea,.choice,.player,.ribbon,#stage,[contenteditable]')
    )
      return clearTrail();
    const x = e.clientX,
      y = e.clientY;
    if (last && e.timeStamp - last.t < 130) {
      const dx = x - last.x,
        dy = y - last.y;
      if (Math.hypot(dx, dy) < 78) return;
      const stamp = document.createElement('img');
      stamp.alt = '';
      stamp.src = 'assets/sekret_main_logo_half.svg';
      stamp.className = 'stamp';
      Object.assign(stamp.style, {
        left: last.x + 'px',
        top: last.y + 'px',
        rotate: Math.atan2(dy, dx) + 'rad',
      });
      if (trail.length >= 3) trail.shift().remove();
      document.body.append(stamp);
      trail.push(stamp);
      stamp.onanimationend = () => {
        stamp.remove();
        const i = trail.indexOf(stamp);
        if (i >= 0) trail.splice(i, 1);
      };
    }
    last = { x, y, t: e.timeStamp };
  },
  { passive: true },
);
document.documentElement.addEventListener('pointerleave', clearTrail);
reduceMotion.addEventListener('change', clearTrail);
window.addEventListener('blur', clearTrail);

const ribbon = document.querySelector('.ribbon');
if (ribbon) {
  const [prev, next] = document.querySelectorAll('.pan-tools button');
  const update = () => {
    prev.disabled = ribbon.scrollLeft < 1;
    next.disabled = ribbon.scrollLeft + ribbon.clientWidth >= ribbon.scrollWidth - 1;
  };
  const go = (dir) =>
    ribbon.scrollBy({
      left: dir * ribbon.firstElementChild.clientHeight,
      behavior: reduceMotion.matches ? 'instant' : 'smooth',
    });
  prev.onclick = () => go(-1);
  next.onclick = () => go(1);
  ribbon.addEventListener('scroll', update, { passive: true });
  new ResizeObserver(update).observe(ribbon);
  ribbon.onkeydown = (e) => {
    if (e.key === 'Home' || e.key === 'End') {
      e.preventDefault();
      ribbon.scrollLeft = e.key === 'Home' ? 0 : ribbon.scrollWidth;
    }
    if (['ArrowLeft', 'ArrowRight'].includes(e.key)) {
      e.preventDefault();
      go(e.key === 'ArrowLeft' ? -1 : 1);
    }
  };
  let start, offset;
  ribbon.onpointerdown = (e) => {
    if (e.pointerType !== 'mouse' || e.button) return;
    ribbon.setPointerCapture(e.pointerId);
    start = e.clientX;
    offset = ribbon.scrollLeft;
  };
  ribbon.onpointermove = (e) => {
    if (e.pointerType === 'mouse' && ribbon.hasPointerCapture(e.pointerId))
      ribbon.scrollLeft = offset + start - e.clientX;
  };
}

for (const select of document.querySelectorAll('.brief-field select')) {
  const wrap = document.createElement('div'),
    button = document.createElement('button'),
    list = document.createElement('div');
  const id = select.id,
    caption = select.labels[0];
  wrap.className = 'choice';
  button.type = 'button';
  button.id = id + '-button';
  caption.id = id + '-label';
  caption.htmlFor = button.id;
  list.id = id + '-list';
  list.hidden = true;
  list.role = 'listbox';
  list.setAttribute('aria-labelledby', caption.id);
  button.role = 'combobox';
  button.setAttribute('aria-labelledby', caption.id);
  button.setAttribute('aria-controls', list.id);
  button.setAttribute('aria-expanded', 'false');
  button.setAttribute('aria-required', select.required);
  button.setAttribute('aria-describedby', select.getAttribute('aria-describedby'));
  select.after(wrap);
  wrap.append(button, list);
  select.hidden = true;
  const items = Array.from(select.options, (o, i) => {
    const item = document.createElement('div');
    item.role = 'option';
    item.textContent = o.text;
    item.id = id + '-' + i;
    item.onmousedown = (e) => e.preventDefault();
    item.onclick = () => {
      active = i;
      close(true);
      button.focus({ preventScroll: true });
    };
    list.append(item);
    return item;
  });
  let active = select.selectedIndex;
  function sync() {
    button.textContent = select.selectedOptions[0].text;
    items.forEach((item, i) => item.setAttribute('aria-selected', i === select.selectedIndex));
    button.setAttribute('aria-invalid', select.getAttribute('aria-invalid') || 'false');
  }
  function show(i) {
    active = Math.max(0, Math.min(i, items.length - 1));
    list.hidden = false;
    button.setAttribute('aria-expanded', 'true');
    button.setAttribute('aria-activedescendant', items[active].id);
    items.forEach((item, n) => item.classList.toggle('active', n === active));
    const rect = button.getBoundingClientRect();
    wrap.classList.toggle(
      'above',
      innerHeight - rect.bottom < list.offsetHeight && rect.top > innerHeight - rect.bottom,
    );
    items[active].scrollIntoView({ block: 'nearest' });
  }
  function close(commit = false) {
    if (commit) {
      select.selectedIndex = active;
      for (const name of ['input', 'change'])
        select.dispatchEvent(new Event(name, { bubbles: true }));
    }
    list.hidden = true;
    button.setAttribute('aria-expanded', 'false');
    button.removeAttribute('aria-activedescendant');
    sync();
  }
  button.onclick = () => (list.hidden ? show(select.selectedIndex) : close());
  button.onkeydown = (e) => {
    const k = e.key;
    if (k === 'Tab') {
      close(!list.hidden);
      return;
    }
    if ([' ', 'Enter', 'Escape', 'ArrowDown', 'ArrowUp', 'Home', 'End'].includes(k)) {
      e.preventDefault();
      if (k === 'Escape') return close();
      if (k === ' ' || k === 'Enter') return list.hidden ? show(select.selectedIndex) : close(true);
      show(
        k === 'Home'
          ? 0
          : k === 'End'
            ? items.length - 1
            : list.hidden
              ? select.selectedIndex
              : active + (k === 'ArrowDown' ? 1 : -1),
      );
    } else if (k.length === 1 && !e.ctrlKey && !e.metaKey) {
      const match = items.findIndex((i) => i.textContent.toLowerCase().startsWith(k.toLowerCase()));
      if (match >= 0) show(match);
    }
  };
  button.onblur = () => {
    close();
    select.dispatchEvent(new Event('blur'));
  };
  document.addEventListener('pointerdown', (e) => {
    if (!wrap.contains(e.target)) close();
  });
  select.addEventListener('change', sync);
  select.form.addEventListener('reset', () => setTimeout(sync, 0));
  new MutationObserver(sync).observe(select, {
    attributes: true,
    attributeFilter: ['aria-invalid'],
  });
  sync();
}

for (const video of document.querySelectorAll('.case video')) {
  const frame = document.createElement('div');
  frame.className = 'player';
  video.before(frame);
  frame.append(video);
  const bar = document.createElement('div');
  bar.className = 'bar';
  const play = label('Пуск', 'Play'),
    pause = label('Пауза', 'Pause'),
    sound = label('Звук', 'Sound'),
    mute = label('Без звука', 'Mute'),
    full = label('На весь экран', 'Fullscreen');
  bar.innerHTML =
    '<button>' +
    play +
    '</button><input type="range" min="0" max="0" step="0.1" value="0" aria-label="' +
    label('Позиция', 'Seek') +
    '"><span></span><button>' +
    mute +
    '</button><button>' +
    full +
    '</button>';
  frame.append(bar);
  const [toggle, audio, screen] = bar.querySelectorAll('button'),
    range = bar.querySelector('input'),
    time = bar.querySelector('span');
  const fmt = (n) => Math.floor(n / 60) + ':' + String(Math.floor(n % 60)).padStart(2, '0');
  function render() {
    const duration = Number.isFinite(video.duration) ? video.duration : 0;
    range.max = duration;
    range.value = video.currentTime;
    time.textContent = fmt(video.currentTime) + ' / ' + fmt(duration);
    range.setAttribute('aria-valuetext', time.textContent);
    range.style.setProperty(
      '--played',
      (duration ? (100 * video.currentTime) / duration : 0) + '%',
    );
    toggle.textContent = video.paused ? play : pause;
    audio.textContent = video.muted ? sound : mute;
    screen.textContent =
      document.fullscreenElement === frame ? label('Свернуть', 'Exit fullscreen') : full;
  }
  toggle.onclick = video.onclick = () => {
    if (video.paused)
      video.play().catch(() => {
        video.controls = true;
        bar.hidden = true;
      });
    else video.pause();
  };
  if (video.getAttribute('src').endsWith('/noda.mp4')) audio.hidden = true;
  audio.onclick = () => (video.muted = !video.muted);
  range.oninput = () => {
    video.currentTime = +range.value;
    render();
  };
  screen.onclick = async () => {
    if (document.fullscreenElement) return document.exitFullscreen();
    try {
      await frame.requestFullscreen();
    } catch {
      if (video.webkitEnterFullscreen) video.webkitEnterFullscreen();
      else {
        video.controls = true;
        bar.hidden = true;
      }
    }
  };
  for (const event of ['timeupdate', 'durationchange', 'volumechange', 'play', 'pause', 'ended'])
    video.addEventListener(event, render);
  document.addEventListener('fullscreenchange', render);
  video.controls = false;
  render();
}
