import { db, configured } from './supabase.js';
import { h, $, param, q, money, date, safeUrl, waLink, note, view, field, form, table, csv, homeContent, createPageLoader, dismissPageLoader } from './ui.js';

const NAV = [['Dashboard', 'index'], ['Approvals', 'approvals'], ['Courses', 'courses'], ['Cohorts', 'cohorts'], ['Enrolment', 'enrolment'], ['Students', 'students'], ['Payments', 'payments'], ['Waitlist & messages', 'waitlist'], ['Blog', 'blog'], ['Settings', 'settings']];
const LABEL = { pending: 'Pending', submitted: 'Receipt submitted', approved: 'Approved', rejected: 'Rejected' };
const regs = () => q(db.from('registrations').select('*, cohorts(name, fee, seat_limit, courses(title))').order('created_at', { ascending: false }));
const badge = s => h('span', { class: 'badge ' + s }, LABEL[s]);
const courseOf = r => r.cohorts?.courses?.title || '';
const act = (text, onclick) => h('button', { class: 'linkbtn', onclick }, text);
const exportRows = (name, list) => csv(name, ['Name', 'Email', 'WhatsApp', 'Course', 'Cohort', 'Status', 'Reference', 'Code', 'Date'],
  list.map(r => [r.full_name, r.email, r.whatsapp, courseOf(r), r.cohorts?.name, r.status, r.paystack_ref, r.reg_code, r.created_at]));
const stats = list => h('div', { class: 'grid four' }, list.map(([t, v]) => h('div', { class: 'card' }, h('span', {}, t), h('div', { class: 'price' }, v))));
const seats = (list, id) => list.filter(r => r.cohort_id === id && r.status === 'approved').length;
// Student list with search and status filter, shared by the Students and Payments pages
function filtered(list, head, row, name) {
  const search = field('Search', 's', { type: 'search' }), status = field('Status', 't', { options: [['', 'All'], ...Object.entries(LABEL)] }), out = h('div');
  let shown = list;
  const draw = () => { const s = search.lastChild.value.toLowerCase(), t = status.lastChild.value;
    shown = list.filter(r => (!t || r.status === t) && `${r.full_name} ${r.email} ${r.reg_code} ${r.paystack_ref || ''}`.toLowerCase().includes(s)); out.replaceChildren(table(head, shown.map(row))); };
  search.lastChild.oninput = status.lastChild.oninput = draw; draw();
  return [h('div', { class: 'filters' }, search, status, h('button', { class: 'btn line', onclick: () => exportRows(name, shown) }, 'Export CSV')), out];
}

