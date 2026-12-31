import { db, configured } from './supabase.js';
import { h, $, param, q, money, date, safeUrl, waLink, note, view, field, form, homeContent, createPageLoader, dismissPageLoader } from './ui.js';
import { globe } from './globe.js';

const STATUS = { open: ['Open for Registration', 'Register now'], coming_soon: ['Coming Soon', 'Notify me'], ongoing: ['Ongoing', 'View course'], closed: ['Registration Closed', 'Join waitlist'], completed: ['Completed', 'View course'] };
const LINKS = [['Courses', '/courses.html'], ['Blog', '/blog.html'], ['Check status', '/status.html'], ['About', '/about.html'], ['Contact', '/faq.html']];
const link = ([t, u]) => h('a', { href: u }, t);
const session = () => { try { return JSON.parse(sessionStorage.getItem('gn') || 'null'); } catch { return null; } };
const settings = async () => (await q(db.from('settings').select('*').eq('id', 1).maybeSingle())) || {};

function shell() {
  const main = $('main');
  const nav = h('nav', { id: 'nav', 'aria-label': 'Main navigation' }, LINKS.map(([title, url]) => {
    const item = link([title, url]);
    if (location.pathname === url) item.setAttribute('aria-current', 'page');
    return item;
  }));
  const setMenu = open => {
    nav.classList.toggle('show', open);
    toggle.setAttribute('aria-expanded', String(open));
    toggle.setAttribute('aria-label', open ? 'Close navigation menu' : 'Open navigation menu');
    document.body.classList.toggle('menu-open', open);
  };
  const toggle = h('button', {
    class: 'menu',
    type: 'button',
    'aria-expanded': 'false',
    'aria-controls': 'nav',
    'aria-label': 'Open navigation menu',
    onclick: () => setMenu(toggle.getAttribute('aria-expanded') !== 'true')
  }, h('span', { class: 'menu-icon', 'aria-hidden': 'true' }, h('span'), h('span'), h('span')));
  nav.addEventListener('click', event => {
    if (event.target.closest('a')) setMenu(false);
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && nav.classList.contains('show')) {
      setMenu(false);
      toggle.focus();
    }
  });
  window.addEventListener('resize', () => {
    if (matchMedia('(min-width: 861px)').matches && nav.classList.contains('show')) setMenu(false);
  }, { passive: true });
  document.body.prepend(h('header', { class: 'site-header' },
    h('a', { class: 'brand', href: '/index.html' }, h('img', { src: '/assets/logo.png', alt: '' }), 'GeoNexis Academy'),
    toggle,
    nav
  ));
  const contact = h('div', { class: 'footer-contact-details' });
  const whatsappIcon = svg('svg', { class: 'whatsapp-support-icon', viewBox: '0 0 32 32', 'aria-hidden': 'true', focusable: 'false' });
  whatsappIcon.append(
    svg('path', { d: 'M16 4.5a11.2 11.2 0 0 0-9.6 17l-1 5 5.1-1a11.2 11.2 0 1 0 5.5-21Z', fill: 'none', stroke: 'currentColor', 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'stroke-width': '1.8' }),
    svg('path', { d: 'M12 10.5c.4-.5 1.1-.4 1.4.2l1 2c.2.4.1.8-.2 1.1l-.7.7c.8 1.5 2 2.7 3.5 3.5l.7-.7c.3-.3.7-.4 1.1-.2l2 1c.6.3.7 1 .2 1.4-.7.7-1.7 1-2.6.8-4.2-1-7.3-4.1-8.3-8.3-.2-.9.1-1.8.9-2.5Z', fill: 'currentColor' })
  );
  const whatsappSupport = h('a', { class: 'whatsapp-support', href: '/faq.html', 'aria-label': 'Contact GeoNexis Academy' },
    h('span', { class: 'whatsapp-support-icon-wrap', 'aria-hidden': 'true' }, whatsappIcon),
    h('span', { class: 'whatsapp-support-label' }, 'Ask a question'));
  document.body.append(whatsappSupport);
  const footerLinks = (...groups) => groups.map(([title, items]) =>
    h('section', { class: 'footer-group' }, h('h2', {}, title), h('ul', {}, items.map(([text, url]) => h('li', {}, link([text, url]))))));
  main.after(h('footer', { class: 'site-footer' },
    h('div', { class: 'footer-main' },
      h('div', { class: 'footer-identity' },
        h('a', { class: 'footer-brand', href: '/index.html' }, h('img', { src: '/assets/logo.png', alt: '' }), 'GeoNexis Academy'),
        h('p', {}, 'Code the Earth. Shape the Future.')
      ),
      ...footerLinks(
        ['Explore', [['Courses', '/courses.html'], ['Blog', '/blog.html'], ['Check status', '/status.html']]],
        ['Academy', [['About', '/about.html'], ['FAQ', '/faq.html'], ['Privacy & refunds', '/legal.html']]]
      ),
      h('section', { class: 'footer-group footer-connect' },
        h('h2', {}, 'Get in touch'),
        h('p', {}, 'Questions about a course? We’re happy to help.'),
        h('a', { class: 'footer-contact-link', href: '/faq.html' }, 'Contact us'),
        contact
      )
    ),
    h('div', { class: 'footer-bottom' },
      h('span', {}, `© ${new Date().getFullYear()} GeoNexis Academy`),
      h('span', {}, 'Code the Earth. Shape the Future.')
    )
  ));
  if (configured) settings().then(s => {
    contact.append(...[['Phone', s.phone], ['Email', s.email]].filter(([, text]) => text).map(([label, text]) =>
      h('p', { class: 'footer-detail' }, h('span', {}, label), h('b', {}, text))),
    ...[['Instagram', s.instagram], ['LinkedIn', s.linkedin]].filter(([, url]) => safeUrl(url)).map(([title, url]) =>
      h('a', { class: 'footer-social-link', href: url, target: '_blank', rel: 'noopener noreferrer' }, title)));
    if (s.whatsapp_number) whatsappSupport.href = waLink(s.whatsapp_number, 'Hello GeoNexis Academy, I would like to ask a course question.');
  }).catch(error => console.warn('Unable to load footer contact details.', error));
  return main;
}
const hero = (title, sub, eye) => h('section', { class: 'dark head public-page-hero' }, eye && h('p', { class: 'eye' }, eye), h('h1', {}, title), sub && h('p', {}, sub));
const section = (...kids) => h('section', { class: 'public-section' }, ...kids);
const flowSteps = current => {
  const fill = h('span', { class: 'flow-progress-fill', style: 'transform:scaleX(0)' });
  const labels = ['Register', 'Payment', 'Check status'];
  const track = h('div', {
    class: 'flow-progress-track',
    role: 'progressbar',
    'aria-valuemin': '1',
    'aria-valuemax': '3',
    'aria-valuenow': String(current),
    'aria-valuetext': `Step ${current} of 3: ${labels[current - 1]}`
  }, fill);
  const list = h('ol', { class: 'flow-progress-list' }, labels.map((label, index) =>
    h('li', { class: index + 1 < current ? 'is-complete' : index + 1 === current ? 'is-current' : '' },
      h('span', { class: 'flow-step-number' }, `0${index + 1}`),
      h('span', {}, label))));
  requestAnimationFrame(() => { fill.style.transform = `scaleX(${(current - 1) / 2})`; });
  return h('div', { class: 'flow-progress' }, track, list);
};
const card = c => h('article', { class: 'course' }, h('img', { src: c.image_url || '/assets/images/gis.jpg', alt: '', loading: 'lazy' }),
  h('div', {}, h('span', { class: 'badge ' + c.status }, STATUS[c.status][0]), h('h3', {}, c.title), h('p', {}, c.summary || c.level),
    h('a', { class: 'btn full', href: `/course.html?c=${encodeURIComponent(c.slug)}` }, STATUS[c.status][1])));
