// All database text goes in through text nodes, never innerHTML.
export function h(tag, props = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v === false || v == null) continue;
    if (k.startsWith('on')) el[k] = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...kids.flat().filter(k => k != null && k !== false));
  return el;
}
export const $ = s => document.querySelector(s);
export const param = k => new URLSearchParams(location.search).get(k);
export async function q(request) { const { data, error } = await request; if (error) throw error; return data; }
export const HOME_CONTENT_DEFAULTS = {
  outcomes: {
    kicker: 'FROM LEARNING TO APPLICATION',
    title: 'Learn the skills to work with real-world data.',
    description: 'Build confidence across spatial analysis, software tools and project delivery.',
    areasLabel: 'Learning areas',
    coursesLabel: 'Courses in catalogue',
    levelsLabel: 'Course levels',
    cards: [
      { title: 'Analyse real spatial data', text: 'Use geographic datasets to answer questions, map patterns and communicate findings.' },
      { title: 'Build technical workflows', text: 'Work with programming, GIS tools and automation to create repeatable processes.' },
      { title: 'Develop spatial products', text: 'Turn analysis into maps, applications, dashboards and decision-ready outputs.' }
    ]
  },
  cohorts: {
    kicker: 'CURRENT AVAILABILITY',
    title: 'Find an open learning cohort.',
    emptyBadge: 'Stay informed',
    emptyTitle: 'New cohorts are being planned.',
    emptyText: 'Browse the catalogue or contact the academy for updates on upcoming start dates.',
    buttonText: 'View courses'
  },
  faq: {
    kicker: 'GOOD TO KNOW',
    title: 'Before you get started.',
    buttonText: 'View all frequently asked questions',
    items: [
      { question: 'How do I register for a course?', answer: 'Choose an available course, select an open cohort and complete the registration form. Keep the registration code shown after submission.' },
      { question: 'How do I submit payment proof?', answer: 'After registration, continue to payment. Upload your JPG, PNG or PDF receipt through Check status; approval is required to confirm your place.' },
      { question: 'What happens after my payment is approved?', answer: 'Approved students receive the private course WhatsApp link and can continue to their cohort.' }
    ]
  },
  upcoming: {
    kicker: 'COMING SOON',
    title: 'Keep an eye on what is next.',
    description: 'Join the waitlist to hear when registration opens for a course.',
    buttonText: 'Explore all courses'
  },
  testimonials: {
    kicker: 'LEARNER STORIES',
    title: 'Experiences from our learners.',
    description: 'Hear from learners about their experience with GeoNexis Academy.',
    items: [
      { quote: '', name: '', detail: '', media: '' },
      { quote: '', name: '', detail: '', media: '' },
      { quote: '', name: '', detail: '', media: '' }
    ]
  }
};
export function homeContent(value) {
  const content = value && typeof value === 'object' && !Array.isArray(value) ? value : {};
  const mergeGroup = (key, arrayKey) => {
    const source = content[key] && typeof content[key] === 'object' && !Array.isArray(content[key]) ? content[key] : {};
    const defaults = HOME_CONTENT_DEFAULTS[key];
    return {
      ...defaults,
      ...source,
      [arrayKey]: defaults[arrayKey].map((item, index) => ({
        ...item,
        ...(Array.isArray(source[arrayKey]) && source[arrayKey][index] && typeof source[arrayKey][index] === 'object'
          ? source[arrayKey][index] : {})
      }))
    };
  };
  return {
    outcomes: mergeGroup('outcomes', 'cards'),
    cohorts: {
      ...HOME_CONTENT_DEFAULTS.cohorts,
      ...(content.cohorts && typeof content.cohorts === 'object' && !Array.isArray(content.cohorts) ? content.cohorts : {})
    },
    faq: mergeGroup('faq', 'items'),
    upcoming: {
      ...HOME_CONTENT_DEFAULTS.upcoming,
      ...(content.upcoming && typeof content.upcoming === 'object' && !Array.isArray(content.upcoming) ? content.upcoming : {})
    },
    testimonials: mergeGroup('testimonials', 'items')
  };
}
export function createPageLoader() {
  if (document.querySelector('.page-loader')) return;
  const loader = h('div', { class: 'page-loader', role: 'status', 'aria-live': 'polite', 'aria-label': 'Loading page' },
    h('div', { class: 'page-loader-brand' },
      h('div', { class: 'page-loader-mark' },
        h('img', { src: '/assets/logo.png', alt: '' }),
        h('span', { class: 'page-loader-ring', 'aria-hidden': 'true' })),
      h('span', { class: 'page-loader-name' }, 'GeoNexis Academy'),
      h('span', { class: 'page-loader-tagline' }, 'Code the Earth. Shape the Future.')
    ),
    h('div', { class: 'page-loader-progress', 'aria-hidden': 'true' }, h('span')));
  document.body.append(loader);
  document.documentElement.classList.add('loading-page');
}
export function dismissPageLoader(delay = 500) {
  const loader = document.querySelector('.page-loader');
  if (!loader) return;
  window.setTimeout(() => {
    loader.classList.add('is-hidden');
    document.documentElement.classList.remove('loading-page');
    loader.addEventListener('transitionend', () => loader.remove(), { once: true });
    window.setTimeout(() => loader.remove(), 650);
  }, delay);
}
export const money = n => '₦' + Number(n || 0).toLocaleString('en-NG');
export const date = d => d ? new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : 'To be announced';
export const safeUrl = u => typeof u === 'string' && u.startsWith('https://') ? u : null;
export const waLink = (num, text) => `https://wa.me/${String(num || '').replace(/\D/g, '').replace(/^0/, '234')}?text=${encodeURIComponent(text)}`;
export const note = (text, kind = '') => h('p', { class: 'note ' + kind, role: 'status' }, text);
export const message = e => e?.message || 'Something went wrong. Please try again.';