const pages = {
  async dashboard() {
    const list = await regs(), paid = list.filter(r => r.status === 'approved');
    return [stats([['Registrations', list.length], ['Approved', paid.length], ['To review', list.filter(r => r.status === 'submitted').length], ['Revenue', money(paid.reduce((a, r) => a + Number(r.cohorts?.fee || 0), 0))]]),
      h('div', { class: 'row between' }, h('h2', {}, 'Recent registrations'), h('button', { class: 'btn line', onclick: () => exportRows('registrations.csv', list) }, 'Export CSV')),
      table(['Student', 'Course', 'Status', 'Date'], list.slice(0, 10).map(r => [r.full_name, courseOf(r), badge(r.status), date(r.created_at)]))];
  },
  async approvals(reload) {
    const list = await regs(), panel = h('div');
    const open = async r => {
      panel.replaceChildren(h('div', { class: 'skeleton' }));
      let preview = note('No receipt uploaded. Confirm in Paystack before approving.');
      if (r.receipt_path) {
        const { data, error } = await db.storage.from('receipts').createSignedUrl(r.receipt_path, 300);
        if (error) preview = note('Could not load the receipt: ' + error.message, 'bad');
        else preview = h('div', {}, !r.receipt_path.endsWith('.pdf') && h('img', { class: 'receipt', src: data.signedUrl, alt: 'Payment receipt' }), h('p', {}, h('a', { href: data.signedUrl, target: '_blank', rel: 'noopener' }, 'Open receipt')));
      }
      const reason = field('Rejection reason (if rejecting)', 'reason');
      const f = form([field('Paystack reference', 'ref', { required: true }), h('label', { class: 'check' }, h('input', { type: 'checkbox', required: true }), h('span', {}, 'I confirmed this payment and amount in Paystack')), reason], 'Approve', async v => {
        await q(db.rpc('approve', { p_id: r.id, p_ref: v.ref })); await reload(); });
      const rejectBtn = h('button', { class: 'btn line full', type: 'button', onclick: async () => {
        const why = reason.lastChild.value.trim(); if (!why) return reason.lastChild.focus();
        rejectBtn.disabled = true;
        try { await q(db.rpc('reject', { p_id: r.id, p_reason: why })); await reload(); } catch (e) { rejectBtn.disabled = false; f.append(note(e.message, 'bad')); }
      } }, 'Reject');
      f.append(rejectBtn);
      panel.replaceChildren(h('h2', {}, `Review: ${r.full_name}`), h('p', {}, `${r.email} · ${courseOf(r)} · Fee due ${money(r.cohorts?.fee)} · ${r.reg_code}`), h('div', { class: 'split even' }, preview, f));
      panel.scrollIntoView({ behavior: 'auto' });
    };
    const queue = list.filter(r => r.status === 'submitted' || r.status === 'pending').sort((a, b) => (a.status === 'submitted' ? 0 : 1) - (b.status === 'submitted' ? 0 : 1));
    return [table(['Student', 'Course', 'Code', 'Status', 'Action'], queue.map(r => [r.full_name, courseOf(r), r.reg_code, badge(r.status), act('Review', () => open(r))])), panel];
  },
  async courses(reload) {
    const [cats, list] = await Promise.all([q(db.from('categories').select('*').order('sort')), q(db.from('courses').select('*').order('title'))]);
    const panel = h('div');
    const edit = c => {
      const f = form([h('h2', {}, c.id ? 'Edit course' : 'Add course'), h('p', {}, 'Fees, dates and payment and WhatsApp links are set in Cohorts.'),
        field('Course title', 'title', { required: true, value: c.title }), field('Category', 'category_id', { options: cats.map(x => [x.id, x.name]), value: c.category_id }),
        field('Status', 'status', { options: [['coming_soon', 'Coming soon'], ['open', 'Open'], ['ongoing', 'Ongoing'], ['closed', 'Closed'], ['completed', 'Completed']], value: c.status }),
        field('Level', 'level', { options: ['Beginner', 'Intermediate', 'Advanced'], value: c.level }), field('Short summary', 'summary', { value: c.summary }),
        field('Overview', 'description', { type: 'textarea', value: c.description }), field('Curriculum (one module per line, “Title: details”)', 'curriculum', { type: 'textarea', value: (c.curriculum || []).map(m => m.details ? `${m.title}: ${m.details}` : m.title).join('\n') }),
        field('Requirements', 'requirements', { type: 'textarea', value: c.requirements }), field('Image path or URL', 'image_url', { value: c.image_url }),
        h('label', { class: 'check' }, h('input', { type: 'checkbox', name: 'featured', checked: c.featured }), h('span', {}, 'Feature on home page'))], 'Save changes', async v => {
        const row = { ...v, category_id: Number(v.category_id), featured: v.featured === 'on', curriculum: v.curriculum.split('\n').filter(x => x.trim()).map(x => { const [title, ...rest] = x.split(':'); return { title: title.trim(), details: rest.join(':').trim() }; }) };
        if (!c.id) row.slug = v.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
        await q(c.id ? db.from('courses').update(row).eq('id', c.id) : db.from('courses').insert(row)); await reload();
      });
      panel.replaceChildren(f); f.scrollIntoView({ behavior: 'auto' });
    };
    return [h('button', { class: 'btn', onclick: () => edit({}) }, 'Add course'), table(['Course', 'Level', 'Status', 'Action'], list.map(c => [c.title, c.level, c.status.replace('_', ' '), act('Edit', () => edit(c))])), panel];
  },
  async cohorts(reload) {
    const [courses, list, priv] = await Promise.all([q(db.from('courses').select('id, title').order('title')), q(db.from('cohorts').select('*, courses(title)').order('start_date')), q(db.from('cohort_private').select('*'))]);
    const panel = h('div');
    const edit = c => {
      const link = priv.find(p => p.cohort_id === c.id)?.whatsapp_link;
      const f = form([h('h2', {}, c.id ? 'Edit cohort' : 'New cohort'), field('Course', 'course_id', { options: courses.map(x => [x.id, x.title]), value: c.course_id }), field('Cohort name', 'name', { required: true, value: c.name }),
        field('Start date', 'start_date', { type: 'date', value: c.start_date }), field('Duration', 'duration', { value: c.duration }), field('Fee (₦)', 'fee', { type: 'number', min: 0, step: '0.01', required: true, value: c.fee }),
        field('Seat limit', 'seat_limit', { type: 'number', min: 1, required: true, value: c.seat_limit || 30 }), field('Paystack payment link', 'paystack_link', { type: 'url', pattern: 'https://.*', value: c.paystack_link }),
        field('WhatsApp group link (private)', 'whatsapp_link', { type: 'url', pattern: 'https://.*', value: link }),
        h('label', { class: 'check' }, h('input', { type: 'checkbox', name: 'active', checked: c.id ? c.active : true }), h('span', {}, 'Active'))], 'Save cohort', async v => {
        const { whatsapp_link, ...rest } = v;
        const row = { ...rest, fee: Number(v.fee), seat_limit: Number(v.seat_limit), start_date: v.start_date || null, paystack_link: v.paystack_link || null, active: v.active === 'on' };
        const saved = await q(c.id ? db.from('cohorts').update(row).eq('id', c.id).select().single() : db.from('cohorts').insert(row).select().single());
        c.id = saved.id; // a retry updates instead of creating a second cohort
        await q(db.from('cohort_private').upsert({ cohort_id: saved.id, whatsapp_link: whatsapp_link || null })); await reload();
      });
      panel.replaceChildren(f, h('p', {}, 'To accept registrations, also set the course status to Open.')); f.scrollIntoView({ behavior: 'auto' });
    };
    return [h('button', { class: 'btn', onclick: () => edit({}) }, 'New cohort'), table(['Cohort', 'Course', 'Starts', 'Fee', 'Action'], list.map(c => [c.name, c.courses?.title, date(c.start_date), money(c.fee), act('Edit', () => edit({ ...c }))])), panel];
  },
  async enrolment() {
    const [list, cohorts] = await Promise.all([regs(), q(db.from('cohorts').select('*, courses(title)'))]);
    const total = cohorts.reduce((a, c) => a + seats(list, c.id), 0);
    return [h('p', {}, 'A seat counts once you approve the payment.'), stats([['Approved students', total], ['Cohorts', cohorts.length], ['Seats left', cohorts.filter(c => c.active).reduce((a, c) => a + Math.max(0, c.seat_limit - seats(list, c.id)), 0)]]),
      ...cohorts.map(c => { const n = seats(list, c.id); return h('div', { class: 'card' }, h('div', { class: 'row between' }, h('b', {}, `${c.courses?.title} · ${c.name}`), h('span', {}, `${n} / ${c.seat_limit} · ${n >= c.seat_limit ? 'Full' : n >= c.seat_limit * .9 ? 'Almost full' : 'Open'}`)),
        h('progress', { value: n, max: c.seat_limit }), h('a', { href: `students.html?cohort=${c.id}` }, 'View students')); })];
  },
  async students() {
    const id = param('cohort'), list = (await regs()).filter(r => !id || r.cohort_id === id);
    return filtered(list, ['Student', 'Email', 'WhatsApp', 'Course', 'Status', 'Date'], r => [r.full_name, r.email, r.whatsapp, courseOf(r), badge(r.status), date(r.created_at)], 'students.csv');
  },
  async payments() {
    const list = await regs();
    return filtered(list, ['Reference', 'Student', 'Amount', 'Status', 'Action'], r => [r.paystack_ref || '-', r.full_name, money(r.cohorts?.fee), badge(r.status),
      h('a', { href: waLink(r.whatsapp, `Hello ${r.full_name}, this is GeoNexis Academy about your registration ${r.reg_code}.`), target: '_blank', rel: 'noopener' }, 'Message on WhatsApp')], 'payments.csv');
  },
  async waitlist() {
    const [list, msgs] = await Promise.all([q(db.from('waitlist').select('*, courses(title)').order('created_at', { ascending: false })), q(db.from('messages').select('*').order('created_at', { ascending: false }))]);
    return [h('h2', {}, 'Waitlist'), table(['Name', 'Email', 'Course', 'Joined', 'Action'], list.map(w => [w.name, w.email, w.courses?.title, date(w.created_at), w.whatsapp ? h('a', { href: waLink(w.whatsapp, `Hello ${w.name}, registration for ${w.courses?.title} is now available.`), target: '_blank', rel: 'noopener' }, 'Message on WhatsApp') : '-'])),
      h('h2', {}, 'Contact messages'), table(['Name', 'Email', 'Message', 'Date'], msgs.map(m => [m.name, m.email, m.body, date(m.created_at)]))];
  },
  async blog(reload) {
    const posts = await q(db.from('blog_posts').select('*').order('created_at', { ascending: false }));
    const panel = h('div');
    const edit = post => {
      const article = post || {};
      const editor = form([
        h('h2', {}, article.id ? 'Edit article' : 'New article'),
        field('Title', 'title', { value: article.title, required: true }),
        field('URL slug (optional; generated from title if blank)', 'slug', { value: article.slug }),
        field('Author', 'author', { value: article.author || 'GeoNexis Academy' }),
        field('Short summary', 'excerpt', { type: 'textarea', value: article.excerpt }),
        field('Article image URL (HTTPS)', 'image_url', { type: 'url', value: article.image_url }),
        field('Article text', 'body', { type: 'textarea', rows: 12, value: article.body, required: true }),
        field('Visibility', 'status', { options: [['draft', 'Draft'], ['published', 'Published']], value: article.status || 'draft' })
      ], 'Save article', async values => {
        const generatedSlug = values.title.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
        const slug = (values.slug || generatedSlug).toLowerCase().trim().replace(/[^a-z0-9-]+/g, '-').replace(/^-|-$/g, '');
        if (!slug) throw new Error('Add a title that can be used to create a URL slug.');
        const row = {
          title: values.title.trim(),
          slug,
          author: values.author.trim() || 'GeoNexis Academy',
          excerpt: values.excerpt.trim(),
          image_url: values.image_url.trim() || null,
          body: values.body.trim(),
          status: values.status,
          published_at: values.status === 'published' ? article.published_at || new Date().toISOString() : null
        };
        await q(article.id ? db.from('blog_posts').update(row).eq('id', article.id) : db.from('blog_posts').insert(row));
        await reload();
      });
      panel.replaceChildren(editor);
      editor.scrollIntoView({ behavior: 'auto' });
    };
    return [
      h('p', {}, 'Drafts are visible only in Admin. Published articles appear on the public blog. Article text is plain text; use blank lines to separate paragraphs.'),
      h('button', { class: 'btn', onclick: () => edit(null) }, 'New article'),
      table(['Title', 'Status', 'Published', 'Actions'], posts.map(post => [
        post.title,
        post.status,
        date(post.published_at),
        h('div', { class: 'row' },
          act('Edit', () => edit(post)),
          act('Delete', async () => {
            if (!window.confirm(`Delete "${post.title}"?`)) return;
            await q(db.from('blog_posts').delete().eq('id', post.id));
            await reload();
          }))
      ])),
      panel
    ];
  },
  async settings() {
    const s = (await q(db.from('settings').select('*').eq('id', 1).maybeSingle())) || {};
    const home = homeContent(s.homepage_content);
    return form([
      h('h2', {}, 'Contact details'),
      field('Academy WhatsApp number', 'whatsapp_number', { type: 'tel', value: s.whatsapp_number }),
      field('Contact phone', 'phone', { value: s.phone }),
      field('Contact email', 'email', { type: 'email', value: s.email }),
      field('Instagram link', 'instagram', { type: 'url', value: s.instagram }),
      field('LinkedIn link', 'linkedin', { type: 'url', value: s.linkedin }),
      h('h2', {}, 'Homepage: learning outcomes'),
      field('Section label', 'outcomes_kicker', { value: home.outcomes.kicker, required: true }),
      field('Section heading', 'outcomes_title', { value: home.outcomes.title, required: true }),
      field('Section description', 'outcomes_description', { type: 'textarea', value: home.outcomes.description, required: true }),
      field('Learning areas statistic label', 'outcomes_areas_label', { value: home.outcomes.areasLabel, required: true }),
      field('Courses statistic label', 'outcomes_courses_label', { value: home.outcomes.coursesLabel, required: true }),
      field('Course levels statistic label', 'outcomes_levels_label', { value: home.outcomes.levelsLabel, required: true }),
      ...home.outcomes.cards.flatMap((card, index) => [
        h('h3', {}, `Outcome ${index + 1}`),
        field('Title', `outcome_${index}_title`, { value: card.title, required: true }),
        field('Description', `outcome_${index}_text`, { type: 'textarea', value: card.text, required: true })
      ]),
      h('h2', {}, 'Homepage: upcoming courses'),
      field('Section label', 'upcoming_kicker', { value: home.upcoming.kicker, required: true }),
      field('Section heading', 'upcoming_title', { value: home.upcoming.title, required: true }),
      field('Section description', 'upcoming_description', { type: 'textarea', value: home.upcoming.description, required: true }),
      field('View courses button', 'upcoming_button_text', { value: home.upcoming.buttonText, required: true }),
      h('h2', {}, 'Homepage: cohort availability'),
      field('Section label', 'cohorts_kicker', { value: home.cohorts.kicker, required: true }),
      field('Section heading', 'cohorts_title', { value: home.cohorts.title, required: true }),
      field('Empty state badge', 'cohorts_empty_badge', { value: home.cohorts.emptyBadge, required: true }),
      field('Empty state heading', 'cohorts_empty_title', { value: home.cohorts.emptyTitle, required: true }),
      field('Empty state description', 'cohorts_empty_text', { type: 'textarea', value: home.cohorts.emptyText, required: true }),
      field('View courses button', 'cohorts_button_text', { value: home.cohorts.buttonText, required: true }),
      h('h2', {}, 'Homepage: FAQ preview'),
      field('Section label', 'faq_kicker', { value: home.faq.kicker, required: true }),
      field('Section heading', 'faq_title', { value: home.faq.title, required: true }),
      ...home.faq.items.flatMap((item, index) => [
        h('h3', {}, `Question ${index + 1}`),
        field('Question', `faq_${index}_question`, { value: item.question, required: true }),
        field('Answer', `faq_${index}_answer`, { type: 'textarea', value: item.answer, required: true })
      ]),
      field('View FAQ button', 'faq_button_text', { value: home.faq.buttonText, required: true }),
      h('h2', {}, 'Homepage: testimonials'),
      h('p', {}, 'Only publish testimonials you have permission to share. Add a direct HTTPS image URL or a YouTube/Vimeo video URL. Leave a quote or name blank to keep that card hidden.'),
      field('Section label', 'testimonials_kicker', { value: home.testimonials.kicker, required: true }),
      field('Section heading', 'testimonials_title', { value: home.testimonials.title, required: true }),
      field('Section description', 'testimonials_description', { type: 'textarea', value: home.testimonials.description, required: true }),
      ...home.testimonials.items.flatMap((item, index) => [
        h('h3', {}, `Testimonial ${index + 1}`),
        field('Quote', `testimonial_${index}_quote`, { type: 'textarea', value: item.quote }),
        field('Name', `testimonial_${index}_name`, { value: item.name }),
        field('Course or learner context', `testimonial_${index}_detail`, { value: item.detail }),
        field('Photo or video URL', `testimonial_${index}_media`, { type: 'url', value: item.media })
      ])
    ], 'Save settings', async v => {
      const homepage_content = {
        outcomes: {
          kicker: v.outcomes_kicker,
          title: v.outcomes_title,
          description: v.outcomes_description,
          areasLabel: v.outcomes_areas_label,
          coursesLabel: v.outcomes_courses_label,
          levelsLabel: v.outcomes_levels_label,
          cards: home.outcomes.cards.map((_, index) => ({
            title: v[`outcome_${index}_title`],
            text: v[`outcome_${index}_text`]
          }))
        },
        cohorts: {
          kicker: v.cohorts_kicker,
          title: v.cohorts_title,
          emptyBadge: v.cohorts_empty_badge,
          emptyTitle: v.cohorts_empty_title,
          emptyText: v.cohorts_empty_text,
          buttonText: v.cohorts_button_text
        },
        faq: {
          kicker: v.faq_kicker,
          title: v.faq_title,
          buttonText: v.faq_button_text,
          items: home.faq.items.map((_, index) => ({
            question: v[`faq_${index}_question`],
            answer: v[`faq_${index}_answer`]
          }))
        },
        upcoming: {
          kicker: v.upcoming_kicker,
          title: v.upcoming_title,
          description: v.upcoming_description,
          buttonText: v.upcoming_button_text
        },
        testimonials: {
          kicker: v.testimonials_kicker,
          title: v.testimonials_title,
          description: v.testimonials_description,
          items: home.testimonials.items.map((_, index) => ({
            quote: v[`testimonial_${index}_quote`],
            name: v[`testimonial_${index}_name`],
            detail: v[`testimonial_${index}_detail`],
            media: v[`testimonial_${index}_media`]
          }))
        }
      };
      await q(db.from('settings').upsert({ id: 1, whatsapp_number: v.whatsapp_number, phone: v.phone, email: v.email, instagram: v.instagram, linkedin: v.linkedin, homepage_content }));
      return 'Saved.';
    });
  }
};

