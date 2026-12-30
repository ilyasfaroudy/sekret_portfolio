const originCase = new URLSearchParams(location.search).get('from');
const en = document.documentElement.lang === 'en';
const locale = document.querySelector('#locale');
function localize() {
  locale.hash = location.hash;
  if (originCase && document.querySelector('#contactForm'))
    locale.search = '?from=' + encodeURIComponent(originCase);
}
localize();
addEventListener('hashchange', localize);
const scene = document.querySelector('#scene');
if (scene) {
  if (!navigator.connection?.saveData && !(navigator.deviceMemory <= 2))
    import('./hero/hero-controller.js')
      .then((m) => m.startHero(scene))
      .catch(() => document.body.classList.add('failed'));
  const filters = [...document.querySelectorAll('.filters button')];
  const gallery = document.querySelector('.gallery');

  const items = [...gallery.children];
  const preview = gallery.querySelector('.preview');
  preview.addEventListener('playing', () => preview.classList.add('playing'));
  preview.addEventListener('emptied', () => preview.classList.remove('playing'));
  document.querySelectorAll('.services [data-filter]').forEach((link) => {
    link.onclick = () => {
      const i = Number(link.dataset.filter);
      if (i !== 6) return filters[i].click();
      selected = 1;
      combined = true;
      filters.forEach((b, j) => b.setAttribute('aria-pressed', String(j === 1 || j === 4)));
      arrange();
    };
  });
  gallery.addEventListener('pointerdown', (e) => {
    const a = e.target.closest('a');
    if (!a || e.button !== 0) return;
    const rect = a.getBoundingClientRect();
    const top = a.querySelector('h3').getBoundingClientRect().top;
    const x = e.clientX - rect.left,
      y = Math.max(0, e.clientY - top);
    a.style.setProperty('--px', x + 'px');
    a.style.setProperty('--py', y + 'px');
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches)
      a.animate(
        [
          { clipPath: 'circle(0px at ' + x + 'px ' + y + 'px)' },
          { clipPath: 'circle(' + rect.width + 'px at ' + x + 'px ' + y + 'px)' },
        ],
        { pseudoElement: '::before', duration: 340, easing: 'ease-out' },
      );
  });
  const mobile = matchMedia('(max-width:680px)');
  const ratio = (a) => {
    const im = a.querySelector('img');
    return +im.getAttribute('width') / +im.getAttribute('height');
  };
  let selected = 0,
    combined = false;
  function arrange() {
    const nodes = items.filter(
      (a) =>
        !selected ||
        (selected === 1 ? /3D|Motion/.test(a.dataset.type) && combined : false) ||
        a.dataset.type.includes(filters[selected].textContent),
    );
    const rows = [];
    if (!selected && !mobile.matches) {
      const lengths = [2, 3, 2, 3, 3];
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
        combined = false;
        selected = i;
        filters.forEach((b) => b.setAttribute('aria-pressed', String(b === button)));
        arrange();
      }),
  );
  mobile.addEventListener('change', arrange);
  arrange();
  if (location.hash === '#archive') location.replace('#work');
}
const load = document.querySelector('#load');
if (load) {
  const host = document.querySelector('#stage'),
    hint = document.querySelector('#hint');
  const fallback = (failure = false) => {
    host.classList.add('still');
    hint.textContent = en ? 'Still view' : 'Статичный вид';
    if (failure) {
      hint.textContent = en ? 'Could not load the 3D model.' : 'Не удалось загрузить 3D-модель.';
      load.textContent = en ? 'Try again' : 'Повторить';
    }
    load.hidden = false;
    load.disabled = false;
  };
  async function start() {
    host.classList.remove('still');
    load.hidden = true;
    load.disabled = true;
    hint.textContent = en ? 'Loading 3D model' : 'Загрузка 3D-модели';
    try {
      await (await import('./viewer.js')).show(host);
      hint.textContent = '';
    } catch {
      fallback(true);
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

const ribbon = document.querySelector('.pan .ribbon');
if (ribbon) {
  const [prev, next] = document.querySelectorAll('.pan-tools button');
  const slider = document.querySelector('.pan-tools input');
  const extent = () => ribbon.scrollWidth - ribbon.clientWidth;
  slider.oninput = () => {
    ribbon.scrollLeft = (extent() * slider.value) / slider.max;
  };
  slider.onkeydown = (e) => {
    if (['ArrowRight', 'ArrowLeft', 'ArrowUp', 'ArrowDown'].includes(e.key)) {
      e.preventDefault();
      go(['ArrowLeft', 'ArrowDown'].includes(e.key) ? -1 : 1);
    }
  };
  const update = () => {
    const progress = extent() ? Math.max(0, Math.min(1, ribbon.scrollLeft / extent())) : 0;
    slider.value =
      ribbon.scrollLeft < 1
        ? 0
        : extent() - ribbon.scrollLeft < 1
          ? slider.max
          : Math.round(progress * slider.max);
    slider.style.setProperty('--played', progress * 100 + '%');
    slider.setAttribute('aria-valuetext', Math.round(progress * 100) + '%');
    prev.disabled = ribbon.scrollLeft < 1;
    next.disabled = ribbon.scrollLeft + ribbon.clientWidth >= ribbon.scrollWidth - 1;
  };
  const go = (dir) =>
    ribbon.scrollBy({
      left: (dir * ribbon.getBoundingClientRect().width) / 2,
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
  if (select.id === 'brief-service') {
    const services = new Map([
      ['3D / Motion', ['runway', 'ozon', 'delorean', 'noda', '4']],
      ['Графический дизайн', ['sollar', 'adl', 'tee', 'book', '1', 'blue']],
      ['Брендинг', ['identity']],
      ['Веб-дизайн', ['safety']],
    ]);
    for (const [service, cases] of services) if (cases.includes(originCase)) select.value = service;
  }
  let active = select.selectedIndex;
  function sync() {
    button.textContent = select.selectedOptions[0].text;
    items.forEach((item, i) => item.setAttribute('aria-selected', i === select.selectedIndex));
    button.setAttribute('aria-invalid', select.getAttribute('aria-invalid') || 'false');
  }
  function show(i, keyboard = true) {
    active = Math.max(0, Math.min(i, items.length - 1));
    list.hidden = false;
    button.setAttribute('aria-expanded', 'true');
    button.setAttribute('aria-activedescendant', items[active].id);
    items.forEach((item, n) => item.classList.toggle('active', keyboard && n === active));
    const rect = button.getBoundingClientRect();
    wrap.classList.toggle(
      'above',
      innerHeight - rect.bottom < list.offsetHeight + 6 && rect.top > innerHeight - rect.bottom,
    );
    const item = items[active];
    if (item.offsetTop < list.scrollTop + 6) list.scrollTop = item.offsetTop - 6;
    if (item.offsetTop + item.offsetHeight > list.scrollTop + list.clientHeight - 6)
      list.scrollTop = item.offsetTop + item.offsetHeight - list.clientHeight + 6;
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
  button.onclick = (event) => (list.hidden ? show(select.selectedIndex, !event.detail) : close());
  list.addEventListener('pointermove', () =>
    list.querySelector('.active')?.classList.remove('active'),
  );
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

for (const video of document.querySelectorAll('.case video:not(.loop)')) {
  const frame = document.createElement('div');
  frame.className = 'player';
  video.before(frame);
  frame.append(video);
  const bar = document.createElement('div');
  bar.className = 'bar';
  const play = label('Смотреть', 'Play'),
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
  function fit() {
    if (!video.videoWidth) return;
    const ratio = video.videoWidth / video.videoHeight;
    frame.style.setProperty('--ratio', ratio);
    // Keep the entire picture and transport together on short displays.
    const room =
      document.fullscreenElement === frame ? innerHeight : Math.max(300, innerHeight * 0.92);
    frame.style.setProperty('--fit', Math.max(0, room - bar.offsetHeight) * ratio + 'px');
  }
  video.addEventListener('loadedmetadata', fit);
  document.addEventListener('fullscreenchange', fit);
  window.addEventListener('resize', fit);
  new ResizeObserver(fit).observe(bar);
  fit();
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

// Each tile shares a single coordinate system. The grid stays visible over the moving crops.
function composePrint(root, frames, pattern) {
  const tiles = document.createDocumentFragment();
  pattern.forEach(([x, y, w, h, source, delay, edge]) => {
    const tile = document.createElement('span');
    const plate = document.createElement('span');
    tile.style.cssText =
      'left:' +
      x * 12.5 +
      '%;top:' +
      y * 20 +
      '%;width:' +
      w * 12.5 +
      '%;height:' +
      h * 20 +
      '%;--delay:' +
      delay +
      'ms;--cut:' +
      edge;
    const [file, size, focus] = frames[source];
    plate.style.cssText =
      'width:' +
      800 / w +
      '%;height:' +
      500 / h +
      '%;left:' +
      (-x * 100) / w +
      '%;top:' +
      (-y * 100) / h +
      '%;background:url(assets/work/' +
      file +
      ') ' +
      focus +
      ' / ' +
      size +
      ' no-repeat';
    tile.append(plate);
    tiles.append(tile);
  });
  root.append(tiles);
  root.classList.add('mosaic');
  if (!reduceMotion.matches && 'IntersectionObserver' in window) {
    root.classList.add('waiting');
    const entry = new IntersectionObserver(
      ([record]) => {
        if (record.isIntersecting) {
          entry.disconnect();
          root.classList.remove('waiting');
        }
      },
      { threshold: 0.12 },
    );
    entry.observe(root);
  }
}
const left = 'inset(0 100% 0 0)',
  up = 'inset(100% 0 0 0)',
  right = 'inset(0 0 0 100%)';
const book = document.querySelector('[data-case=book] .slice');
if (book)
  composePrint(
    book,
    [
      ['book-4.jpg', 'cover', 'center 36%'],
      ['book-2.jpg', 'cover', 'center 44%'],
    ],
    [
      [0, 0, 4, 5, 0, 0, left],
      [4, 0, 4, 2, 1, 160, right],
      [4, 2, 4, 3, 0, 80, up],
    ],
  );

const bio = document.querySelector('#about');
if (bio) {
  const word = bio.querySelector('.word');
  bio.onpointermove = (e) => {
    if (e.pointerType !== 'mouse' || reduceMotion.matches) return;
    const r = bio.getBoundingClientRect();
    word.style.setProperty('--shift', ((e.clientX - r.left) / r.width - 0.5) * 2.1 + 'vw');
  };
  bio.onpointerleave = () => word.style.removeProperty('--shift');
}

// Decorative clips only decode in view. Keep the poster on constrained devices.
for (const clip of document.querySelectorAll('video.loop')) {
  let visible = false;
  const player = document.querySelector('.player video');
  player?.addEventListener('play', refresh);
  player?.addEventListener('pause', refresh);
  function refresh() {
    if (reduceMotion.matches || navigator.connection?.saveData) {
      clip.pause();
      if (clip.hasAttribute('src')) {
        clip.removeAttribute('src');
        clip.load();
      }
    } else if (visible && !document.hidden && (!player || player.paused)) {
      clip.muted = true;
      if (!clip.hasAttribute('src'))
        clip.src =
          clip.dataset.small && matchMedia('(max-width: 850px)').matches
            ? clip.dataset.small
            : clip.dataset.src;
      clip.play().catch(() => {});
    } else clip.pause();
  }
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    refresh();
  }).observe(clip);
  document.addEventListener('visibilitychange', refresh);
  reduceMotion.addEventListener('change', refresh);
}

// Keep one complete sequence on either side of the visible posts.
for (const feed of document.querySelectorAll('.feed')) {
  const originals = [...feed.children];
  const duplicate = () =>
    originals.map((img) => {
      const twin = img.cloneNode();
      twin.alt = '';
      twin.setAttribute('aria-hidden', 'true');
      return twin;
    });
  feed.prepend(...duplicate());
  feed.append(...duplicate());
  let period = 0;
  new ResizeObserver(() => {
    const fraction = period ? feed.scrollLeft / period : 1;
    period = feed.scrollWidth / 3;
    feed.scrollLeft = fraction * period;
  }).observe(feed);
  feed.onscroll = () => {
    if (!period) return;
    if (feed.scrollLeft < period * 0.5) feed.scrollLeft += period;
    else if (feed.scrollLeft > period * 1.5) feed.scrollLeft -= period;
  };
  function step(dir) {
    feed.scrollBy({
      left: (dir * period) / originals.length,
      behavior: reduceMotion.matches ? 'instant' : 'smooth',
    });
  }
  feed.nextElementSibling
    .querySelectorAll('button')
    .forEach((btn, i) => (btn.onclick = () => step(i ? 1 : -1)));
  feed.onkeydown = (e) => {
    if (['ArrowRight', 'ArrowLeft'].includes(e.key)) {
      e.preventDefault();
      step(e.key === 'ArrowRight' ? 1 : -1);
    }
  };
  let x;
  feed.onpointerdown = (e) => {
    if (e.pointerType !== 'mouse' || e.button) return;
    e.preventDefault();
    feed.setPointerCapture(e.pointerId);
    x = e.clientX;
  };
  feed.onpointermove = (e) => {
    if (e.pointerType === 'mouse' && feed.hasPointerCapture(e.pointerId)) {
      feed.scrollLeft += x - e.clientX;
      x = e.clientX;
    }
  };
}
for (const btn of document.querySelectorAll('[data-door]')) {
  const narrow = matchMedia('(max-width:850px)');
  const { open, close } = btn.dataset;
  function shorten() {
    const opening = btn.textContent.trim() === btn.dataset.open;
    for (const [key, text] of Object.entries({ open, close }))
      btn.dataset[key] = narrow.matches ? text.replace(/ (дверь|door)$/i, '') : text;
    btn.textContent = opening ? btn.dataset.open : btn.dataset.close;
  }
  shorten();
  narrow.addEventListener('change', shorten);
}
// Only catalogue IDs and predefined attribution codes may leave this page.
const caseKeys = [
  'runway',
  'safety',
  'sollar',
  'ozon',
  'delorean',
  'noda',
  'identity',
  'adl',
  'tee',
  '1',
  'book',
  '4',
  'blue',
];
const dimensions = {
  source: ['telegram', 'vk', 'instagram', 'behance', 'google', 'yandex', 'direct'],
  medium: ['social', 'referral', 'organic', 'cpc', 'email', 'qr'],
  campaign: ['portfolio', 'winter', 'launch', 'ozon', 'safety'],
};
const params = new URLSearchParams(location.search);
const attribution = {};
try {
  const saved = JSON.parse(sessionStorage.getItem('sekret:ref') || '{}');
  for (const [key, allowed] of Object.entries(dimensions)) {
    let value = params.has('utm_source') ? null : saved[key];
    if (params.has('utm_' + key)) value = params.get('utm_' + key);
    if (!value && key === 'source')
      value =
        { 't.me': 'telegram', 'vk.com': 'vk', 'www.google.com': 'google', 'yandex.ru': 'yandex' }[
          document.referrer ? new URL(document.referrer).hostname : ''
        ] || 'direct';
    if (allowed.includes(value)) attribution[key] = value;
  }
  sessionStorage.setItem('sekret:ref', JSON.stringify(attribution));
} catch {}
if (
  navigator.doNotTrack !== '1' &&
  !navigator.globalPrivacyControl &&
  location.protocol === 'https:' &&
  !location.hostname.endsWith('.github.io')
) {
  window.addEventListener('sekret:analytics', ({ detail }) => {
    const project = document.body.dataset.case || originCase;
    if (
      ![
        'page_view',
        'case_view',
        'telegram_click',
        'vk_click',
        'brief_open',
        'brief_sent',
      ].includes(detail?.event)
    )
      return;
    fetch('/api/metrics', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      keepalive: true,
      referrerPolicy: 'no-referrer',
      credentials: 'omit',
      body: JSON.stringify({
        event: detail.event,
        project: caseKeys.includes(project) ? project : 'home',
        language: en ? 'en' : 'ru',
        ...attribution,
      }),
    }).catch(() => {});
  });
}
const brief = document.querySelector('#contactForm');
if (brief) {
  let opened = false;
  const track = () => {
    if (!opened) {
      opened = true;
      report('brief_open');
    }
  };
  brief.addEventListener('focusin', track);
  brief.addEventListener('briefvisit', track);
  if (location.hash === '#contact') track();
}

function report(event) {
  window.dispatchEvent(
    new CustomEvent('sekret:analytics', {
      detail: {
        event,
        project: document.body.dataset.case || null,
        language: document.documentElement.lang,
      },
    }),
  );
}
report('page_view');
if (document.body.dataset.case) report('case_view');
document.addEventListener('briefsent', () => report('brief_sent'));
document.addEventListener('click', (e) => {
  const a = e.target.closest('a');
  if (a?.hostname === 'vk.com') report('vk_click');
  if (a?.hostname === 't.me') report('telegram_click');
  if (brief && (a?.hash === '#contact' || a?.hash === '#brief-name'))
    brief.dispatchEvent(new Event('briefvisit'));
});

// Name only the selected cover. Other links keep ordinary cross-document navigation.
function shareArtwork(event, otherURL) {
  const transition = event.viewTransition;
  if (!transition || reduceMotion.matches || !otherURL) return;
  const path = new URL(otherURL).pathname.split('/').pop();
  const card = [...document.querySelectorAll('.gallery a')].find(
    (a) => a.getAttribute('href') === path,
  );
  const artwork = card?.querySelector('img');
  if (!artwork) return;
  artwork.style.viewTransitionName = 'art';
  transition.ready.catch(() => {});
  const clear = () => artwork.style.removeProperty('view-transition-name');
  transition.finished.then(clear, clear);
}
if (scene) {
  addEventListener('pageswap', (e) => shareArtwork(e, e.activation?.entry?.url));
  addEventListener('pagereveal', (e) => shareArtwork(e, window.navigation?.activation?.from?.url));
}
if (!scene && !reduceMotion.matches && 'IntersectionObserver' in window) {
  const reveal = new IntersectionObserver(
    (entries) => {
      for (const e of entries)
        if (e.isIntersecting) {
          e.target.classList.remove('wait');
          reveal.unobserve(e.target);
        }
    },
    { rootMargin: '0px 0px 5% 0px' },
  );
  document.querySelectorAll('.images .zoom,.promo>.zoom,.detail a').forEach((el, i) => {
    if (el.getBoundingClientRect().top < innerHeight) return;
    el.style.setProperty('--lag', (i % 3) * 55 + 'ms');
    el.classList.add('develop', 'wait');
    reveal.observe(el);
  });
}

// Preserve natural line breaks by reserving the resting width of each word.
function kineticType() {
  const compact = matchMedia('(pointer:coarse), (max-width:850px)');
  const entrance = new IntersectionObserver(
    (entries) => {
      for (const { target, isIntersecting } of entries)
        if (isIntersecting && compact.matches && !reduceMotion.matches) {
          target.classList.add('moving');
          setTimeout(() => target.classList.remove('moving'), 740);
          entrance.unobserve(target);
        }
    },
    { threshold: 0.45 },
  );
  for (const title of document.querySelectorAll('nav a,.gallery h3')) {
    if (title.children.length) continue;
    const text = title.textContent.trim();
    title.setAttribute('aria-label', text);
    title.classList.add('kinetic');
    title.replaceChildren(
      ...text.split(/(\s+)/).map((word) => {
        if (!word.trim()) return word;
        const box = document.createElement('i'),
          line = document.createElement('b');
        box.className = 'type-word';
        box.setAttribute('aria-hidden', 'true');
        box.dataset.word = word;
        line.className = 'type-line';
        if (word.length >= 4) {
          const n = Math.floor((word.length - 1) / 2);
          const letter = document.createElement('em');
          letter.textContent = word[n];
          line.append(word.slice(0, n), letter, word.slice(n + 1));
        } else line.textContent = word;
        box.append(line);
        return box;
      }),
    );
    const link = title.closest('a');
    if (!link || title.matches('.gallery h3')) entrance.observe(title);
    if (link)
      link.addEventListener('pointerdown', () => {
        title.classList.add('moving');
        setTimeout(() => title.classList.remove('moving'), 420);
      });
  }
}
if ('IntersectionObserver' in window) kineticType();

// Preserve native shaping and wrapping in the original word. The painted
// letters use the advances measured from that word, never their animated width.
function weightWaves() {
  const touch = matchMedia('(pointer:coarse), (max-width:850px)');
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const runs = new Map();
  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting || !touch.matches || entry.intersectionRatio < 0.45) continue;
        observer.unobserve(entry.target);
        if (reduceMotion.matches) continue;
        const letters = runs.get(entry.target).flatMap((run) => run.letters);
        const rest = getComputedStyle(entry.target).fontWeight;
        letters.forEach((letter, i) => {
          letter.animate(
            [{ fontWeight: rest }, { fontWeight: 810 }, { fontWeight: 265 }, { fontWeight: rest }],
            { duration: 520, delay: (i * 380) / letters.length, easing: 'ease-in-out' },
          );
        });
      }
    },
    { threshold: 0.45 },
  );

  function measure(run) {
    const { box, source, letters } = run;
    const rect = box.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const style = getComputedStyle(source);
    const range = document.createRange();
    const positions = letters.map((_, i) => {
      range.setStart(source.firstChild, i);
      range.setEnd(source.firstChild, i + 1);
      return range.getBoundingClientRect().left - rect.left;
    });
    positions.push(rect.width);
    letters.forEach((letter, i) => {
      letter.style.left = positions[i] + 'px';
      letter.style.width = positions[i + 1] - positions[i] + 'px';
    });
    // Sample the resting ink, including counters and spaces. A small tolerance
    // keeps the hit area stable when the stroke becomes lighter under the pointer.
    canvas.width = Math.ceil(rect.width);
    canvas.height = Math.ceil(rect.height);
    ctx.font = style.fontWeight + ' ' + style.fontSize + ' ' + style.fontFamily;
    ctx.textBaseline = 'middle';
    ctx.lineWidth = Math.max(2, parseFloat(style.fontSize) * 0.045);
    letters.forEach((letter, i) => {
      ctx.fillText(letter.textContent, positions[i], rect.height / 2);
      ctx.strokeText(letter.textContent, positions[i], rect.height / 2);
    });
    run.ink = ctx.getImageData(0, 0, canvas.width, canvas.height);
    box.classList.add('ready');
  }
  const resize = new ResizeObserver((entries) => {
    for (const entry of entries) runs.get(entry.target).forEach(measure);
  });
  const titles = document.querySelectorAll('.work-title h2,.lead h1,.cover h1,#about h2');
  for (const title of titles) {
    if (title.children.length) continue;
    const text = title.textContent.trim();
    const words = [];
    title.classList.add('kinetic');
    if (!title.hasAttribute('aria-label') && title.matches('h1,h2'))
      title.setAttribute('aria-label', text);
    title.replaceChildren(
      ...text.split(/(\s+)/).map((word) => {
        if (!word.trim()) return word;
        const box = document.createElement('i');
        box.className = 'wave-word';
        box.setAttribute('aria-hidden', 'true');
        const source = document.createElement('b');
        source.textContent = word;
        const letters = [...word].map((char) => {
          const letter = document.createElement('em');
          letter.setAttribute('aria-hidden', 'true');
          letter.textContent = char;
          return letter;
        });
        box.append(source);
        words.push({ box, source, letters });
        return box;
      }),
    );
    runs.set(title, words);
    for (const word of words) {
      word.box.append(...word.letters);
    }
    resize.observe(title);
    observer.observe(title);
    const surface = title;
    const workTitle = title.matches('.work-title h2');
    let exitTimer;
    function clear() {
      clearTimeout(exitTimer);
      exitTimer = 0;
      if (!title.classList.contains('waving')) return;
      title.classList.remove('waving');
      for (const { letters } of words) for (const letter of letters) letter.style.fontWeight = '';
    }
    surface.addEventListener(
      'pointermove',
      (e) => {
        if (e.pointerType === 'touch' || reduceMotion.matches) return;
        for (const { box, ink } of words) {
          const rect = box.getBoundingClientRect();
          const x = Math.floor(e.clientX - rect.left),
            y = Math.floor(e.clientY - rect.top);
          if (
            !ink ||
            x < 0 ||
            y < 0 ||
            x >= ink.width ||
            y >= ink.height ||
            !ink.data[(y * ink.width + x) * 4 + 3]
          )
            continue;
          clearTimeout(exitTimer);
          exitTimer = 0;
          title.classList.add('waving');
          for (const run of words) {
            const start = run.box.getBoundingClientRect().left;
            run.letters.forEach((letter) => {
              const center =
                start + parseFloat(letter.style.left) + parseFloat(letter.style.width) / 2;
              const distance = (center - e.clientX) / (rect.height * 1.42);
              letter.style.fontWeight = Math.round(
                (workTitle ? 360 : 220) + (workTitle ? 375 : 590) * Math.exp(-distance * distance),
              );
            });
          }
          return;
        }
        // Crossing a counter or a narrow tracking gap shouldn't restart the wave.
        if (workTitle && title.classList.contains('waving')) {
          if (!exitTimer) exitTimer = setTimeout(clear, 100);
        } else clear();
      },
      { passive: true },
    );
    surface.addEventListener('pointerleave', clear);
    window.addEventListener('scroll', clear, { passive: true });
    reduceMotion.addEventListener('change', clear);
  }
  document.fonts.ready.then(() => runs.forEach((words) => words.forEach(measure)));
}
if ('ResizeObserver' in window && 'IntersectionObserver' in window) weightWaves();

// Local coordinates belong to each control. Start at the entry point, then
// follow the pointer with a short, frame-rate independent easing.
for (const el of document.querySelectorAll(
  '#contact .direct a, header .cta, .brief-submit, #work .filters button',
)) {
  let x, y, tx, ty, frame, last;
  function paint() {
    el.style.setProperty('--light-x', x + '%');
    el.style.setProperty('--light-y', y + '%');
  }
  function follow(now) {
    const k = 1 - Math.exp(-Math.min(64, now - last) / 52);
    last = now;
    x += (tx - x) * k;
    y += (ty - y) * k;
    paint();
    frame = Math.hypot(tx - x, ty - y) > 0.12 ? requestAnimationFrame(follow) : 0;
  }
  function point(e) {
    if (el.matches(':disabled')) return;
    const r = el.getBoundingClientRect();
    tx = (100 * (e.clientX - r.left)) / r.width;
    ty = (100 * (e.clientY - r.top)) / r.height;
    if (e.type !== 'pointermove' || reduceMotion.matches) {
      x = tx;
      y = ty;
      paint();
    } else if (!frame) {
      last = performance.now();
      frame = requestAnimationFrame(follow);
    }
  }
  for (const name of ['pointerenter', 'pointermove', 'pointerdown'])
    el.addEventListener(name, point);
  el.addEventListener('pointerleave', () => {
    cancelAnimationFrame(frame);
    frame = 0;
  });
  el.addEventListener('focus', () => {
    if (!el.matches(':focus-visible')) return;
    x = tx = y = ty = 50;
    paint();
  });
}

let pressed;
function releasePress() {
  pressed?.classList.remove('pressed');
  pressed = null;
}
document.addEventListener(
  'pointerdown',
  (e) => {
    releasePress();
    if (e.button !== 0 || !e.isPrimary) return;
    const control = e.target.closest('a,button,summary,[role=option]');
    if (!control || control.matches(':disabled,[aria-disabled=true]')) return;
    pressed = control;
    pressed.classList.add('pressed');
  },
  { passive: true },
);
for (const type of ['pointerup', 'pointercancel', 'blur', 'pagehide'])
  window.addEventListener(type, releasePress);
for (const control of document.querySelectorAll(
  '.gallery a, .direct a, header .cta, button, .request, .choice [role=option]',
)) {
  control.addEventListener('pointerenter', (e) => {
    if (e.pointerType !== 'touch') control.classList.add('pointing');
  });
  control.addEventListener('pointerleave', () => control.classList.remove('pointing'));
}

// Work in fixed font units. The baseline, kerning and painted edges come
// from the bold master. Only the outlines change during a cycle.
async function animateMarks() {
  const hero = document.querySelector('.station h1');
  const footer = document.querySelector('#contact h2');
  if (!hero || !footer) return;
  const ns = 'http://www.w3.org/2000/svg';
  const ctx = document.createElement('canvas').getContext('2d');
  await document.fonts.load('700 100px InterMotion', 'SEKRET DESIGN');
  ctx.font = '700 1000px InterMotion';
  const advance = (text) => ctx.measureText(text).width;
  // InterMotion Latin ink limits in 1/1000 em, sampled at 300, 400, 500,
  // 600 and 700. Large canvas bounding boxes round to coarse steps on Windows.
  const outlines = {
    S: [
      [63, 568],
      [57, 585],
      [52, 594],
      [46, 604],
      [42, 613],
    ],
    E: [
      [96, 528],
      [88, 536],
      [81, 542],
      [73, 548],
      [66, 554],
    ],
    K: [
      [96, 617],
      [88, 644],
      [81, 660],
      [73, 677],
      [66, 694],
    ],
    R: [
      [96, 598],
      [88, 613],
      [81, 620],
      [73, 628],
      [66, 635],
    ],
    T: [
      [53, 583],
      [48, 598],
      [44, 609],
      [40, 620],
      [37, 631],
    ],
    D: [
      [96, 655],
      [88, 662],
      [81, 667],
      [73, 671],
      [66, 676],
    ],
    I: [
      [96, 166],
      [88, 181],
      [81, 192],
      [73, 204],
      [66, 215],
    ],
    G: [
      [64, 675],
      [60, 684],
      [55, 690],
      [50, 696],
      [46, 702],
    ],
    N: [
      [96, 663],
      [88, 666],
      [81, 676],
      [73, 686],
      [66, 696],
    ],
  };
  function limits(c, weight) {
    const t = (weight - 300) / 100;
    const i = Math.min(3, Math.floor(t));
    const a = outlines[c][i],
      b = outlines[c][i + 1];
    return { left: a[0] + (b[0] - a[0]) * (t - i), right: a[1] + (b[1] - a[1]) * (t - i) };
  }
  const groups = new Map();
  const compact = matchMedia('(max-width:850px)');
  function build(container, duration) {
    const wide = container === footer;
    if (!wide) container.setAttribute('aria-label', 'SEKRET DESIGN');
    const words = wide ? [footer] : [...hero.children];
    let index = 0;
    const animations = [];
    const intervals = compact.matches ? 16 : 32;
    for (const word of words) {
      const text = word.textContent.trim();
      const svg = document.createElementNS(ns, 'svg');
      svg.setAttribute('aria-hidden', 'true');
      svg.setAttribute('preserveAspectRatio', 'none');
      const tracking = wide ? -60 : -58;
      const cap = 728;
      const starts = [...text].map(
        (c, i) => advance(text.slice(0, i + 1)) - advance(c) + i * tracking,
      );
      const left = limits(text[0], 700).left;
      const width = starts.at(-1) + limits(text.at(-1), 700).right - left;
      svg.setAttribute('viewBox', [0, 0, width, cap].join(' '));
      for (const [i, c] of [...text].entries()) {
        const letter = document.createElementNS(ns, 'text');
        const base = limits(c, 700);
        letter.setAttribute('y', cap);
        letter.textContent = c;
        svg.append(letter);
        // Keep both sidebearings fixed, including the S and T on the guides.
        const frames = Array.from({ length: intervals + 1 }, (_, j) => {
          const weight = 500 - 200 * Math.cos((2 * j * Math.PI) / intervals);
          const m = limits(c, weight);
          // Allow the stem of I to thin without stretching it back to Bold.
          const scale =
            c === 'I' ? 1 : Math.min(1.09, (base.right - base.left) / (m.right - m.left));
          const anchor = i === 0 ? 0 : i === text.length - 1 ? 1 : 0.5;
          const x =
            starts[i] -
            left +
            (1 - anchor) * (base.left - m.left * scale) +
            anchor * (base.right - m.right * scale);
          return { fontWeight: weight, transform: 'translateX(' + x + 'px) scaleX(' + scale + ')' };
        });
        letter.style.transform = frames[intervals / 2].transform;
        const phase = Math.floor(index / 2) * (wide ? 0.29 : 0.157) + (index % 2) * 0.036;
        const animation = letter.animate(frames, {
          duration,
          delay: -duration * (1.5 - phase),
          iterations: Infinity,
          fill: 'both',
        });
        animation.pause();
        animations.push(animation);
        index++;
      }
      word.classList.add('mark');
      if (wide) word.replaceChildren(svg);
      else {
        const source = document.createElement('b');
        source.textContent = text;
        word.replaceChildren(source, svg);
      }
    }
    groups.set(container, { animations, visible: false });
  }
  const period = 7200;
  build(hero, period);
  build(footer, 12000);

  // The same timeline carries both the opening and the sustained wave.
  // Change only its speed, keeping the phase of every glyph continuous.
  const title = groups.get(hero);
  let frame = 0;
  function pace() {
    const elapsed = title.animations[0].currentTime || 0;
    const t = Math.max(0, Math.min(1, (elapsed - 2 * period) / 1800));
    const fast = period / (compact.matches ? 1850 : 1700);
    const slow = compact.matches ? 0.92 : 1;
    const rate = fast + (slow - fast) * t * t * (3 - 2 * t);
    for (const animation of title.animations) {
      if (animation.playbackRate !== rate) animation.playbackRate = rate;
    }
    frame = t < 1 ? requestAnimationFrame(pace) : 0;
  }
  function sync() {
    cancelAnimationFrame(frame);
    if (title.visible && !reduceMotion.matches && !document.hidden) pace();
    for (const { animations, visible } of groups.values()) {
      for (const animation of animations) {
        if (reduceMotion.matches) {
          animation.cancel();
        } else if (visible && !document.hidden) {
          if (animation.playState !== 'running') animation.play();
        } else if (animation.playState !== 'idle') animation.pause();
      }
    }
  }
  const visibility = new IntersectionObserver((entries) => {
    for (const entry of entries) groups.get(entry.target).visible = entry.isIntersecting;
    sync();
  });
  groups.forEach((_, node) => visibility.observe(node));
  reduceMotion.addEventListener('change', sync);
  compact.addEventListener('change', sync);
  document.addEventListener('visibilitychange', sync);
  sync();
}
if ('IntersectionObserver' in window && Element.prototype.animate)
  animateMarks().catch(console.warn);
