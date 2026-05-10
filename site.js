// Lizzie Kevan Curtis — site script
// Theme switching (with cross-page persistence), Jazzy magnetic shapes,
// and project-page filter pills.

(function () {
  'use strict';

  const root = document.documentElement;
  const buttons = document.querySelectorAll('[data-theme-btn]');
  const STORAGE_KEY = 'lkc-theme';

  function setTheme(name, focusBtn) {
    root.setAttribute('data-theme', name);
    buttons.forEach((b) => {
      const isActive = b.dataset.themeBtn === name;
      b.setAttribute('aria-pressed', isActive ? 'true' : 'false');
    });
    try { localStorage.setItem(STORAGE_KEY, name); } catch (_) { /* storage blocked */ }
    if (focusBtn) {
      const target = [...buttons].find((b) => b.dataset.themeBtn === name);
      if (target) target.focus();
    }
  }

  // Restore theme from localStorage. If the stored theme isn't available
  // on this page (e.g. "jazzy" stored from the homepage, but this page
  // only ships Light/Dark), fall back to the page's HTML default.
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) {
      const available = [...buttons].some((b) => b.dataset.themeBtn === stored);
      if (available) setTheme(stored);
    }
  } catch (_) { /* storage blocked */ }

  // Wire clicks
  buttons.forEach((btn) => {
    btn.addEventListener('click', () => setTheme(btn.dataset.themeBtn));
  });

  // Roving arrow-key nav within the theme switcher group
  const switcher = document.querySelector('.theme-switcher');
  if (switcher) {
    switcher.addEventListener('keydown', (e) => {
      const list = [...buttons];
      const i = list.indexOf(document.activeElement);
      if (i === -1) return;
      let next = i;
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') next = (i + 1) % list.length;
      else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') next = (i - 1 + list.length) % list.length;
      else if (e.key === 'Home') next = 0;
      else if (e.key === 'End') next = list.length - 1;
      else return;
      e.preventDefault();
      setTheme(list[next].dataset.themeBtn, true);
    });
  }

  // ---------- Project-page filter pills (tabs) ----------
  // Single-select tablist using <button role="tab"> with aria-controls
  // pointing to a sibling .viz-panel. Click or arrow-key to change
  // selection; the active pill reveals its panel and hides the others.
  const pillGroup = document.querySelector('.pill-group');
  if (pillGroup) {
    const pills = [...pillGroup.querySelectorAll('.pill')];

    function selectPill(target, focus) {
      pills.forEach((p) => {
        const active = p === target;
        p.setAttribute('aria-selected', active ? 'true' : 'false');
        p.setAttribute('tabindex', active ? '0' : '-1');
        // Reveal/hide the controlled panel.
        const panelId = p.getAttribute('aria-controls');
        if (panelId) {
          const panel = document.getElementById(panelId);
          if (panel) {
            if (active) {
              panel.removeAttribute('hidden');
              // If the panel hosts a Leaflet map, force it to recompute
              // its size — Leaflet caches container dims at init time
              // and ends up blank when revealed from display:none.
              if (window.__swiftsMap && panel.querySelector('#map')) {
                window.__swiftsMap.map.invalidateSize();
              }
            } else {
              panel.setAttribute('hidden', '');
            }
          }
        }
      });
      if (focus) target.focus();
    }

    pills.forEach((pill) => {
      pill.addEventListener('click', () => selectPill(pill));
    });

    pillGroup.addEventListener('keydown', (e) => {
      const i = pills.indexOf(document.activeElement);
      if (i === -1) return;
      let next = i;
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') next = (i + 1) % pills.length;
      else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') next = (i - 1 + pills.length) % pills.length;
      else if (e.key === 'Home') next = 0;
      else if (e.key === 'End') next = pills.length - 1;
      else return;
      e.preventDefault();
      selectPill(pills[next], true);
    });
  }

  // ---------- Jazzy magnetic shapes ----------
  // Each shape leans toward the cursor by a fraction of the offset
  // from its centre, capped at MAX_PULL px. Hover rotation is purely
  // CSS (--hover-rot). Skipped entirely under prefers-reduced-motion.

  const reduceMotion =
    window.matchMedia &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  if (!reduceMotion) {
    const MAX_PULL = 18;          // px cap on translation
    const STRENGTH = 0.22;        // fraction of cursor offset

    document.querySelectorAll('.shape').forEach((shape) => {
      let raf = 0;
      let targetX = 0;
      let targetY = 0;

      const apply = () => {
        raf = 0;
        shape.style.setProperty('--mx', targetX.toFixed(2) + 'px');
        shape.style.setProperty('--my', targetY.toFixed(2) + 'px');
      };

      const schedule = () => {
        if (!raf) raf = requestAnimationFrame(apply);
      };

      const onMove = (e) => {
        const r = shape.getBoundingClientRect();
        const dx = e.clientX - (r.left + r.width / 2);
        const dy = e.clientY - (r.top + r.height / 2);
        const x = Math.max(-MAX_PULL, Math.min(MAX_PULL, dx * STRENGTH));
        const y = Math.max(-MAX_PULL, Math.min(MAX_PULL, dy * STRENGTH));
        targetX = x;
        targetY = y;
        schedule();
      };

      const onLeave = () => {
        targetX = 0;
        targetY = 0;
        schedule();
      };

      shape.addEventListener('pointermove', onMove);
      shape.addEventListener('pointerleave', onLeave);
      shape.addEventListener('blur', onLeave);
    });
  }
})();
