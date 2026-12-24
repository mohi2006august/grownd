// Menu
const menuButton = document.querySelector('.menu-button');
const nav = document.getElementById('site-nav');
menuButton.hidden = false;
document.documentElement.classList.add('js');
function setMenu(open) {
  menuButton.setAttribute('aria-expanded', open);
  nav.classList.toggle('open', open);
}
menuButton.addEventListener('click', () => setMenu(menuButton.getAttribute('aria-expanded') !== 'true'));
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && nav.classList.contains('open')) { setMenu(false); menuButton.focus(); }
});

// Growth chart: pick an age, see the matching band
const ages = document.querySelector('[data-ages]');
if (ages) {
  const input = ages.querySelector('input');
  const bars = [...ages.querySelectorAll('.bars span')];
  const bands = [...ages.querySelectorAll('article')];
  const update = () => {
    const age = Number(input.value);
    bars.forEach((bar, i) => {
      bar.classList.toggle('past', i + 4 < age);
      bar.classList.toggle('now', i + 4 === age);
    });
    bands.forEach((band) => { band.hidden = age < Number(band.dataset.min) || age > Number(band.dataset.max); });
    input.setAttribute('aria-valuetext', `${age} years old`);
  };
  ages.querySelector('.chart').hidden = false;
  input.addEventListener('input', update);
  update();
}

// Enquiry form. The server checks everything again; this just saves a round trip.
// Rules and messages come from data- attributes, written by the server from EnquiryForm.cs.
document.querySelectorAll('[data-enquiry]').forEach((form) => {
  const summary = form.querySelector('.error-summary');

  const conditional = form.querySelectorAll('[data-show-for]');
  const showRelevant = () => {
    const chosen = form.elements.Experience.value;
    conditional.forEach((el) => {
      const show = el.dataset.showFor.split(' ').includes(chosen);
      el.hidden = !show;
      el.querySelectorAll('input').forEach((i) => { i.disabled = !show; });
    });
  };
  form.addEventListener('change', (e) => { if (e.target.name === 'Experience') showRelevant(); });
  showRelevant();

  const problemWith = (field) => {
    if (field.dataset.field === 'Experience') {
      return form.elements.Experience.value ? '' : field.querySelector('input').dataset.required;
    }
    const input = field.querySelector('input, textarea');
    if (input.disabled) return '';
    const value = input.value.trim(), rule = input.dataset;
    if (!value) return rule.required ?? '';
    if (rule.max && value.length > Number(rule.max)) return rule.maxMessage;
    if (rule.pattern && !new RegExp(rule.pattern).test(value)) return rule.patternMessage;
    return '';
  };
  const show = (field, message) => {
    field.classList.toggle('has-error', Boolean(message));
    field.querySelector('.error').textContent = message;
    const input = field.querySelector('input:not([type=radio]), textarea');
    if (message) input?.setAttribute('aria-invalid', 'true'); else input?.removeAttribute('aria-invalid');
  };

  const fields = [...form.querySelectorAll('[data-field]')];
  form.addEventListener('submit', (e) => {
    const problems = fields.map((f) => [f, problemWith(f)]);
    problems.forEach(([f, message]) => show(f, message));
    const failed = problems.filter(([, message]) => message);
    if (failed.length) {
      e.preventDefault();
      summary.querySelector('ul').replaceChildren(...failed.map(([f, message]) => {
        const li = document.createElement('li'), a = document.createElement('a');
        a.href = `#${f.dataset.field}`; a.textContent = message; li.append(a); return li;
      }));
      summary.hidden = false;
      summary.focus();
      return;
    }
    const button = form.querySelector('[type=submit]');
    button.disabled = true; button.textContent = 'Sending…';
  });
  // Clear a message as soon as the answer is fixed.
  form.addEventListener('input', (e) => {
    const field = e.target.closest('.has-error');
    if (field && !problemWith(field)) show(field, '');
  });
  // Summary links move focus into the field, not just the scroll position.
  summary.addEventListener('click', (e) => {
    const target = e.target.closest('a') && form.querySelector(e.target.closest('a').hash);
    if (target) { e.preventDefault(); target.focus(); target.closest('.field').scrollIntoView({ block: 'center' }); }
  });
  // Restore the button if the visitor comes back with the browser's Back button.
  addEventListener('pageshow', () => { const b = form.querySelector('[type=submit]'); b.disabled = false; b.textContent = 'Send enquiry'; });
  if (!summary.hidden) summary.focus();
});

// Panels lean gently towards the pointer. Decorative, so mouse only and off with reduced motion.
if (matchMedia('(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)').matches) {
  document.querySelectorAll('[data-tilt]').forEach((panel) => {
    const art = panel.querySelector('img');
    panel.addEventListener('pointermove', (e) => {
      const box = panel.getBoundingClientRect();
      const x = (e.clientX - box.left) / box.width - 0.5, y = (e.clientY - box.top) / box.height - 0.5;
      panel.style.transform = `perspective(1400px) rotateX(${y * -3.5}deg) rotateY(${x * 3.5}deg)`;
      art.style.transform = `translate(${x * 26}px, ${y * 20}px) scale(1.04)`;
    });
    panel.addEventListener('pointerleave', () => { panel.style.transform = art.style.transform = ''; });
  });
}
