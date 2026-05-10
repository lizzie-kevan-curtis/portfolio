// Lizzie Kevan Curtis — Illustration page lightbox.
// Click a thumbnail to open a fullscreen view; navigate with prev/next
// or arrow keys; dismiss via close button, click outside, or Esc.

(function () {
  'use strict';

  const grids = Array.from(document.querySelectorAll('.ill-grid'));
  const lb    = document.getElementById('ill-lightbox');
  if (!grids.length || !lb) return;

  // Soft load-in for thumbnails. Mark each img loaded as soon as it
  // resolves; cached images are flagged synchronously via .complete.
  // Stagger the reveal slightly by index for a gentle ripple.
  Array.from(document.querySelectorAll('.ill-thumb img')).forEach((img, i) => {
    const reveal = () => {
      img.style.transitionDelay = Math.min(i * 35, 320) + 'ms';
      img.classList.add('is-loaded');
    };
    if (img.complete && img.naturalWidth) {
      // Already in cache — reveal on next frame so the transition still runs.
      requestAnimationFrame(reveal);
    } else {
      img.addEventListener('load',  reveal, { once: true });
      img.addEventListener('error', reveal, { once: true });
    }
  });

  const imgEl  = lb.querySelector('[data-ill-img]');
  const capEl  = lb.querySelector('[data-ill-caption]');
  const figEl  = lb.querySelector('[data-ill-figure]');
  const btnClose = lb.querySelector('[data-ill-close]');
  const btnPrev  = lb.querySelector('[data-ill-prev]');
  const btnNext  = lb.querySelector('[data-ill-next]');

  // Build a slide list per grid so the lightbox cycles only within
  // the group the user opened from (Portraits stays in Portraits,
  // Cats stays in Cats). Each thumbnail's data-ill-index is its
  // position in the flat list across all grids; we map that back to
  // the grid it belongs to so prev/next wrap inside that group only.
  const itemEls = grids.flatMap((g) => Array.from(g.querySelectorAll('.ill-item')));
  const items = itemEls.map((li) => {
    const img = li.querySelector('img');
    const cap = li.querySelector('.ill-caption');
    return {
      src: img ? img.getAttribute('src') : '',
      alt: img ? img.getAttribute('alt') || '' : '',
      caption: cap ? cap.textContent.trim() : '',
    };
  });

  // Compute [start, end) range of flat indices for each grid.
  const groupRanges = (() => {
    const ranges = [];
    let offset = 0;
    for (const g of grids) {
      const n = g.querySelectorAll('.ill-item').length;
      ranges.push([offset, offset + n]);
      offset += n;
    }
    return ranges;
  })();

  function rangeFor(i) {
    for (const r of groupRanges) {
      if (i >= r[0] && i < r[1]) return r;
    }
    return [0, items.length];
  }

  let current = 0;
  let lastFocus = null;

  // Background regions to hide from assistive tech and keyboard while the
  // lightbox is open. Excludes the lightbox itself.
  const inertTargets = [
    document.querySelector('.site-header'),
    document.querySelector('main'),
    document.querySelector('.site-footer'),
  ].filter(Boolean);

  // Focusable controls inside the dialog, in tab order.
  const dialogFocusables = [btnPrev, btnNext, btnClose];

  function show(i) {
    if (!items.length) return;
    // Pick the group from the requested index when it's a direct jump
    // (e.g. a thumbnail click); for prev/next (i = current ± 1) this
    // still resolves to the active group because i sits next to current.
    const ref = (i === current - 1 || i === current + 1) ? current : i;
    const [start, end] = rangeFor(ref);
    const len = end - start;
    // Wrap within the active group.
    const local = (((i - start) % len) + len) % len;
    current = start + local;
    const item = items[current];
    imgEl.src = item.src;
    imgEl.alt = item.alt;
    capEl.textContent = item.caption;
    // Keep the dialog's accessible name in sync with the active image.
    lb.setAttribute('aria-label', item.caption || 'Illustration viewer');
  }

  function open(i, fromEl) {
    lastFocus = fromEl || document.activeElement;
    show(i);
    lb.hidden = false;
    document.body.classList.add('ill-lb-open');
    inertTargets.forEach((el) => {
      el.setAttribute('inert', '');
      el.setAttribute('aria-hidden', 'true');
    });
    // Defer focus so the dialog is in the DOM tree.
    requestAnimationFrame(() => btnClose.focus());
  }

  function close() {
    lb.hidden = true;
    document.body.classList.remove('ill-lb-open');
    inertTargets.forEach((el) => {
      el.removeAttribute('inert');
      el.removeAttribute('aria-hidden');
    });
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }

  // Thumbnail clicks (delegated across all grids)
  document.addEventListener('click', (e) => {
    const btn = e.target.closest('.ill-thumb');
    if (!btn) return;
    if (!grids.some((g) => g.contains(btn))) return;
    const idx = parseInt(btn.getAttribute('data-ill-index'), 10) || 0;
    open(idx, btn);
  });

  // Lightbox controls
  btnClose.addEventListener('click', close);
  btnPrev.addEventListener('click', () => show(current - 1));
  btnNext.addEventListener('click', () => show(current + 1));

  // Click outside the figure (i.e. on the dim overlay) to dismiss.
  lb.addEventListener('click', (e) => {
    if (e.target === lb) close();
  });

  // Keyboard: Esc to close, arrows to navigate, Tab/Shift+Tab trapped
  // within the dialog's controls. Only active while open.
  document.addEventListener('keydown', (e) => {
    if (lb.hidden) return;
    if (e.key === 'Escape')          { e.preventDefault(); close(); }
    else if (e.key === 'ArrowLeft')  { e.preventDefault(); show(current - 1); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); show(current + 1); }
    else if (e.key === 'Tab') {
      const i = dialogFocusables.indexOf(document.activeElement);
      if (e.shiftKey) {
        if (i <= 0) { e.preventDefault(); dialogFocusables[dialogFocusables.length - 1].focus(); }
      } else {
        if (i === dialogFocusables.length - 1 || i === -1) { e.preventDefault(); dialogFocusables[0].focus(); }
      }
    }
  });
})();
