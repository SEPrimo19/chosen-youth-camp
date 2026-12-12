// Gallery: perspective tilt + glare on pointer devices, accessible lightbox.

export function initGallery({ reduceMotion }) {
  const cards = [...document.querySelectorAll('.g-card')];
  if (!cards.length) return;

  // --- Tilt (fine pointers only; touch devices get a gentle CSS float) -------
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  if (finePointer && !reduceMotion) {
    for (const card of cards) {
      const inner = card.querySelector('.g-card__tilt');
      let rect = null;
      let raf = 0;
      let px = 0.5;
      let py = 0.5;
      const apply = () => {
        raf = 0;
        inner.style.setProperty('--ry', `${((px - 0.5) * 16).toFixed(2)}deg`);
        inner.style.setProperty('--rx', `${((0.5 - py) * 12).toFixed(2)}deg`);
        inner.style.setProperty('--gx', `${(px * 100).toFixed(1)}%`);
        inner.style.setProperty('--gy', `${(py * 100).toFixed(1)}%`);
      };
      card.addEventListener('pointerenter', () => {
        rect = card.getBoundingClientRect();
        card.classList.add('is-tilting');
      });
      card.addEventListener('pointermove', (e) => {
        if (!rect) rect = card.getBoundingClientRect();
        px = (e.clientX - rect.left) / rect.width;
        py = (e.clientY - rect.top) / rect.height;
        if (!raf) raf = requestAnimationFrame(apply);
      });
      card.addEventListener('pointerleave', () => {
        rect = null;
        card.classList.remove('is-tilting');
        px = py = 0.5;
        if (!raf) raf = requestAnimationFrame(apply);
      });
    }
  }

  // --- Lightbox ---------------------------------------------------------------
  const lightbox = getLightbox();
  if (!lightbox) return;
  const items = cards.map((c) => {
    const trigger = c.querySelector('.g-card__open');
    const thumb = c.querySelector('img');
    return {
      trigger,
      src: trigger.dataset.full,
      w: trigger.dataset.w,
      h: trigger.dataset.h,
      alt: thumb.alt,
      caption: c.querySelector('figcaption')?.textContent.trim() || ''
    };
  });
  items.forEach((it, i) =>
    it.trigger.addEventListener('click', (e) => {
      e.preventDefault();
      lightbox.open(items, i);
    })
  );
}

// ---------------------------------------------------------------------------
// Shared accessible lightbox (native modal <dialog>): used by the gallery and
// the highlights carousel. items: [{ src, w, h, alt, caption }]
// ---------------------------------------------------------------------------
let lightboxApi = null;

export function getLightbox() {
  if (lightboxApi) return lightboxApi;
  const dialog = document.getElementById('lightbox');
  if (!dialog) return null;
  const img = dialog.querySelector('.lightbox__img');
  const caption = dialog.querySelector('.lightbox__caption');
  const btnClose = dialog.querySelector('.lightbox__close');
  const btnPrev = dialog.querySelector('.lightbox__prev');
  const btnNext = dialog.querySelector('.lightbox__next');
  const counter = dialog.querySelector('.lightbox__count');
  let items = [];
  let index = 0;
  let opener = null;

  function show(i) {
    index = (i + items.length) % items.length;
    const it = items[index];
    img.src = it.src;
    img.width = it.w;
    img.height = it.h;
    img.alt = it.alt;
    caption.textContent = it.caption;
    counter.textContent = `${index + 1} / ${items.length}`;
    const single = items.length < 2;
    btnPrev.hidden = single;
    btnNext.hidden = single;
  }

  function open(list, i) {
    items = list;
    opener = document.activeElement;
    show(i);
    if (typeof dialog.showModal === 'function') dialog.showModal();
    else dialog.setAttribute('open', '');
    document.documentElement.classList.add('lightbox-open');
    btnClose.focus();
  }

  function close() {
    if (typeof dialog.close === 'function' && dialog.open) dialog.close();
    else dialog.removeAttribute('open');
  }

  dialog.addEventListener('close', () => {
    document.documentElement.classList.remove('lightbox-open');
    if (opener && typeof opener.focus === 'function') opener.focus({ preventScroll: true });
  });

  btnClose.addEventListener('click', close);
  btnPrev.addEventListener('click', () => show(index - 1));
  btnNext.addEventListener('click', () => show(index + 1));

  // Click on the backdrop (outside the content) closes
  dialog.addEventListener('click', (e) => {
    if (e.target === dialog) close();
  });

  dialog.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      close();
    } else if (e.key === 'ArrowLeft') {
      show(index - 1);
    } else if (e.key === 'ArrowRight') {
      show(index + 1);
    } else if (e.key === 'Tab') {
      // Focus trap (native modal <dialog> also makes the page inert)
      const f = [...dialog.querySelectorAll('button:not([disabled]):not([hidden])')];
      const first = f[0];
      const last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }
  });

  lightboxApi = { open, close };
  return lightboxApi;
}
