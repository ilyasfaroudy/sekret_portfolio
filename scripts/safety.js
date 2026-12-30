(() => {
  const ru = document.documentElement.lang === 'ru';
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const viewer = document.createElement('dialog');
  viewer.className = 'viewer';
  viewer.innerHTML =
    '<div><span id="diagram-title"></span><button>−</button><button>+</button><button></button><button>×</button></div><section tabindex="0"><img draggable="false" alt=""></section>';
  document.body.append(viewer);
  viewer.setAttribute('aria-labelledby', 'diagram-title');
  const box = viewer.querySelector('section'),
    image = box.firstChild;
  const [minus, plus, fit, close] = viewer.querySelectorAll('button');
  const labels = ru
    ? ['Уменьшить', 'Увеличить', 'Вписать', 'Закрыть']
    : ['Zoom out', 'Zoom in', 'Fit', 'Close'];
  [minus, plus, fit, close].forEach((el, i) => {
    el.className = 'brief-submit';
    el.setAttribute('aria-label', labels[i]);
  });
  fit.textContent = labels[2];
  let scale, source;
  function zoom(next) {
    if (next === 1) image.style.width = '1px';
    const { clientWidth: w, clientHeight: h } = box;
    const x = (box.scrollLeft + w / 2) / box.scrollWidth,
      y = (box.scrollTop + h / 2) / box.scrollHeight;
    scale = Math.max(1, Math.min(next, 16));
    image.style.width =
      Math.min(
        w - 1,
        ((h - 1) * Number(source.getAttribute('width'))) / Number(source.getAttribute('height')),
      ) *
        scale +
      'px';
    box.scrollTo(box.scrollWidth * x - w / 2, box.scrollHeight * y - h / 2);
    if (
      (scale === 1 && document.activeElement === minus) ||
      (scale === 16 && document.activeElement === plus)
    )
      fit.focus();
    minus.disabled = scale === 1;
    plus.disabled = scale === 16;
  }
  minus.onclick = () => zoom(scale / 1.5);
  plus.onclick = () => zoom(scale * 1.5);
  fit.onclick = () => zoom(1);
  close.onclick = () => viewer.close();
  viewer.onkeydown = (e) => {
    if (e.key === '+' || e.key === '=') plus.click();
    if (e.key === '-') minus.click();
    if (e.key === '0') fit.click();
  };
  window.addEventListener('resize', () => {
    if (viewer.open) zoom(scale);
  });
  box.onpointerdown = (e) => {
    if (e.pointerType === 'mouse') box.setPointerCapture(e.pointerId);
  };
  box.onpointermove = (e) => {
    if (box.hasPointerCapture(e.pointerId) && e.pointerType === 'mouse')
      box.scrollBy(-e.movementX, -e.movementY);
  };
  function open(el) {
    source = el.firstElementChild;
    viewer.querySelector('span').textContent = image.alt = source.alt;
    image.src = el.href;
    image.style.aspectRatio = source.getAttribute('width') + '/' + source.getAttribute('height');
    minus.disabled = true;
    plus.disabled = false;
    viewer.showModal();
    zoom(1);
    if (!reduced.matches && el.closest('.rail')) {
      const a = source.getBoundingClientRect(),
        b = image.getBoundingClientRect();
      const dx = a.x + a.width / 2 - b.x - b.width / 2,
        dy = a.y + a.height / 2 - b.y - b.height / 2;
      image.animate(
        [
          {
            transform:
              'translate(' +
              dx +
              'px,' +
              dy +
              'px) skewY(19deg) scale(' +
              source.width / b.width +
              ',' +
              source.height / b.height +
              ')',
          },
          { transform: 'none' },
        ],
        { duration: 420, easing: 'cubic-bezier(.2,.8,.2,1)' },
      );
    }
  }
  document.querySelectorAll('.plate').forEach(
    (el) =>
      (el.onclick = (e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey) return;
        e.preventDefault();
        open(el);
      }),
  );
  const rail = document.querySelector('.rail');
  if (!rail) return;
  const sheets = [...rail.children],
    count = sheets.length;
  const [prev, next, read] = document.querySelectorAll('.controls button');
  const legend = document.querySelector('.legend');
  const narrow = matchMedia('(max-width:660px)');
  let current = 5;
  const cycle = (n) => ((n % count) + count) % count;
  function layout(offset = 0) {
    const small = narrow.matches;
    // One unit is the width of the selected sheet. Recycle the far end of the row.
    sheets.forEach((sheet, i) => {
      const d = cycle(i - current + count / 2) - count / 2;
      const moving = d + offset;
      const dist = Math.abs(moving),
        side = Math.sign(moving);
      const lift = Math.max(0, 1 - dist);
      const x =
        side *
        ((small ? 0.68 : 0.77) * Math.min(1, dist) +
          (small ? 0.048 : 0.112) * Math.max(0, dist - 1));
      const y =
        -side *
          ((small ? 0.22 : 0.175) * Math.min(1, dist) +
            (small ? 0.04 : 0.048) * Math.max(0, dist - 1)) +
        0.045 * lift;
      const base = small ? 0.5 : 0.57;
      const wrapped = Math.abs(Number(sheet.dataset.pos) - d) > count / 2;
      if (wrapped) sheet.classList.add('wrap');
      sheet.dataset.pos = d;
      sheet.style.setProperty('--x', 100 * x + '%');
      sheet.style.setProperty('--y', (100 * y) / 0.5625 + '%');
      sheet.style.setProperty('--size', base + (1 - base) * lift);
      sheet.style.setProperty('--tone', Math.max(0.63, 1 - dist * 0.06));
      sheet.style.zIndex = String(20 - Math.round(2 * moving) + (dist < 0.5 ? 30 : 0));
      sheet.setAttribute('aria-current', String(i === current));
      if (wrapped)
        requestAnimationFrame(() => requestAnimationFrame(() => sheet.classList.remove('wrap')));
    });
  }
  function select(n) {
    current = cycle(n);
    const s = sheets[current];
    legend.querySelector('small').textContent = s.dataset.kind;
    legend.querySelector('h3').textContent = s.firstElementChild.alt;
    legend.querySelector('p').textContent = s.dataset.copy;
    layout();
  }
  select(current);
  narrow.addEventListener('change', () => layout());
  prev.onclick = () => select(current - 1);
  next.onclick = () => select(current + 1);
  read.onclick = () => open(sheets[current]);
  rail.onkeydown = (e) => {
    if (e.key === 'ArrowRight') select(current + 1);
    else if (e.key === 'ArrowLeft') select(current - 1);
    else if (e.key === 'Home') select(0);
    else if (e.key === 'End') select(count - 1);
    else if (e.key === 'Enter' || e.key === ' ') read.click();
    else return;
    e.preventDefault();
  };
  let start,
    dragged = false;
  rail.ondragstart = (e) => e.preventDefault();
  rail.onpointerdown = (e) => {
    if (e.button !== 0 || !e.isPrimary) return;
    dragged = false;
    start = { x: e.clientX, y: e.clientY, id: e.pointerId };
  };
  function delta(e) {
    return e.clientX - start.x - 0.46 * (e.clientY - start.y);
  }
  rail.onpointermove = (e) => {
    if (!start || start.id !== e.pointerId) return;
    const dx = delta(e);
    if (!dragged && Math.abs(dx) < 8) return;
    dragged = true;
    rail.setPointerCapture(e.pointerId);
    rail.classList.add('dragging');
    layout(Math.max(-1, Math.min(1, dx / (rail.clientWidth * 0.22))));
  };
  rail.onpointerup = rail.onpointercancel = (e) => {
    if (!start || start.id !== e.pointerId) return;
    const dx = delta(e);
    rail.classList.remove('dragging');
    if (dragged)
      select(current + (e.type === 'pointerup' && Math.abs(dx) > 24 ? -Math.sign(dx) : 0));
    start = null;
  };
  sheets.forEach(
    (sheet, i) =>
      (sheet.onclick = (e) => {
        e.preventDefault();
        if (dragged && e.detail) return;
        rail.focus({ preventScroll: true });
        select(i);
        open(sheet);
      }),
  );
})();
