(() => {
  'use strict';
  const english = document.documentElement.lang === 'en';
  const form = document.getElementById('contactForm');
  if (!form) return;
  const fields = form.querySelector('.brief-fields');
  const button = form.querySelector('[type="submit"]');
  const status = document.getElementById('brief-status');
  const counter = document.getElementById('brief-count');
  const controls = [...fields.querySelectorAll('input, select, textarea')];
  const touched = new Set();
  const services = ['Брендинг', 'Веб-дизайн', 'Графический дизайн', '3D / Motion', 'Другое'];
  const budgets = ['Не определён', 'до 30 000 ₽', '30 000–60 000 ₽', '60 000 ₽+'];
  let sending = false;
  const pages = location.hostname.endsWith('.github.io');
  const submitText = pages
    ? english
      ? 'COPY BRIEF'
      : 'СКОПИРОВАТЬ БРИФ'
    : english
      ? 'Send brief'
      : 'Отправить бриф';
  button.textContent = submitText;
  if (pages) {
    const note = document.createElement('p');
    note.className = 'reply';
    note.textContent = english
      ? 'Copy the brief and send it in Telegram. This site cannot send it automatically.'
      : 'Скопируйте бриф и отправьте его в Telegram. На этой версии сайта нет автоматической отправки.';
    button.before(note);
  }
  function errorFor(control) {
    const value = control.value.trim();
    if (control.maxLength > 0 && control.value.length > control.maxLength)
      return english ? 'Please shorten this entry.' : 'Сократите текст в этом поле.';
    if (control.name === 'name' && value.length < 2)
      return english ? 'Enter at least two characters.' : 'В имени должно быть хотя бы два символа.';
    if (control.name === 'email' && !value && !form.elements.telegram.value.trim())
      return english ? 'Enter an email or Telegram handle.' : 'Укажите email или Telegram.';
    if (
      control.name === 'telegram' &&
      value &&
      !/^(?:@|(?:https?:\/\/)?t\.me\/)?[a-z][a-z0-9_]{3,30}[a-z0-9]$/i.test(value)
    )
      return english ? 'Use @username or t.me/username.' : 'Введите @username или t.me/username.';
    if (control.name === 'email' && value && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value))
      return english ? 'Enter a valid email address.' : 'Проверьте адрес электронной почты.';
    if (control.name === 'service' && !services.includes(value))
      return english ? 'Choose a service.' : 'Выберите направление.';
    if (control.name === 'message' && value.length < 20)
      return english
        ? 'Describe your project in at least 20 characters.'
        : 'Расскажите о проекте чуть подробнее. Нужно хотя бы 20 символов.';
    if (control.name === 'budget' && value && !budgets.includes(value))
      return english ? 'Choose a budget from the list.' : 'Выберите бюджет из списка.';
    return '';
  }
  function showError(control, error) {
    control.setAttribute('aria-invalid', String(Boolean(error)));
    document.getElementById('error-' + control.name).textContent = error;
  }
  function validate(control) {
    const error = errorFor(control);
    showError(control, error);
    return !error;
  }
  function updateCount() {
    counter.textContent = form.elements.message.value.length + ' / 800';
  }
  controls.forEach((control) => {
    control.addEventListener('blur', () => {
      touched.add(control.name);
      validate(control);
    });
    const update = () => {
      if (control.name === 'telegram' && touched.has('email')) validate(form.elements.email);
      if (touched.has(control.name)) validate(control);
      updateCount();
      if (!sending) {
        status.textContent = '';
        button.textContent = submitText;
      }
    };
    control.addEventListener('input', update);
    control.addEventListener('change', update);
  });
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (sending) return;
    const valid = controls
      .map((control) => {
        touched.add(control.name);
        return validate(control);
      })
      .every(Boolean);
    if (!valid) {
      const first = controls.find((control) => control.getAttribute('aria-invalid') === 'true');
      (document.getElementById(first.id + '-button') || first).focus();
      return;
    }
    const payload = Object.fromEntries(
      controls.map((control) => [control.name, control.value.trim()]),
    );
    if (pages) {
      sending = true;
      button.disabled = true;
      const draft = controls
        .filter((c) => payload[c.name])
        .map(
          (c) =>
            (c.labels[0] || document.getElementById(c.id + '-label')).textContent.replace(
              ' *',
              '',
            ) +
            ': ' +
            (c.selectedOptions?.[0]?.textContent || payload[c.name]),
        )
        .join('\n');
      try {
        await navigator.clipboard.writeText(draft);
        status.textContent = english
          ? 'Copied. Paste into Telegram and send. '
          : 'Бриф скопирован. Вставьте его в чат и отправьте. ';
      } catch {
        const copy = document.createElement('textarea');
        copy.readOnly = true;
        copy.value = draft;
        copy.setAttribute('aria-label', english ? 'Copy manually' : 'Скопируйте вручную');
        status.replaceChildren(copy);
        copy.select();
      } finally {
        const chat = document.querySelector('#contact a').cloneNode(true);
        chat.target = '_blank';
        chat.rel = 'noopener';
        status.append(chat);
        button.disabled = false;
        sending = false;
      }
      return;
    }
    sending = true;
    button.disabled = true;
    fields.disabled = true;
    form.setAttribute('aria-busy', 'true');
    button.textContent = english ? 'Sending…' : 'Отправка…';
    status.textContent = '';
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 20000);
    try {
      const response = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });
      const data = await response.json();
      if (!response.ok || data.ok !== true) {
        if (data.errors)
          controls.forEach((control) => {
            if (typeof data.errors[control.name] === 'string')
              showError(control, english ? 'Please check your answer.' : data.errors[control.name]);
          });
        throw new Error('Submission failed');
      }
      form.dispatchEvent(new Event('briefsent', { bubbles: true }));
      form.reset();
      touched.clear();
      controls.forEach((control) => showError(control, ''));
      updateCount();
      button.textContent = english ? 'Brief sent' : 'Бриф отправлен';
      status.textContent = english
        ? 'Thanks! I’ve received your brief.'
        : 'Спасибо! Я получил ваш бриф.';
    } catch (_) {
      button.textContent = submitText;
      status.textContent = english
        ? 'Your brief didn’t go through. Please try again or message me on Telegram.'
        : 'Не удалось отправить бриф. Попробуйте ещё раз или напишите мне в Telegram.';
    } finally {
      clearTimeout(timeout);
      sending = false;
      button.disabled = false;
      fields.disabled = false;
      form.removeAttribute('aria-busy');
    }
  });
  form.noValidate = true;
  button.disabled = false;
  updateCount();
})();