const page = document.body.dataset.page, main = $('main');
const brand = () => h('a', { class: 'brand', href: 'index.html' }, h('img', { src: '/assets/logo.png', alt: '' }), 'GeoNexis Admin');
const isAdmin = async () => { const { data: { session } } = await db.auth.getSession(); return !!session && !!(await q(db.rpc('is_admin'))); };

async function start() {
  createPageLoader();
  window.requestAnimationFrame(() => dismissPageLoader());
  if (!configured) return main.append(note('Setup needed: add your Supabase URL and key in js/config.js.', 'bad'));
  if (page === 'login') {
    const passwordInput = h('input', { id: 'admin-password', name: 'password', type: 'password', required: true, autocomplete: 'current-password' });
    const eyeIcon = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    eyeIcon.setAttribute('viewBox', '0 0 24 24');
    eyeIcon.setAttribute('aria-hidden', 'true');
    eyeIcon.setAttribute('focusable', 'false');
    const eyeOutline = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    eyeOutline.setAttribute('d', 'M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z');
    eyeOutline.setAttribute('fill', 'none');
    eyeOutline.setAttribute('stroke', 'currentColor');
    eyeOutline.setAttribute('stroke-width', '2');
    eyeOutline.setAttribute('stroke-linecap', 'round');
    eyeOutline.setAttribute('stroke-linejoin', 'round');
    eyeIcon.append(eyeOutline);
    const pupil = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    pupil.setAttribute('cx', '12');
    pupil.setAttribute('cy', '12');
    pupil.setAttribute('r', '3');
    pupil.setAttribute('fill', 'none');
    pupil.setAttribute('stroke', 'currentColor');
    pupil.setAttribute('stroke-width', '2');
    eyeIcon.append(pupil);
    const passwordToggle = h('button', {
      class: 'password-toggle',
      type: 'button',
      'aria-label': 'Show password',
      'aria-pressed': 'false',
      'aria-controls': 'admin-password',
      onclick: () => {
        const show = passwordInput.type === 'password';
        passwordInput.type = show ? 'text' : 'password';
        passwordToggle.setAttribute('aria-label', show ? 'Hide password' : 'Show password');
        passwordToggle.setAttribute('aria-pressed', String(show));
        let slash = eyeIcon.querySelector('.password-eye-slash');
        if (show && !slash) {
          slash = document.createElementNS('http://www.w3.org/2000/svg', 'path');
          slash.setAttribute('class', 'password-eye-slash');
          slash.setAttribute('d', 'm3 3 18 18');
          slash.setAttribute('stroke', 'currentColor');
          slash.setAttribute('stroke-width', '2');
          slash.setAttribute('stroke-linecap', 'round');
          eyeIcon.append(slash);
        } else if (!show && slash) slash.remove();
        passwordInput.focus();
      }
    }, eyeIcon);
    const passwordField = h('label', {}, 'Password', h('span', { class: 'password-field' }, passwordInput, passwordToggle));
    main.append(brand(), form([h('h1', {}, 'Sign in'), field('Email address', 'email', { type: 'email', required: true, autocomplete: 'username' }), passwordField], 'Sign in', async v => {
      await q(db.auth.signInWithPassword({ email: v.email, password: v.password }));
      if (!await isAdmin()) { await db.auth.signOut(); throw new Error('This account is not an admin.'); }
      location.href = 'index.html';
    }), h('p', {}, 'Authorised staff only. To reset a password, use the Supabase dashboard.'));
    return;
  }
  try { if (!await isAdmin()) return location.replace('login.html'); } catch (e) { return main.append(note(e.message, 'bad')); }
  const title = NAV.find(n => n[1] === (page === 'dashboard' ? 'index' : page))[0];
  document.body.prepend(h('aside', {}, brand(), h('nav', {}, NAV.map(([t, f]) => h('a', { href: `${f}.html`, 'aria-current': t === title ? 'page' : false }, t)),
    h('button', { onclick: async () => { await db.auth.signOut(); location.href = 'login.html'; } }, 'Sign out'))));
  const out = h('div');
  main.append(h('h1', {}, title), out);
  const load = () => view(out, () => pages[page](load));
  await load();
}
start();
