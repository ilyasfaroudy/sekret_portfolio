const en = document.documentElement.lang === 'en';
const locale = document.querySelector('#locale');
function localize() {
  locale.hash = location.hash;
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
      const lengths = [3, 2, 4, 3];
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
const banner = document.querySelector('.work-title .slice');
const left = 'inset(0 100% 0 0)',
  up = 'inset(100% 0 0 0)',
  right = 'inset(0 0 0 100%)';
if (banner)
  composePrint(
    banner,
    [
      ['adl4.webp', 'cover', 'center 48%'],
      ['adl5.webp', '128% auto', '65% 43%'],
      ['adl2.webp', '147% auto', '46% 46%'],
    ],
    [
      [0, 0, 2, 2, 1, 210, up],
      [0, 2, 2, 3, 0, 110, left],
      [2, 0, 2, 2, 0, 80, left],
      [2, 2, 2, 2, 0, 0, up],
      [2, 4, 2, 1, 2, 235, right],
      [4, 0, 2, 4, 0, 40, right],
      [4, 4, 2, 1, 0, 170, left],
      [6, 0, 2, 2, 2, 320, up],
      [6, 2, 2, 2, 0, 170, left],
      [6, 4, 2, 1, 1, 260, right],
    ],
  );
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
  if (a?.hostname === 't.me') report('telegram_click');
  if (a?.hash === '#contact' || a?.hash === '#brief-name') report('brief_open');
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
  // The transparent canvas sits in front of the wordmark. Keep hit testing on the screens.
  const station = document.querySelector('.station');
  if (station) {
    const words = station.querySelectorAll('h1 > span');
    station.addEventListener('pointermove', (event) => {
      if (event.pointerType !== 'mouse') return;
      for (const word of words) {
        const r = word.getBoundingClientRect();
        word.classList.toggle(
          'moving',
          event.clientX >= r.left &&
            event.clientX <= r.right &&
            event.clientY >= r.top &&
            event.clientY <= r.bottom,
        );
      }
    });
    station.addEventListener('pointerleave', () =>
      words.forEach((word) => word.classList.remove('moving')),
    );
  }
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
  for (const title of document.querySelectorAll(
    'nav a,.station h1 > span,.work-title h2,.gallery h3,.lead h1,.cover h1,#about h2,#contact h2',
  )) {
    if (title.children.length && !title.matches('#contact h2')) continue;
    const text = title.textContent.trim();
    title.classList.add('kinetic');
    title.replaceChildren(
      ...text.split(/(\s+)/).map((word) => {
        if (!word.trim()) return word;
        const box = document.createElement('i'),
          line = document.createElement('b');
        box.className = 'type-word';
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
