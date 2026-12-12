import '@fontsource/big-shoulders-display/latin-700';
import '@fontsource/big-shoulders-display/latin-900';
import '@fontsource/outfit/latin-400';
import '@fontsource/outfit/latin-600';
import '@fontsource/outfit/latin-700';
import '@fontsource/crimson-pro/latin-400-italic';
import './styles.css';

import { CONTACT } from './config.js';
import { nowOffsetFromSearch } from './time.js';
import { initCountdown } from './countdown.js';
import { initProgram } from './program.js';
import { initGallery } from './gallery.js';
import { initHighlights } from './highlights.js';

const root = document.documentElement;
root.classList.add('js');
const reduceMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
const reduceMotion = reduceMotionQuery.matches;

// Testing hook: ?now=2026-12-22T09:00:00+08:00 pretends the clock is at that time (and keeps ticking).
const offset = nowOffsetFromSearch(location.search);
const now = () => Date.now() + offset;
if (offset) root.dataset.mockNow = new Date(now()).toISOString();

// ---------------------------------------------------------------------------
// Content first: countdown, program, gallery, contact, nav, reveals
// ---------------------------------------------------------------------------
const countdown = initCountdown({ now, reduceMotion });
const program = initProgram({ now });
initGallery({ reduceMotion });
initHighlights({ reduceMotion });
renderContact();
initNav();
initReveals();

// One clock drives the countdown (every second) and the program (every 15 s)
let lastProgramTick = 0;
function tick() {
  countdown.tick();
  const t = Date.now();
  if (t - lastProgramTick > 15000) {
    lastProgramTick = t;
    program.tick();
  }
  setTimeout(tick, 1000 - (now() % 1000) + 5);
}
tick();
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) {
    lastProgramTick = 0;
    countdown.tick();
  }
});

// ---------------------------------------------------------------------------
// 3D scene: lazy-loaded after first paint so text + countdown show instantly
// ---------------------------------------------------------------------------
function loadScene() {
  import('./scene.js')
    .then((m) => m.startScene({ reduceMotion }))
    .catch((err) => {
      console.warn('3D scene unavailable, using CSS sky.', err);
      root.classList.add('no-webgl');
    });
}
const idle = window.requestIdleCallback || ((cb) => setTimeout(cb, 200));
if (document.readyState === 'complete') idle(loadScene, { timeout: 1500 });
else window.addEventListener('load', () => idle(loadScene, { timeout: 1500 }), { once: true });

// ---------------------------------------------------------------------------
function initNav() {
  const nav = document.querySelector('.site-nav');
  const toggle = document.querySelector('.nav-toggle');
  const menu = document.getElementById('nav-menu');
  if (!nav || !toggle || !menu) return;

  const setOpen = (open) => {
    toggle.setAttribute('aria-expanded', String(open));
    nav.classList.toggle('is-open', open);
  };
  toggle.addEventListener('click', () => setOpen(toggle.getAttribute('aria-expanded') !== 'true'));
  menu.addEventListener('click', (e) => {
    if (e.target.closest('a')) setOpen(false);
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && nav.classList.contains('is-open')) {
      setOpen(false);
      toggle.focus();
    }
  });
  document.addEventListener('click', (e) => {
    if (nav.classList.contains('is-open') && !nav.contains(e.target)) setOpen(false);
  });

  // Compact/solid nav after leaving the top; mark active section
  const onScroll = () => nav.classList.toggle('is-scrolled', window.scrollY > 24);
  onScroll();
  window.addEventListener('scroll', onScroll, { passive: true });

  const links = new Map([...menu.querySelectorAll('a[href^="#"]')].map((a) => [a.getAttribute('href').slice(1), a]));
  const io = new IntersectionObserver(
    (entries) => {
      for (const en of entries) {
        if (!en.isIntersecting) continue;
        links.forEach((a) => a.removeAttribute('aria-current'));
        links.get(en.target.id)?.setAttribute('aria-current', 'true');
      }
    },
    { rootMargin: '-45% 0px -50% 0px' }
  );
  links.forEach((_, id) => {
    const s = document.getElementById(id);
    if (s) io.observe(s);
  });
}

function initReveals() {
  const els = document.querySelectorAll('[data-reveal]');
  if (!('IntersectionObserver' in window) || reduceMotion) {
    els.forEach((e) => e.classList.add('is-visible'));
    return;
  }
  // Stagger siblings inside each group
  document.querySelectorAll('[data-reveal-group]').forEach((g) => {
    g.querySelectorAll(':scope > [data-reveal]').forEach((c, i) => c.style.setProperty('--i', i));
  });
  const io = new IntersectionObserver(
    (entries) => {
      for (const en of entries) {
        if (en.isIntersecting) {
          en.target.classList.add('is-visible');
          io.unobserve(en.target);
        }
      }
    },
    { rootMargin: '0px 0px -8% 0px', threshold: 0.08 }
  );
  els.forEach((e) => io.observe(e));
}

function renderContact() {
  const box = document.getElementById('join-actions');
  if (!box) return;
  const safeUrl = (u) => {
    try {
      const url = new URL(u, location.href);
      return url.protocol === 'https:' || url.protocol === 'http:' ? url.href : '';
    } catch {
      return '';
    }
  };
  const clean = (v) => (typeof v === 'string' ? v.trim() : '');
  const phone = clean(CONTACT.phone);
  const telHref = phone.replace(/[^\d+]/g, '');
  const buttons = [];
  const button = (href, label, cls = 'btn btn--ghost', external = false) => {
    const a = document.createElement('a');
    a.className = cls;
    a.href = href;
    a.textContent = label;
    if (external) {
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
    }
    return a;
  };
  const reg = safeUrl(clean(CONTACT.registerUrl));
  const msg = safeUrl(clean(CONTACT.messengerUrl));
  const fb = safeUrl(clean(CONTACT.facebookUrl));
  if (reg && clean(CONTACT.registerUrl)) buttons.push(button(reg, 'Register now', 'btn btn--gold', true));
  if (msg && clean(CONTACT.messengerUrl)) buttons.push(button(msg, 'Message us on Messenger', 'btn btn--ghost', true));
  if (telHref) {
    buttons.push(button(`tel:${telHref}`, `Call ${phone}`));
    buttons.push(button(`sms:${telHref}`, `Text ${phone}`));
  }
  if (fb && clean(CONTACT.facebookUrl)) buttons.push(button(fb, 'Facebook page', 'btn btn--ghost', true));

  const note = clean(CONTACT.note);
  const noteEl = document.getElementById('join-note');
  if (note && noteEl) {
    noteEl.textContent = note;
    noteEl.hidden = false;
  }
  const fallback = document.getElementById('join-fallback');
  if (buttons.length) {
    box.replaceChildren(...buttons);
    box.hidden = false;
    if (fallback) fallback.hidden = true;
  } else {
    box.hidden = true;
    if (fallback) fallback.hidden = false;
  }
}