// Loading, empty and error states around any async view
export async function view(el, load) {
  el.replaceChildren(h('div', { class: 'skeleton', 'aria-label': 'Loading' }));
  try { el.replaceChildren(...[await load()].flat()); }
  catch (e) { el.replaceChildren(h('div', { class: 'card center' }, note(message(e), 'bad'), h('button', { class: 'btn', onclick: () => view(el, load) }, 'Try again'))); }
}
export function field(label, name, props = {}) {
  const { options, value, ...rest } = props;
  let input;
  if (options) input = h('select', { name, ...rest }, options.map(o => { const [v, t] = Array.isArray(o) ? o : [o, o]; return h('option', { value: v, selected: String(v) === String(value) }, t); }));
  else if (rest.type === 'textarea') input = h('textarea', { name, rows: 4, ...rest, type: null }, value ?? '');
  else input = h('input', { name, ...rest, value: value ?? null });
  return h('label', {}, label, input);
}
// Form submit with busy state and an inline error
export function form(fields, button, onSubmit) {
  const status = note('');
  const submit = h('button', { class: 'btn full', type: 'submit' }, button);
  const el = h('form', { class: 'card' }, fields, submit, status);
  el.onsubmit = async e => {
    e.preventDefault(); submit.disabled = true; status.textContent = ''; status.className = 'note';
    try { const done = await onSubmit(Object.fromEntries(new FormData(el)), el); if (done) { status.textContent = done; status.className = 'note good'; } }
    catch (err) { status.textContent = message(err); status.className = 'note bad'; }
    submit.disabled = false;
  };
  return el;
}
export function table(head, rows) {
  if (!rows.length) return h('div', { class: 'card center' }, 'Nothing here yet.');
  return h('table', {}, h('thead', {}, h('tr', {}, head.map(t => h('th', {}, t)))),
    h('tbody', {}, rows.map(r => h('tr', {}, r.map((c, i) => h('td', { 'data-label': head[i] }, c))))));
}
export function csv(name, head, rows) {
  const cell = v => { let s = String(v ?? ''); if (/^[=+\-@]/.test(s)) s = "'" + s; return `"${s.replace(/"/g, '""')}"`; };
  const url = URL.createObjectURL(new Blob([[head, ...rows].map(r => r.map(cell).join(',')).join('\n')], { type: 'text/csv' }));
  h('a', { href: url, download: name }).click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
