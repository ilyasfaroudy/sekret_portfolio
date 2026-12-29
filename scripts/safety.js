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
  [minus, plus, fit, close].forEach((el, i) => el.setAttribute('aria-label', labels[i]));
  fit.textContent = labels[2];
  let scale, source;
  function zoom(next) {
    const { clientWidth: w, clientHeight: h } = box;
    const x = (box.scrollLeft + w / 2) / box.scrollWidth,
      y = (box.scrollTop + h / 2) / box.scrollHeight;
    scale = Math.max(1, Math.min(next, 16));
    image.style.width = Math.min(w, (h * source.width) / source.height) * scale + 'px';
    box.scrollTo(box.scrollWidth * x - w / 2, box.scrollHeight * y - h / 2);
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
    viewer.showModal();
    zoom(1);
    if (!reduced.matches && el.classList.contains('plane')) {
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
              'px) matrix(.96,-.3,.65,.52,0,0) scale(' +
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
  const atlas = document.querySelector('.atlas');
  if (!atlas) return;
  const tabs = [...atlas.querySelectorAll('.switch button')],
    groups = [...atlas.querySelectorAll('.journey')];
  let active = 0,
    left = 0,
    right = 0,
    waist = 0,
    frame;
  function paint() {
    const w = tabs[0].getBoundingClientRect().width,
      r = 26;
    const a = left * w + r,
      b = (right + 1) * w - r,
      m = (a + b) / 2,
      k = waist * 17,
      c = Math.min(40, (b - a) / 4);
    atlas
      .querySelector('path')
      .setAttribute(
        'd',
        [
          'M',
          a,
          0,
          'C',
          m,
          0,
          m - c,
          k,
          m,
          k,
          'S',
          m,
          0,
          b,
          0,
          'a26 26 0 0 1 0 52',
          'C',
          m,
          52,
          m + c,
          52 - k,
          m,
          52 - k,
          'S',
          m,
          52,
          a,
          52,
          'a26 26 0 0 1 0 -52',
        ].join(' '),
      );
  }
  new ResizeObserver(paint).observe(tabs[0]);
  function select(index) {
    cancelAnimationFrame(frame);
    const start = performance.now(),
      l = left,
      r = right,
      k = waist;
    active = index;
    groups.forEach((g, i) => {
      g.hidden = i !== index;
      tabs[i].setAttribute('aria-pressed', String(i === index));
    });
    function tick(now) {
      const t = reduced.matches ? 1 : Math.min(1, Math.max(0, (now - start) / 445));
      const u = t * t * (3 - 2 * t),
        lead = 1 - (1 - u) ** 2,
        trail = u * u;
      left = l + (index - l) * (index < l ? lead : trail);
      right = r + (index - r) * (index > r ? lead : trail);
      waist = k * (1 - u) + Math.sin(Math.PI * u) * Math.min(1, Math.abs(index - (l + r) / 2));
      paint();
      if (t < 1) frame = requestAnimationFrame(tick);
    }
    tick(start);
  }
  function arrows(buttons) {
    buttons.forEach(
      (el, i) =>
        (el.onkeydown = (e) => {
          if (!['ArrowLeft', 'ArrowRight', 'ArrowDown', 'ArrowUp'].includes(e.key)) return;
          e.preventDefault();
          const next =
            buttons[(i + (/Right|Down/.test(e.key) ? 1 : buttons.length - 1)) % buttons.length];
          next.focus();
          next.click();
        }),
    );
  }
  tabs.forEach((tab, i) => (tab.onclick = () => select(i)));
  arrows(tabs);
  groups.forEach((g) => {
    const planes = [...g.querySelectorAll('.plane')],
      rows = [...g.querySelectorAll('button[aria-pressed]')];
    let selected = 0;
    function choose(i) {
      selected = i;
      planes.forEach((el, j) => {
        el.classList.toggle('current', i === j);
        rows[j].setAttribute('aria-pressed', String(i === j));
      });
    }
    rows.forEach((el, i) => (el.onclick = () => choose(i)));
    arrows(rows);
    planes.forEach((el, i) => el.addEventListener('click', () => choose(i), true));
    g.querySelector('.action').onclick = () => open(planes[selected]);
    choose(0);
  });
  let origin;
  atlas.ontouchstart = (e) => {
    origin = e.touches.length === 1 ? e.touches[0] : null;
  };
  atlas.ontouchend = (e) => {
    if (!origin) return;
    const end = e.changedTouches[0],
      dx = end.clientX - origin.clientX;
    if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(end.clientY - origin.clientY) * 1.5)
      select((active + (dx < 0 ? 1 : 2)) % 3);
  };
})();