const catalogue = () => Promise.all([q(db.from('categories').select('*').order('sort')), q(db.from('courses').select('*').order('title'))]);
const PROGRAMME_AREAS = [
  {
    title: 'Geospatial Science and GIS',
    summary: 'Spatial data, analysis and representation.',
    topics: ['GIS fundamentals', 'Spatial data management', 'Spatial analysis and geoprocessing', 'Remote sensing and Earth observation', 'Digital cartography and map production', 'WebGIS and interactive mapping', 'Advanced geospatial applications']
  },
  {
    title: 'Programming and Software Development',
    summary: 'Code, applications and spatial workflows.',
    topics: ['Python programming', 'Python for geospatial analysis', 'Web development for geospatial applications', 'Spatial database development', 'Application development', 'Geospatial workflow automation']
  },
  {
    title: 'Artificial Intelligence and Machine Learning',
    summary: 'Intelligent methods for spatial questions.',
    topics: ['AI and machine learning fundamentals', 'AI applications in geospatial science', 'Geospatial data modelling', 'Intelligent spatial analysis', 'GeoAI and predictive applications']
  },
  {
    title: 'Emerging Technologies',
    summary: 'Modern tools and approaches for practice.',
    topics: ['Geospatial automation', 'Open-source geospatial development', 'Mobile GIS applications', 'Spatial dashboards and visualisation', 'Technology integration in surveying practice']
  }
];
const svg = (tag, attrs = {}) => {
  const el = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [key, value] of Object.entries(attrs)) el.setAttribute(key, value);
  return el;
};
function testimonialMedia(item) {
  const source = safeUrl(item.media);
  if (!source) return null;
  let url;
  try { url = new URL(source); } catch { return null; }
  const host = url.hostname.toLowerCase().replace(/^www\./, '');
  let video;
  if (host === 'youtu.be') video = url.pathname.slice(1).split('/')[0];
  else if (['youtube.com', 'm.youtube.com', 'youtube-nocookie.com'].includes(host)) {
    video = url.searchParams.get('v') || url.pathname.match(/^\/(?:embed|shorts)\/([^/]+)/)?.[1];
  } else if (host === 'vimeo.com' || host === 'player.vimeo.com') {
    video = url.pathname.match(host === 'player.vimeo.com' ? /^\/video\/(\d+)/ : /^\/(\d+)/)?.[1];
    if (/^\d{5,12}$/.test(video || '')) return { type: 'video', src: `https://player.vimeo.com/video/${video}` };
  }
  if (/^[A-Za-z0-9_-]{11}$/.test(video || '')) return { type: 'video', src: `https://www.youtube-nocookie.com/embed/${video}` };
  if (/\.(?:avif|gif|jpe?g|png|webp)$/i.test(url.pathname)) return { type: 'image', src: source };
  return null;
}
function testimonialMediaElement(item) {
  const media = testimonialMedia(item);
  if (!media) return null;
  return media.type === 'video'
    ? h('iframe', { class: 'testimonial-video', src: media.src, title: `Video testimonial from ${item.name}`, loading: 'lazy', allow: 'accelerometer; encrypted-media; gyroscope; picture-in-picture; web-share', referrerpolicy: 'strict-origin-when-cross-origin', allowfullscreen: true })
    : h('img', { class: 'testimonial-photo', src: media.src, alt: `Testimonial photo of ${item.name}`, loading: 'lazy', decoding: 'async' });
}

const programmeOverview = () => h('div', { class: 'programme-overview' },
  h('div', { class: 'programme-heading' },
    h('p', { class: 'home-kicker' }, 'LEARNING PROGRAMMES'),
    h('h2', {}, 'Build knowledge across geospatial technology.'),
    h('p', {}, 'These are the subject areas GeoNexis Academy aims to explore through practical, forward-looking learning.')
  ),
  h('div', { class: 'programme-grid' }, PROGRAMME_AREAS.map((area, index) =>
    h('article', { class: 'programme-area' },
      h('span', { class: 'programme-number' }, String(index + 1).padStart(2, '0')),
      h('h3', {}, area.title),
      h('p', {}, area.summary),
      h('ul', {}, area.topics.map(topic => h('li', {}, topic)))
    ))),
  h('p', { class: 'programme-note' }, 'These are broad learning themes, not a promise that every topic is currently available as a course. Check the catalogue below for current course status and each course page for confirmed details.')
);

function homepageMotion() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  if (!window.gsap || !window.ScrollTrigger || !window.Lenis) {
    console.warn('Homepage motion is unavailable; static content remains visible.');
    return;
  }

  const { gsap, ScrollTrigger, Lenis } = window;
  gsap.registerPlugin(ScrollTrigger);
  if (!matchMedia('(max-width: 700px)').matches) {
    const lenis = new Lenis({ autoRaf: false, syncTouch: false });
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add(time => lenis.raf(time * 1000));
    gsap.ticker.lagSmoothing(0);
  }

  const intro = gsap.timeline({ defaults: { ease: 'power2.out' } });
  intro.from('.hero-line', { y: 22, opacity: 0, duration: 0.42, stagger: 0.11 });
  intro.from('.hero-actions', { y: 12, opacity: 0, duration: 0.28 }, '-=0.12');
  intro.from('.hero-globe', { y: 12, opacity: 0, duration: 0.42 }, '<');

  gsap.utils.toArray('[data-home-reveal]').forEach(el => {
    gsap.fromTo(el, { y: 18, opacity: 0 }, {
      y: 0,
      opacity: 1,
      duration: 0.55,
      ease: 'power2.out',
      scrollTrigger: { trigger: el, start: 'top 86%', once: true }
    });
  });

  const layers = gsap.utils.toArray('.map-stack .map-layer');
  if (layers.length) {
    gsap.to(layers[0], { y: -18, x: -8, scrollTrigger: { trigger: '.map-stack', start: 'top 82%', end: 'center 45%', scrub: 0.4 } });
    gsap.to(layers[2], { y: 18, x: 8, scrollTrigger: { trigger: '.map-stack', start: 'top 82%', end: 'center 45%', scrub: 0.4 } });
  }

  const route = document.querySelector('.journey-path');
  if (route && !matchMedia('(max-width: 700px)').matches) {
    const length = route.getTotalLength();
    gsap.fromTo(route, { strokeDasharray: length, strokeDashoffset: length }, {
      strokeDashoffset: 0,
      duration: 1.1,
      ease: 'none',
      scrollTrigger: { trigger: '.journey-wrap', start: 'top 78%', once: true }
    });
  }

  gsap.to('.orbit-outer', { rotation: 360, transformOrigin: '50% 50%', duration: 38, repeat: -1, ease: 'none' });
  gsap.to('.orbit-inner', { rotation: -360, transformOrigin: '50% 50%', duration: 29, repeat: -1, ease: 'none' });

  const globe = document.querySelector('.hero-globe');
  if (globe && matchMedia('(hover: hover) and (pointer: fine)').matches) {
    globe.addEventListener('pointermove', event => {
      const bounds = globe.getBoundingClientRect();
      const x = (event.clientX - bounds.left) / bounds.width - 0.5;
      const y = (event.clientY - bounds.top) / bounds.height - 0.5;
      globe.style.transform = `perspective(900px) rotateX(${y * -4}deg) rotateY(${x * 5}deg)`;
    });
    globe.addEventListener('pointerleave', () => { globe.style.transform = ''; });
  }
}

