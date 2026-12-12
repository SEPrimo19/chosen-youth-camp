// "Youth highlights": swipeable 3D coverflow (native scroll-snap + CSS 3D),
// a simple grid with reduced motion. Photos open in the shared lightbox.
import { HIGHLIGHTS } from './data/highlights.js';
import { getLightbox } from './gallery.js';

const IMG = (file, w) => `/images/highlights/${file}-${w}.webp`;

function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
}

export function initHighlights({ reduceMotion }) {
  const root = document.getElementById('highlights-app');
  if (!root || !HIGHLIGHTS.length) return;

  const viewport = el('div', 'hl__viewport');
  const track = el('ul', 'hl__track');
  track.setAttribute('aria-label', 'Highlight photos');

  const cards = HIGHLIGHTS.map((h, i) => {
    const li = el('li', 'hl-card');
    const btn = el('button', 'hl-card__btn');
    btn.type = 'button';
    btn.setAttribute('aria-label', `${h.caption} (${h.tag}) — open photo ${i + 1} of ${HIGHLIGHTS.length}`);
    const inner = el('span', 'hl-card__inner');
    const img = document.createElement('img');
    img.src = IMG(h.file, 600);
    img.srcset = `${IMG(h.file, 600)} 600w, ${IMG(h.file, 1000)} 1000w`;
    img.sizes = '(min-width: 960px) 420px, 80vw';
    img.width = 600;
    img.height = Math.round((600 * h.h) / h.w);
    img.loading = 'lazy';
    img.decoding = 'async';
    img.alt = h.alt;
    const tag = el('span', `hl-card__tag hl-card__tag--${h.tag.toLowerCase()}`, h.tag);
    const cap = el('span', 'hl-card__cap', h.caption);
    inner.append(img, el('span', 'hl-card__shade'), el('span', 'hl-card__glare'), tag, cap);
    btn.append(inner);
    li.append(btn);
    track.append(li);
    return { li, btn, inner };
  });
  viewport.append(track);

  const controls = el('div', 'hl__controls');
  const prev = el('button', 'hl__nav hl__nav--prev');
  prev.type = 'button';
  prev.setAttribute('aria-label', 'Previous highlight');
  prev.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m15 5-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const next = el('button', 'hl__nav hl__nav--next');
  next.type = 'button';
  next.setAttribute('aria-label', 'Next highlight');
  next.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 5 7 7-7 7" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const count = el('span', 'hl__count');
  count.setAttribute('aria-hidden', 'true');
  const dots = el('span', 'hl__dots');
  dots.setAttribute('aria-hidden', 'true');
  const dotEls = HIGHLIGHTS.map(() => dots.appendChild(el('i')));
  controls.append(prev, dots, count, next);

  root.replaceChildren(viewport, controls);
  root.classList.toggle('hl--grid', reduceMotion);

  // Lightbox
  const lightbox = getLightbox();
  const items = HIGHLIGHTS.map((h) => ({ src: IMG(h.file, 1000), w: h.w, h: h.h, alt: h.alt, caption: `${h.caption} · ${h.tag}` }));
  cards.forEach((c, i) => c.btn.addEventListener('click', () => lightbox?.open(items, i)));

  if (reduceMotion) return; // simple grid: no coverflow

  // --- Coverflow -------------------------------------------------------------
  let centers = [];
  let cardW = 1;
  let current = 0;
  let target = null; // index we are smooth-scrolling to
  let raf = 0;

  function measure() {
    // offsetLeft/offsetWidth are read only on resize, never per frame
    cardW = cards[0].li.offsetWidth || 1;
    centers = cards.map((c) => c.li.offsetLeft + c.li.offsetWidth / 2);
    update();
  }

  function update() {
    raf = 0;
    const mid = track.scrollLeft + track.clientWidth / 2;
    let best = 0;
    let bestDist = Infinity;
    cards.forEach((c, i) => {
      const d = (centers[i] - mid) / cardW;
      const ad = Math.abs(d);
      if (ad < bestDist) {
        bestDist = ad;
        best = i;
      }
      const cl = Math.max(-1.6, Math.min(1.6, d));
      const s = c.inner.style;
      s.setProperty('--ry', `${(-cl * 32).toFixed(2)}deg`);
      s.setProperty('--tz', `${(-Math.min(ad, 2.2) * 110).toFixed(1)}px`);
      s.setProperty('--sc', (1 - Math.min(ad, 2) * 0.07).toFixed(3));
      // pull neighbours in a little so they peek in from the sides (coverflow)
      s.setProperty('--tx', `${(-cl * cardW * 0.16).toFixed(1)}px`);
      s.setProperty('--dim', Math.min(ad * 0.38, 0.6).toFixed(3));
      s.setProperty('--gx', `${(50 - cl * 40).toFixed(1)}%`);
      c.li.style.zIndex = String(100 - Math.round(ad * 10));
    });
    if (best === target) target = null;
    if (best !== current || !count.textContent) {
      current = best;
      count.textContent = `${best + 1} / ${cards.length}`;
      cards.forEach((c, i) => c.li.classList.toggle('is-center', i === best));
      dotEls.forEach((d, i) => d.classList.toggle('on', i === best));
      prev.disabled = best === 0;
      next.disabled = best === cards.length - 1;
    }
  }

  const schedule = () => {
    if (!raf) raf = requestAnimationFrame(update);
  };

  function goTo(i, focus = false) {
    const idx = Math.max(0, Math.min(cards.length - 1, i));
    target = idx === current ? null : idx;
    track.scrollTo({ left: centers[idx] - track.clientWidth / 2, behavior: 'smooth' });
    if (focus) cards[idx].btn.focus({ preventScroll: true });
  }

  track.addEventListener('scroll', schedule, { passive: true });
  window.addEventListener('resize', measure, { passive: true });
  prev.addEventListener('click', () => goTo((target ?? current) - 1));
  next.addEventListener('click', () => goTo((target ?? current) + 1));
  track.addEventListener('keydown', (e) => {
    const i = cards.findIndex((c) => c.btn === document.activeElement);
    if (i < 0) return;
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      e.preventDefault();
      goTo(i + (e.key === 'ArrowRight' ? 1 : -1), true);
    } else if (e.key === 'Home' || e.key === 'End') {
      e.preventDefault();
      goTo(e.key === 'Home' ? 0 : cards.length - 1, true);
    }
  });
  // Tabbing onto a card brings it to the centre
  cards.forEach((c, i) => c.btn.addEventListener('focus', () => i !== current && goTo(i)));

  // Measure when the section is about to appear (layout is final by then)
  const io = new IntersectionObserver(
    (entries) => {
      if (entries.some((en) => en.isIntersecting)) {
        measure();
        // Start on the 2nd photo so a neighbour shows on each side
        if (track.scrollLeft === 0 && cards.length > 2) track.scrollLeft = centers[1] - track.clientWidth / 2;
        io.disconnect();
      }
    },
    { rootMargin: '400px 0px' }
  );
  io.observe(root);
  measure();
}