function loadPublicMotionScript(src) {
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = src;
    script.async = true;
    script.onload = resolve;
    script.onerror = () => reject(new Error(`Could not load animation library: ${src}`));
    document.head.append(script);
  });
}

async function publicPageMotion() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  try {
    if (!window.gsap) await loadPublicMotionScript('https://cdn.jsdelivr.net/npm/gsap@3.12.5/dist/gsap.min.js');
    if (!window.ScrollTrigger) await loadPublicMotionScript('https://cdn.jsdelivr.net/npm/gsap@3.12.5/dist/ScrollTrigger.min.js');
  } catch (error) {
    console.warn('Page motion is unavailable; content remains visible.', error);
    return;
  }
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const { gsap, ScrollTrigger } = window;
  gsap.registerPlugin(ScrollTrigger);

  const animated = new WeakSet();
  const revealSelectors = [
    '.programme-area',
    '.course',
    '.about-vision-mission article',
    '.learning-principle',
    '.about-project-panel',
    '.value-item',
    '.about-community',
    '.faq-group',
    '.faq-group details',
    '.legal-item',
    '.public-section>.split',
    '.public-section>.narrow',
    '.contact-card',
    '.flow-progress',
    '.success-card',
    'main form.card'
  ].join(',');

  const reveal = root => {
    const targets = [];
    if (root.nodeType === Node.ELEMENT_NODE && root.matches(revealSelectors)) targets.push(root);
    if (root.querySelectorAll) targets.push(...root.querySelectorAll(revealSelectors));

    targets.forEach((target, index) => {
      if (animated.has(target) || target.closest('.home-hero, .home-section')) return;
      animated.add(target);
      gsap.fromTo(target, { y: 12, opacity: 0 }, {
        y: 0,
        opacity: 1,
        duration: 0.42,
        delay: (index % 4) * 0.045,
        ease: 'power2.out',
        clearProps: 'transform,opacity',
        immediateRender: false,
        scrollTrigger: { trigger: target, start: 'top 90%', once: true }
      });
    });
  };

  const heroItems = document.querySelectorAll('.public-page-hero .eye, .public-page-hero h1, .public-page-hero>p:not(.eye)');
  if (heroItems.length) {
    gsap.fromTo(heroItems, { y: 14, opacity: 0 }, {
      y: 0,
      opacity: 1,
      duration: 0.42,
      stagger: 0.09,
      ease: 'power2.out',
      clearProps: 'transform,opacity'
    });
  }

  reveal(document.querySelector('main'));
  const observer = new MutationObserver(records => {
    records.forEach(record => record.addedNodes.forEach(reveal));
    requestAnimationFrame(() => ScrollTrigger.refresh());
  });
  observer.observe(document.querySelector('main'), { childList: true, subtree: true });

  const check = document.querySelector('.success-check path');
  if (check) {
    gsap.fromTo(check, { strokeDashoffset: 36 }, {
      strokeDashoffset: 0,
      duration: 0.42,
      delay: 0.12,
      ease: 'power2.out'
    });
  }
  const currentStep = document.querySelector('.flow-progress-list li.is-current .flow-step-number');
  if (currentStep) {
    gsap.fromTo(currentStep, { scale: 0.88 }, {
      scale: 1,
      duration: 0.3,
      ease: 'back.out(2)'
    });
  }
}

const pages = {
  home(main) {
    const cats = h('div', { class: 'home-categories-content' });
    const featured = h('div', { class: 'home-featured-content' });
    const outcomes = h('div', { class: 'home-outcomes-grid' });
    const upcomingCourses = h('div', { class: 'home-upcoming-content' });
    const cohortNotice = h('div', { class: 'cohort-notice-content' });
    const faqPreview = h('div', { class: 'home-faq-preview' });
    const testimonialGrid = h('div', { class: 'testimonial-grid' });
    const featuredSection = h('section', { class: 'dark home-featured-section', 'aria-labelledby': 'featured-title', 'data-home-reveal': '', hidden: true },
      h('div', { class: 'home-section-inner' },
        h('div', { class: 'section-heading section-heading-dark' },
          h('p', { class: 'eye' }, 'LEARN BY DOING'),
          h('h2', { id: 'featured-title' }, 'Skills that move the world forward.'),
          h('p', {}, 'Explore the current featured courses and find your next direction.')),
        featured
      ));
    const testimonialSection = h('section', { class: 'home-section home-testimonials-section', 'aria-labelledby': 'testimonials-title', hidden: true },
      h('div', { class: 'home-section-inner' },
        h('div', { class: 'section-heading' },
          h('p', { class: 'home-kicker', id: 'testimonials-kicker' }, 'LEARNER STORIES'),
          h('h2', { id: 'testimonials-title' }, 'Experiences from our learners.'),
          h('p', { id: 'testimonials-description' }, 'Hear from learners about their experience with GeoNexis Academy.')),
        testimonialGrid
      ));
    const homeSettings = settings().then(s => homeContent(s.homepage_content)).catch(error => {
      console.warn('Unable to load homepage content settings.', error);
      return homeContent({});
    });
    const canvas = h('canvas', { role: 'img', 'aria-label': 'Map-inspired globe centred on Africa' });
    const orbits = svg('svg', { class: 'globe-orbits', viewBox: '0 0 500 500', 'aria-hidden': 'true', focusable: 'false' });
    orbits.append(
      svg('ellipse', { class: 'orbit orbit-outer', cx: '250', cy: '250', rx: '226', ry: '92', transform: 'rotate(-28 250 250)' }),
      svg('ellipse', { class: 'orbit orbit-inner', cx: '250', cy: '250', rx: '226', ry: '92', transform: 'rotate(30 250 250)' }),
      svg('circle', { class: 'orbit-marker', cx: '51', cy: '128', r: '5' })
    );
    const mapContours = svg('svg', { class: 'map-contours', viewBox: '0 0 600 420', preserveAspectRatio: 'none', 'aria-hidden': 'true', focusable: 'false' });
    mapContours.append(
      svg('path', { d: 'M-24 270 C70 180 118 320 210 222 S350 150 416 208 S522 270 634 136' }),
      svg('path', { d: 'M-10 320 C78 228 134 358 232 262 S360 192 430 246 S544 300 620 186' }),
      svg('path', { d: 'M-16 216 C66 122 132 266 202 178 S350 102 422 164 S528 224 626 92' })
    );
    const routeSvg = svg('svg', { class: 'journey-route-art', viewBox: '0 0 1000 120', preserveAspectRatio: 'none', 'aria-hidden': 'true', focusable: 'false' });
    const route = svg('path', { class: 'journey-path', d: 'M16 68 C112 68 112 44 208 44 S304 68 400 68 S496 44 592 44 S688 68 784 68 S880 44 984 44' });
    routeSvg.append(route);
    main.append(
      h('section', { class: 'dark home-hero', 'aria-labelledby': 'home-title' },
        h('div', { class: 'home-hero-inner' },
          h('div', { class: 'home-hero-copy' },
            h('p', { class: 'eye' }, 'GEOSPATIAL ACADEMY'),
            h('h1', { id: 'home-title' },
              h('span', { class: 'hero-line' }, 'Code the Earth.'),
              h('span', { class: 'hero-line cyan' }, 'Shape the Future.')),
            h('p', { class: 'home-hero-summary' }, 'Build practical skills in geospatial technology, programming and GeoAI.'),
            h('div', { class: 'hero-actions' },
              h('a', { class: 'btn', href: '/courses.html' }, 'Explore courses'),
              h('a', { class: 'hero-text-link', href: '#home-categories' }, 'Browse learning areas'))
          ),
          h('div', { class: 'hero-globe', 'aria-hidden': 'false' },
            canvas,
            orbits,
            h('span', { class: 'sr-only' }, 'A map-inspired globe centred on Africa with orbit paths.'))
        )
      ),
      h('section', { class: 'home-section home-categories-section', id: 'home-categories', 'aria-labelledby': 'categories-title' },
        h('div', { class: 'home-section-inner' },
          h('div', { class: 'section-heading' },
            h('p', { class: 'home-kicker' }, 'FIND YOUR BEARING'),
            h('h2', { id: 'categories-title' }, 'Explore the world of geospatial technology.'),
            h('p', {}, 'Choose an area to see the courses available to you.')),
          cats
        )
      ),
      h('section', { class: 'home-section atlas-intro', 'aria-labelledby': 'intro-title', 'data-home-reveal': '' },
        h('div', { class: 'home-section-inner atlas-intro-inner' },
          h('div', { class: 'atlas-intro-copy' },
            h('p', { class: 'home-kicker' }, 'A LIVING ATLAS'),
            h('h2', { id: 'intro-title' }, 'See the layers beneath every place.'),
            h('p', {}, 'Connect geospatial science, code and emerging technology through practical learning.'),
            h('p', {}, 'Start with a new skill, practise with real spatial tasks, and keep building from there.')
          ),
          h('figure', { class: 'map-stack' },
            h('div', { class: 'map-layer map-layer-back', 'aria-hidden': 'true' }),
            h('img', { class: 'map-layer map-layer-image', src: '/assets/images/gis.jpg', alt: 'Layered geographic data above an illuminated city', loading: 'lazy', decoding: 'async' }),
            h('div', { class: 'map-layer map-layer-front', 'aria-hidden': 'true' }, mapContours)
          )
        )
      ),
      h('section', { class: 'home-section home-outcomes-section', 'aria-labelledby': 'outcomes-title', 'data-home-reveal': '' },
        h('div', { class: 'home-section-inner' },
          h('div', { class: 'section-heading' },
            h('p', { class: 'home-kicker', id: 'outcomes-kicker' }, 'FROM LEARNING TO APPLICATION'),
            h('h2', { id: 'outcomes-title' }, 'Learn the skills to work with real-world data.'),
            h('p', { id: 'outcomes-description' }, 'Build confidence across spatial analysis, software tools and project delivery.')),
          outcomes
        )
      ),
      h('section', { class: 'home-section home-upcoming-section', 'aria-labelledby': 'upcoming-title', 'data-home-reveal': '' },
        h('div', { class: 'home-section-inner' },
          h('div', { class: 'section-heading' },
            h('p', { class: 'home-kicker', id: 'upcoming-kicker' }, 'COMING SOON'),
            h('h2', { id: 'upcoming-title' }, 'Keep an eye on what is next.'),
            h('p', { id: 'upcoming-description' }, 'Join the waitlist to hear when registration opens for a course.')),
          upcomingCourses
        )
      ),
      featuredSection,
      h('section', { class: 'home-section home-journey-section', 'aria-labelledby': 'journey-title' },
        h('div', { class: 'home-section-inner' },
          h('div', { class: 'section-heading' },
            h('p', { class: 'home-kicker' }, 'YOUR LEARNING JOURNEY'),
            h('h2', { id: 'journey-title' }, 'Move from curiosity to capability.')),
          h('div', { class: 'journey-wrap', 'data-home-reveal': '' },
            routeSvg,
            h('ol', { class: 'journey journey-atlas' }, ['Discover', 'Learn', 'Practise', 'Build', 'Grow'].map((stage, index) =>
              h('li', {}, h('span', { class: 'journey-number' }, `0${index + 1}`), h('b', {}, stage))))
          ),
          h('div', { class: 'home-principles' }, [
            ['Practical learning', 'Work on real spatial tasks.'],
            ['Technology-driven', 'Learn with current tools.'],
            ['Industry-relevant', 'Build skills you can apply at work.']
          ].map(([title, description]) => h('article', { class: 'home-principle' },
            h('h3', {}, title), h('p', {}, description))))
        )
      ),
      h('section', { class: 'home-section home-cohort-section', 'aria-labelledby': 'cohort-title', 'data-home-reveal': '' },
        h('div', { class: 'home-section-inner' },
          h('div', { class: 'section-heading' },
            h('p', { class: 'home-kicker', id: 'cohort-kicker' }, 'CURRENT AVAILABILITY'),
            h('h2', { id: 'cohort-title' }, 'Find an open learning cohort.')),
          cohortNotice
        )
      ),
      testimonialSection,
      h('section', { class: 'home-section home-faq-section', 'aria-labelledby': 'home-faq-title', 'data-home-reveal': '' },
        h('div', { class: 'home-section-inner home-faq-layout' },
          h('div', { class: 'section-heading' },
            h('p', { class: 'home-kicker', id: 'faq-kicker' }, 'GOOD TO KNOW'),
            h('h2', { id: 'home-faq-title' }, 'Before you get started.')),
          h('div', { class: 'home-faq-content' }, faqPreview)
        )
      ),
      h('section', { class: 'dark home-final-cta center', 'aria-labelledby': 'cta-title' },
        h('div', { class: 'home-section-inner' },
          h('p', { class: 'eye' }, 'YOUR NEXT STEP'),
          h('h2', { id: 'cta-title' }, 'Your journey into geospatial technology starts here.'),
          h('a', { class: 'btn', href: '/courses.html' }, 'Explore available courses')
        )
      )
    );
    globe(canvas);
    const data = catalogue();
    const categoriesReady = view(cats, async () => {
      const [categories, courses] = await data;
      if (!categories.length) return h('div', { class: 'card center' }, note('Course areas are being prepared. Please check back soon.'));
      return h('div', { class: 'category-index' }, categories.map((category, index) => {
        const mine = courses.filter(course => course.category_id === category.id);
        return h('a', { class: 'category-link', href: `/courses.html?cat=${category.id}` },
          h('span', { class: 'category-number' }, String(index + 1).padStart(2, '0')),
          h('b', {}, category.name),
          h('span', { class: 'category-count' }, `${mine.length} course${mine.length === 1 ? '' : 's'}`),
          h('img', { src: mine[0]?.image_url || '/assets/images/gis.jpg', alt: '', loading: 'lazy', decoding: 'async' }));
      }));
    });
    const featuredReady = view(featured, async () => {
      const [, courses] = await data;
      const selected = courses.filter(course => course.featured && course.status !== 'coming_soon').slice(0, 3);
      if (!selected.length) {
        featuredSection.hidden = true;
        return null;
      }
      featuredSection.hidden = false;
      return h('div', { class: `grid home-featured-grid${selected.length === 1 ? ' home-featured-single' : ''}` }, selected.map(card));
    });
    homeSettings.then(content => {
      $('#outcomes-kicker').textContent = content.outcomes.kicker;
      $('#outcomes-title').textContent = content.outcomes.title;
      $('#outcomes-description').textContent = content.outcomes.description;
      $('#cohort-kicker').textContent = content.cohorts.kicker;
      $('#cohort-title').textContent = content.cohorts.title;
      $('#faq-kicker').textContent = content.faq.kicker;
      $('#home-faq-title').textContent = content.faq.title;
      $('#upcoming-kicker').textContent = content.upcoming.kicker;
      $('#upcoming-title').textContent = content.upcoming.title;
      $('#upcoming-description').textContent = content.upcoming.description;
      $('#testimonials-kicker').textContent = content.testimonials.kicker;
      $('#testimonials-title').textContent = content.testimonials.title;
      $('#testimonials-description').textContent = content.testimonials.description;
      const publishedTestimonials = content.testimonials.items.filter(item =>
        typeof item.quote === 'string' && item.quote.trim() && typeof item.name === 'string' && item.name.trim());
      testimonialGrid.replaceChildren(...publishedTestimonials.map(item =>
        h('article', { class: 'testimonial-card' },
          testimonialMediaElement(item),
          h('blockquote', {}, item.quote),
          h('p', { class: 'testimonial-attribution' }, h('strong', {}, item.name), item.detail && h('span', {}, item.detail)))));
      testimonialSection.hidden = publishedTestimonials.length === 0;
    });
    const upcomingReady = view(upcomingCourses, async () => {
      const [[, courses], content, plannedCohorts] = await Promise.all([
        data,
        homeSettings,
        q(db.from('cohorts').select('course_id, name, start_date, courses(status)').eq('active', true))
      ]);
      const upcoming = courses.filter(course => course.status === 'coming_soon').slice(0, 3);
      if (!upcoming.length) return h('div', { class: 'cohort-empty card' },
        h('p', {}, 'There are no upcoming courses announced right now.'),
        h('a', { class: 'btn', href: '/courses.html' }, content.upcoming.buttonText));
      return [
        h('div', { class: 'grid home-upcoming-grid' }, upcoming.map(course => {
          const courseCard = card(course);
          const planned = plannedCohorts.find(cohort => cohort.course_id === course.id && cohort.courses?.status === 'coming_soon');
          if (planned) courseCard.lastChild.append(
            h('p', { class: 'upcoming-cohort-meta' },
              h('strong', {}, 'Next cohort'),
              h('span', {}, planned.name),
              h('span', {}, `Starts: ${date(planned.start_date)}`))
          );
          return courseCard;
        })),
        h('a', { class: 'btn line', href: '/courses.html' }, content.upcoming.buttonText)
      ];
    });
    const outcomesReady = view(outcomes, async () => {
      const [[categories, courses], content] = await Promise.all([data, homeSettings]);
      const stats = [
        [String(categories.length), content.outcomes.areasLabel],
        [String(courses.length), content.outcomes.coursesLabel],
        [String(new Set(courses.map(course => course.level).filter(Boolean)).size), content.outcomes.levelsLabel]
      ];
      return [
        h('div', { class: 'home-stat-strip' }, stats.map(([value, label]) =>
          h('div', { class: 'home-stat' }, h('strong', {}, value), h('span', {}, label)))),
        h('div', { class: 'home-outcomes-grid-inner' }, content.outcomes.cards.map(({ title, text }, index) =>
          h('article', { class: 'home-outcome-card' },
            h('span', { class: 'programme-number' }, String(index + 1).padStart(2, '0')),
            h('h3', {}, title),
            h('p', {}, text))))
      ];
    });
    const cohortReady = view(cohortNotice, async () => {
      try {
        const content = await homeSettings;
        const cohorts = (await q(db.from('cohorts').select('*, courses(title, status)').eq('active', true).order('start_date')))
          .filter(cohort => cohort.courses?.status === 'open');
        if (!cohorts.length) return h('div', { class: 'cohort-empty card' },
          h('span', { class: 'badge coming_soon' }, content.cohorts.emptyBadge),
          h('div', {}, h('h3', {}, content.cohorts.emptyTitle), h('p', {}, content.cohorts.emptyText)),
          h('a', { class: 'btn', href: '/courses.html' }, content.cohorts.buttonText));
        return h('div', { class: 'cohort-list' }, cohorts.slice(0, 3).map(cohort =>
          h('article', { class: 'cohort-card card' },
            h('span', { class: 'badge open' }, 'Registration available'),
            h('h3', {}, cohort.courses?.title || 'Course cohort'),
            h('p', {}, cohort.name),
            h('div', { class: 'cohort-meta' },
              h('span', {}, h('small', {}, 'Starts'), h('b', {}, date(cohort.start_date))),
              h('span', {}, h('small', {}, 'Fee'), h('b', {}, money(cohort.fee)))),
            h('a', { class: 'btn full', href: `/register.html?cohort=${cohort.id}` }, 'Reserve a place'))));
      } catch (error) {
        console.warn('Unable to load cohort availability.', error);
        const content = await homeSettings;
        return h('div', { class: 'cohort-empty card' }, h('p', {}, 'Cohort availability is not available right now.'), h('a', { class: 'btn', href: '/courses.html' }, content.cohorts.buttonText));
      }
    });
    const faqReady = view(faqPreview, async () => {
      const content = await homeSettings;
      return [
        ...content.faq.items.map(item => h('details', {}, h('summary', {}, item.question), h('p', {}, item.answer))),
        h('a', { class: 'btn line', href: '/faq.html' }, content.faq.buttonText)
      ];
    });
    Promise.all([categoriesReady, featuredReady, outcomesReady, upcomingReady, cohortReady, faqReady]).then(() => window.ScrollTrigger?.refresh());
    homepageMotion();
  },
  courses(main) {
    const out = h('div');
    main.append(
      hero('Courses and learning programmes.', 'Explore our learning areas and check current course availability below.', 'COURSE CATALOGUE'),
      section(programmeOverview(), out)
    );
    view(out, async () => {
      const [categories, courses] = await catalogue();
      const search = field('Search courses', 'q', { type: 'search' }), level = field('Level', 'level', { options: [['', 'All levels'], 'Beginner', 'Intermediate', 'Advanced'] });
      const cat = field('Category', 'cat', { options: [['', 'All categories'], ...categories.map(c => [c.id, c.name])], value: param('cat') || '' });
      const list = h('div', { class: 'grid' });
      const draw = () => {
        const [s, l, c] = [search, level, cat].map(x => x.lastChild.value);
        const found = courses.filter(x => x.title.toLowerCase().includes(s.toLowerCase()) && (!l || x.level === l) && (!c || String(x.category_id) === c));
        list.replaceChildren(...(found.length ? found.map(card) : [h('div', { class: 'card center' }, h('h3', {}, 'No courses found'), h('p', {}, 'Try another word or show all categories.'),
          h('button', { class: 'btn', onclick: () => { [search, level, cat].forEach(x => x.lastChild.value = ''); draw(); } }, 'Clear search'))]));
      };
      [search, level, cat].forEach(x => x.lastChild.oninput = draw); draw();
      return [h('div', { class: 'filters' }, search, level, cat), list];
    });
  },
  course(main) {
    const out = h('div'); main.append(out);
    view(out, async () => {
      const c = await q(db.from('courses').select('*, categories(name)').eq('slug', param('c') || '').maybeSingle());
      if (!c) return section(note('Course not found.'), h('a', { class: 'btn', href: '/courses.html' }, 'All courses'));
      document.title = `${c.title} | GeoNexis Academy`;
      const cohorts = await q(db.from('cohorts').select('*').eq('course_id', c.id).eq('active', true).order('start_date'));
      let side;
      if (c.status === 'open' && cohorts.length) side = cohorts.map(k => h('div', { class: 'card' }, h('h3', {}, k.name), h('div', { class: 'price' }, money(k.fee)),
        h('p', {}, `Starts: ${date(k.start_date)}`), h('p', {}, `Duration: ${k.duration || 'To be announced'}`), h('a', { class: 'btn full', href: `/register.html?cohort=${k.id}` }, 'Register now')));
      else if (['coming_soon', 'closed', 'open'].includes(c.status)) side = form([h('h3', {}, 'Join the waitlist'), field('Full name', 'name', { required: true }), field('Email address', 'email', { type: 'email', required: true }), field('WhatsApp number', 'whatsapp', { type: 'tel' })], 'Notify me', async (v, el) => {
        await q(db.from('waitlist').insert({ ...v, course_id: c.id })); el.reset(); return 'You are on the list.';
      });
      else side = h('div', { class: 'card' }, note(STATUS[c.status][0]));
      return [hero(c.title, c.summary, c.categories?.name), section(h('div', { class: 'split' },
        h('div', {}, h('img', { class: 'banner', src: c.image_url || '/assets/images/gis.jpg', alt: '' }), h('h2', {}, 'Overview'), h('p', { class: 'pre' }, c.description || 'Details will be announced.'),
          h('h2', {}, 'Curriculum'), (c.curriculum || []).length ? c.curriculum.map(m => h('details', {}, h('summary', {}, m.title), h('p', {}, m.details || ''))) : h('p', {}, 'To be announced.'),
          h('h2', {}, 'Requirements'), h('p', { class: 'pre' }, c.requirements || 'To be announced.')),
        h('aside', {}, h('span', { class: 'badge ' + c.status }, STATUS[c.status][0]), h('p', {}, `Level: ${c.level}`), side)))];
    });
  },
  register(main) {
    const out = h('div', { class: 'narrow' });
    main.append(hero('Reserve your place.', 'No account needed.', 'STEP 1 OF 3'), section(flowSteps(1), out));
    view(out, async () => {
      const cohort = param('cohort') ? await q(db.from('cohorts').select('*, courses(title)').eq('id', param('cohort')).maybeSingle()) : null;
      if (!cohort) return [note('Choose a course first.'), h('a', { class: 'btn', href: '/courses.html' }, 'Browse courses')];
      return [h('h2', {}, cohort.courses.title), h('p', {}, `${cohort.name}: ${money(cohort.fee)}`), form([
        field('Full name', 'name', { required: true, autocomplete: 'name' }), field('Email address', 'email', { type: 'email', required: true, autocomplete: 'email' }),
        field('WhatsApp number', 'whatsapp', { type: 'tel', required: true, minlength: 10, autocomplete: 'tel' }), field('Educational background', 'education', { required: true }),
        field('Current skill level', 'level', { options: ['Beginner', 'Intermediate', 'Advanced'] }),
        h('label', { class: 'check' }, h('input', { type: 'checkbox', required: true }), h('span', {}, 'I agree to the ', h('a', { href: '/legal.html', target: '_blank' }, 'privacy and enrolment terms'), ' and to being contacted about this course.'))
      ], 'Submit registration', async v => {
        const r = await q(db.rpc('register', { p_cohort: cohort.id, p_name: v.name, p_email: v.email, p_whatsapp: v.whatsapp, p_education: v.education, p_level: v.level }));
        sessionStorage.setItem('gn', JSON.stringify({ email: v.email, code: r.code })); location.href = '/success.html';
      })];
    });
  },
  success(main) {
    const s = session();
    const copy = h('button', { class: 'btn line', onclick: async () => { try { await navigator.clipboard.writeText(s.code); copy.textContent = 'Copied'; } catch { copy.textContent = 'Select the code and copy it'; } } }, 'Copy code');
    const successCheck = svg('svg', { class: 'success-check', viewBox: '0 0 40 40', focusable: 'false' });
    successCheck.append(svg('path', { d: 'M9 21l8 8 14-18' }));
    main.append(hero('Your registration is saved.', 'Keep your code. You will need it to check your status.', 'STEP 1 COMPLETE'), section(s
      ? [flowSteps(2), h('div', { class: 'card center narrow success-card' },
        h('span', { class: 'success-mark', 'aria-hidden': 'true' }, successCheck),
        h('p', {}, 'Your registration code'), h('div', { class: 'code' }, s.code), copy, h('p', {}, 'Save or screenshot it. We do not send it by email.'), h('a', { class: 'btn full', href: '/payment.html' }, 'Continue to payment'))]
      : h('div', { class: 'center' }, note('No recent registration found on this device.'), h('a', { class: 'btn', href: '/status.html' }, 'Check status'))));
  },
  payment(main) {
    const out = h('div', { class: 'narrow' }), s = session();
    main.append(hero('Review and pay.', 'Pay with the same email you registered with.', 'STEP 2 OF 3'), section(flowSteps(2), out));
    view(out, async () => {
      const r = s && await q(db.rpc('check_status', { p_email: s.email, p_code: s.code }));
      if (!r) return [note('Register first, or check your status with your email and code.'), h('a', { class: 'btn', href: '/status.html' }, 'Check status')];
      if (r.status !== 'pending' && r.status !== 'rejected') return [note('You have already sent your receipt.'), h('a', { class: 'btn', href: '/status.html' }, 'Check status')];
      return h('div', { class: 'card' }, h('h2', {}, r.course), h('div', { class: 'price' }, money(r.fee)), h('p', { class: 'registration-code-inline' }, `Your code: ${s.code}`),
        safeUrl(r.paystack_link) ? h('a', { class: 'btn full', href: r.paystack_link, target: '_blank', rel: 'noopener' }, 'Pay with Paystack') : note('The payment link is not ready. Please contact us.', 'bad'),
        h('a', { class: 'btn line full', href: '/status.html' }, 'I’ve paid: upload receipt'));
    });
  },
  status(main) {
    const out = h('div'), s = session() || {};
    const lookup = form([field('Email address', 'email', { type: 'email', required: true, value: s.email }), field('Registration code', 'code', { required: true, value: s.code })], 'Check status', v => show(v.email, v.code));
    main.append(hero('Payment status', 'Enter the email and code you registered with.'), section(flowSteps(3), h('div', { class: 'narrow' }, lookup, out)));
    async function show(email, code) {
      out.replaceChildren();
      const [r, set] = await Promise.all([q(db.rpc('check_status', { p_email: email, p_code: code })), settings()]);
      if (!r) throw new Error('No registration matches that email and code.');
      sessionStorage.setItem('gn', JSON.stringify({ email, code }));
      const chat = set.whatsapp_number && h('a', { class: 'btn line full', target: '_blank', rel: 'noopener', href: waLink(set.whatsapp_number, `Hello GeoNexis, I have paid. My registration code is ${code}`) }, 'I’ve paid: message us on WhatsApp');
      const box = h('div', { class: 'card' }, h('h2', {}, r.course), h('span', { class: 'badge ' + r.status }, { pending: 'Pending payment', submitted: 'Receipt submitted', approved: 'Approved', rejected: 'Rejected' }[r.status]));
      if (r.status === 'approved') box.append(h('p', {}, 'Your place is confirmed.'), safeUrl(r.whatsapp_link) ? h('a', { class: 'btn full', href: r.whatsapp_link, target: '_blank', rel: 'noopener' }, 'Join your course WhatsApp group') : note('The group link will be added soon.'));
      if (r.status === 'submitted') box.append(h('p', {}, 'We are checking your payment. Come back later. Please don’t pay again.'), chat || '');
      if (r.status === 'pending' || r.status === 'rejected') box.append(r.status === 'rejected' ? note(`Reason: ${r.reason || 'Please contact us.'}`, 'bad') : h('p', {}, 'Pay, then upload your receipt.'),
        safeUrl(r.paystack_link) && h('a', { class: 'btn full', href: r.paystack_link, target: '_blank', rel: 'noopener' }, 'Pay with Paystack') || '',
        form([field('Receipt (JPG, PNG or PDF, up to 5 MB)', 'file', { type: 'file', required: true, accept: 'image/jpeg,image/png,application/pdf' })], 'Upload receipt', async (v, el) => {
          const file = el.elements.file.files[0], ext = { 'image/jpeg': 'jpg', 'image/png': 'png', 'application/pdf': 'pdf' }[file.type];
          if (!ext || file.size > 5242880) throw new Error('Use a JPG, PNG or PDF no larger than 5 MB.');
          const path = `${r.upload_id}/${crypto.randomUUID()}.${ext}`;
          await q(db.storage.from('receipts').upload(path, file, { contentType: file.type }));
          if (!await q(db.rpc('submit_receipt', { p_email: email, p_code: code, p_path: path }))) throw new Error('Could not submit. Please try again.');
          await show(email, code);
        }), chat || '');
      out.replaceChildren(box);
    }
  },
  about(main) {
    const principles = [
      ['Foundation first', 'Build understanding of core concepts before progressing to advanced tools and applications.'],
      ['Practical learning', 'Connect knowledge with hands-on exercises, demonstrations and real-world applications.'],
      ['Technology integration', 'Explore how programming, AI, machine learning and automation relate to geospatial practice.'],
      ['Project development', 'Apply learning through projects that turn ideas into tangible outputs.'],
      ['Independent thinking', 'Make space for curiosity, critical thinking, experimentation and self-directed research.'],
      ['Continuous development', 'Build adaptability and the habit of learning as technology evolves.']
    ];
    const values = [
      ['Innovation', 'Encourage creativity, experimentation and new ideas.'],
      ['Knowledge', 'Promote continuous learning and technical understanding.'],
      ['Accessibility', 'Encourage broader access to technological education.'],
      ['Collaboration', 'Support shared learning and collective progress.'],
      ['Practical excellence', 'Connect concepts with meaningful applications.'],
      ['Integrity', 'Take responsible, ethical and professional approaches.']
    ];
    const projectAreas = [
      'Coordinate transformation and geodetic applications',
      'Automated GIS mapping and spatial analysis',
      'Web-based geospatial platforms',
      'Mobile applications for field data collection',
      'Spatial visualisation dashboards',
      'AI-assisted geospatial applications',
      'Surveying workflow automation',
      'Open-source geospatial tools'
    ];
    main.append(
      hero('Building knowledge. Developing innovators.', 'A technology-driven learning and innovation initiative for Surveying, Geospatial Science and related fields.', 'ABOUT GEONEXIS'),
      section(h('div', { class: 'split even about-lead' },
        h('div', {},
          h('p', { class: 'home-kicker' }, 'OUR PURPOSE'),
          h('h2', {}, 'Beyond using technology. Understand it, shape it and create with it.'),
          h('p', {}, 'GeoNexis Academy responds to the changing needs of geospatial practice and the growing value of combining disciplinary knowledge with modern technical skills.'),
          h('p', {}, 'We bring learning, experimentation, collaboration and innovation together so people can build practical knowledge and explore solutions to challenges in their professional environment.')
        ),
        h('img', { class: 'banner', src: '/assets/images/rs.jpg', alt: 'Satellite view of agricultural land', loading: 'lazy', decoding: 'async' })
      )),
      section(h('div', { class: 'about-vision-mission' },
        h('article', {},
          h('p', { class: 'home-kicker' }, 'OUR VISION'),
          h('h2', {}, 'A technologically empowered geospatial profession.'),
          h('p', {}, 'Contribute to Surveying and Geospatial Science by developing professionals able to drive innovation, develop solutions and shape the industry.')
        ),
        h('article', {},
          h('p', { class: 'home-kicker' }, 'OUR MISSION'),
          h('h2', {}, 'Make technological learning practical and forward-looking.'),
          h('p', {}, 'Bridge geospatial knowledge with programming and emerging technologies; encourage practical projects, research, collaboration and accessible learning.')
        )
      )),
      section(h('div', { class: 'about-philosophy' },
        h('p', { class: 'eye' }, 'OUR CORE PHILOSOPHY'),
        h('h2', {}, 'Beyond being consumers of technology, we should become creators of it.')
      )),
      section(h('div', { class: 'programme-heading' },
        h('p', { class: 'home-kicker' }, 'HOW WE LEARN'),
        h('h2', {}, 'From foundations to independent creation.'),
        h('p', {}, 'Our approach is designed to help learners understand core ideas, apply them through practice and build confidence to develop solutions.')
      ), h('div', { class: 'learning-principles' }, principles.map(([title, description], index) =>
        h('article', { class: 'learning-principle' },
          h('span', { class: 'programme-number' }, String(index + 1).padStart(2, '0')),
          h('h3', {}, title),
          h('p', {}, description)
        )))),
      section(h('div', { class: 'split even about-work' },
        h('div', {},
          h('p', { class: 'home-kicker' }, 'INNOVATION AND RESEARCH'),
          h('h2', {}, 'Ideas into solutions. Knowledge into innovation.'),
          h('p', {}, 'We encourage exploration of applications, systems and methods that respond to challenges in Surveying, Geospatial Science and related fields.'),
          h('ul', { class: 'topic-list' }, ['GeoAI and spatial decision-making', 'Geospatial software and mapping systems', 'Surveying and spatial-process automation', 'Web and mobile GIS', 'Open-source technologies', 'Research into emerging technologies'].map(item => h('li', {}, item)))
        ),
        h('div', { class: 'about-project-panel' },
          h('p', { class: 'home-kicker' }, 'PROJECTS AND DEVELOPMENT'),
          h('h2', {}, 'Turn learning into practical work.'),
          h('p', {}, 'Projects can move from an initial idea through research and prototypes towards functional solutions.'),
          h('ul', { class: 'topic-list' }, projectAreas.map(item => h('li', {}, item)))
        )
      )),
      section(h('div', { class: 'programme-heading' },
        h('p', { class: 'home-kicker' }, 'WHAT GUIDES US'),
        h('h2', {}, 'Values for learning and creating together.')
      ), h('div', { class: 'value-grid' }, values.map(([title, description], index) =>
        h('article', { class: 'value-item' },
          h('span', { class: 'programme-number' }, String(index + 1).padStart(2, '0')),
          h('h3', {}, title),
          h('p', {}, description)
        )))),
      section(h('div', { class: 'about-community' },
        h('p', { class: 'home-kicker' }, 'COMMUNITY AND KNOWLEDGE'),
        h('h2', {}, 'Grow together. Build together. Innovate together.'),
        h('p', {}, 'GeoNexis Academy seeks to bring learners and professionals together to share knowledge, collaborate on projects and explore emerging technologies.'),
        h('p', {}, 'A resource library and community activities are part of the broader vision; follow the course catalogue and contact us for current learning information.'),
        h('div', { class: 'row' }, h('a', { class: 'btn', href: '/courses.html' }, 'Explore learning areas'), h('a', { class: 'btn line', href: '/faq.html' }, 'Contact the academy'))
      ))
    );
  },
  blog(main) {
    const out = h('div', { class: 'blog-content' });
    const slug = param('p');
    main.append(hero('Ideas, guides and geospatial stories.', 'Updates and practical insights from GeoNexis Academy.', 'THE GEONEXIS BLOG'), section(out));
    view(out, async () => {
      const posts = await q(db.from('blog_posts').select('*').eq('status', 'published').order('published_at', { ascending: false }));
      if (slug) {
        const post = posts.find(item => item.slug === slug);
        if (!post) return h('div', { class: 'card center' }, h('h2', {}, 'Article not found'), h('a', { class: 'btn', href: '/blog.html' }, 'Back to the blog'));
        document.title = `${post.title} | GeoNexis Academy`;
        return h('article', { class: 'blog-article' },
          h('a', { class: 'blog-back-link', href: '/blog.html' }, 'Back to all articles'),
          h('p', { class: 'home-kicker' }, post.author || 'GeoNexis Academy'),
          h('h2', {}, post.title),
          h('p', { class: 'blog-date' }, date(post.published_at)),
          safeUrl(post.image_url) && h('img', { class: 'blog-cover', src: post.image_url, alt: '', loading: 'lazy', decoding: 'async' }),
          h('div', { class: 'blog-body pre' }, post.body)
        );
      }
      document.title = 'Blog | GeoNexis Academy';
      if (!posts.length) return h('div', { class: 'card center' }, h('h2', {}, 'New articles are on the way.'), h('p', {}, 'Check back soon for updates from GeoNexis Academy.'));
      return h('div', { class: 'blog-grid' }, posts.map(post =>
        h('article', { class: 'blog-card card' },
          safeUrl(post.image_url) && h('img', { class: 'blog-card-image', src: post.image_url, alt: '', loading: 'lazy', decoding: 'async' }),
          h('p', { class: 'home-kicker' }, post.author || 'GeoNexis Academy'),
          h('h2', {}, h('a', { href: `/blog.html?p=${encodeURIComponent(post.slug)}` }, post.title)),
          h('p', { class: 'blog-date' }, date(post.published_at)),
          h('p', {}, post.excerpt || ''),
          h('a', { class: 'blog-read-link', href: `/blog.html?p=${encodeURIComponent(post.slug)}` }, 'Read article')
        )));
    });
  },
  faq(main) {
    const groups = [
      ['About and learning', [
        ['What is GeoNexis Academy?', 'A technology-driven learning and innovation initiative focused on Surveying, Geospatial Science, GIS, Geodesy, programming and related technologies.'],
        ['Who can take part?', 'The learning areas are intended for students, graduates, professionals, researchers and others interested in geospatial science and technology.'],
        ['Do I need programming experience?', 'Requirements vary by course. Check the current course page for its level and stated prerequisites; contact us if you are unsure.'],
        ['Are courses suitable for people outside surveying?', 'Some learning areas, especially programming, automation and AI, may be relevant to people in other disciplines. Check the requirements for the specific course.'],
        ['Are courses online or in person?', 'Delivery details depend on the programme. Confirm the format and schedule shown for a specific course before registering.'],
        ['Will I receive a certificate?', 'Certificate eligibility and completion requirements are not specified for every course on this site. Please confirm with the academy before enrolling if this matters to you.']
      ]],
      ['Courses and registration', [
        ['How do I register?', 'Choose a course that is open for registration, select an available cohort and submit the registration form. Keep the registration code shown after submission.'],
        ['Can I register for more than one course?', 'Registration is handled per course and cohort. Check each course’s availability and requirements before submitting another registration.'],
        ['What happens after I register?', 'Use the registration code to continue to payment and to check your registration status. Keep the same email address and code for the status lookup.'],
        ['Can I join after a course has started?', 'Availability for late registration depends on the course. Contact the academy to ask about a specific cohort.'],
        ['What equipment or software do I need?', 'Requirements vary by course. Review the course details and confirm any software or equipment requirements before enrolling.']
      ]],
      ['Payments and support', [
        ['How do I pay?', 'Use the Paystack payment link shown for your registration. Confirm the amount and payment details before completing payment.'],
        ['I have paid. How do I submit proof?', 'Open Check status with your registered email and code, then upload a JPG, PNG or PDF receipt within the stated size limit.'],
        ['Does uploading a receipt confirm my place?', 'No. The academy reviews submitted receipts. The course WhatsApp link is available only after payment approval.'],
        ['My receipt is being reviewed. Should I pay again?', 'No. Check your status later or contact the academy if you need help.'],
        ['Where can I read the refund policy?', 'The refund page currently contains draft content and is not a finalized policy. Contact the academy for confirmed terms before making payment.'],
        ['Can I ask about partnerships or research?', 'Yes. Use the contact form and include a brief description of your enquiry or proposed collaboration.']
      ]]
    ];
    const faqContent = h('div', { class: 'faq-groups' }, groups.map(([title, items]) =>
      h('section', { class: 'faq-group' }, h('h2', {}, title),
        items.map(([question, answer]) => h('details', {}, h('summary', {}, question), h('p', {}, answer)))
      )));
    const contactForm = form([
      h('h3', {}, 'Contact the academy'),
      field('Your name', 'name', { required: true, autocomplete: 'name' }),
      field('Email address', 'email', { type: 'email', required: true, autocomplete: 'email' }),
      field('Message', 'body', { type: 'textarea', required: true, maxlength: 2000 })
    ], 'Continue to WhatsApp', async (values, el) => {
      const whatsappWindow = window.open('about:blank', '_blank');
      if (!whatsappWindow) throw new Error('Allow pop-ups for this site to continue to WhatsApp.');
      whatsappWindow.opener = null;
      try {
        const contact = await settings();
        if (String(contact.whatsapp_number || '').replace(/\D/g, '').length < 10) {
          throw new Error('WhatsApp contact details are not available. Please contact the academy by email.');
        }
        await q(db.from('messages').insert(values));
        const messageText = `Hello GeoNexis Academy,\n\nName: ${values.name}\nEmail: ${values.email}\n\n${values.body}`;
        whatsappWindow.location.href = waLink(contact.whatsapp_number, messageText);
        el.reset();
        return 'Your message is ready in WhatsApp. Press Send there to contact the academy.';
      } catch (error) {
        whatsappWindow.close();
        throw error;
      }
    });
    main.append(
      hero('Questions, course enquiries and collaboration.', 'Find answers about the current registration flow, or send GeoNexis Academy a message.', 'FAQ AND CONTACT'),
      section(h('div', { class: 'faq-layout' }, faqContent,
        h('aside', { class: 'contact-card' },
          h('p', { class: 'home-kicker' }, 'GET IN TOUCH'),
          h('h2', {}, 'Let’s build knowledge together.'),
          h('p', {}, 'For course questions, partnerships, research or general enquiries, send us a message.'),
          contactForm
        )
      ))
    );
  },
  legal(main) {
    const items = [
      ['Privacy notice', 'The site uses information submitted in course registrations, waitlist entries and contact messages to administer those requests. Registration records include the details entered in the form; payment receipts are uploaded for review. The full privacy policy still needs to document retention periods, data-rights requests, service providers, and any cookies or analytics before it can be treated as final.'],
      ['Enrolment terms', 'A place is confirmed only after payment is verified and approved. Course-specific delivery, participation and completion details should be confirmed on the relevant course page or with the academy before registering.'],
      ['Refund policy', 'Refund terms and processing timeframes have not been finalized on this site. Contact the academy to request the current written terms before making a payment.']
    ];
    main.append(
      hero('Privacy, enrolment and refunds.', 'Important information about using the GeoNexis Academy website and registering for a course.', 'POLICIES'),
      section(h('div', { class: 'legal-content' },
        items.map(([title, description], index) => h('article', { class: 'legal-item' },
          h('span', { class: 'programme-number' }, String(index + 1).padStart(2, '0')),
          h('h2', {}, title),
          h('p', {}, description)
        )),
        h('a', { class: 'btn line', href: '/faq.html' }, 'Ask us about a policy')
      ))
    );
  },
  notfound(main) { main.append(hero('Page not found.'), section(h('a', { class: 'btn', href: '/index.html' }, 'Go home'))); }
};

createPageLoader();
const main = shell();
if (!configured) main.append(note('Setup needed: add your Supabase URL and key in js/config.js.', 'bad banner-note'));
pages[document.body.dataset.page]?.(main);
if (document.body.dataset.page !== 'home' && !document.body.classList.contains('admin') && !document.body.classList.contains('login')) publicPageMotion();
window.requestAnimationFrame(() => dismissPageLoader());
