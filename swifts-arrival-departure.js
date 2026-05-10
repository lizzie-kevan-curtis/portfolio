// Lizzie Kevan Curtis — Arrival & departure (composite year strip)
//
// A single horizontal calendar strip, January to December. A three-tier
// shaded band shows the typical UK swift season; two markers (filled
// circle, hollow square) sit on the strip at the average first-arrival
// and last-departure dates, computed from annual_records. Four key
// transitions get thin vertical guide lines whose labels reveal as
// tooltips on hover or keyboard focus.
//
// Data: data/swift_data.json (phenology.long_term_averages +
// phenology.annual_records).

(function () {
  'use strict';

  const root = document.getElementById('arrival-departure-chart');
  if (!root) return;

  // ---------- Layout (viewBox px; SVG scales fluidly) ----------
  const W = 920;
  const PAD_L = 0;
  const PAD_R = 0;
  const PAD_T = 56;   // room for guide tooltips above
  const PAD_B = 64;   // room for the month axis below
  const STRIP_H = 72;
  const STRIP_Y = PAD_T;
  const STRIP_W = W - PAD_L - PAD_R;
  const H = PAD_T + STRIP_H + PAD_B;

  const YEAR_START = 1;
  const YEAR_END = 366;

  const MONTHS = [
    { label: 'Jan', day: 1 },
    { label: 'Feb', day: 32 },
    { label: 'Mar', day: 60 },
    { label: 'Apr', day: 91 },
    { label: 'May', day: 121 },
    { label: 'Jun', day: 152 },
    { label: 'Jul', day: 182 },
    { label: 'Aug', day: 213 },
    { label: 'Sep', day: 244 },
    { label: 'Oct', day: 274 },
    { label: 'Nov', day: 305 },
    { label: 'Dec', day: 335 },
  ];

  // ---------- Helpers ----------
  const MONTH_NAMES = [
    'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
    'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
  ];
  function dayOfYear(mm, dd) {
    const cum = [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334];
    return cum[mm - 1] + dd;
  }
  function doyToDate(doy) {
    // Convert non-leap day-of-year back to {mm, dd}.
    const cum = [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334, 365];
    let mm = 1;
    for (let i = 0; i < 12; i++) {
      if (doy <= cum[i + 1]) { mm = i + 1; break; }
    }
    const dd = doy - cum[mm - 1];
    return { mm, dd };
  }
  function parseMonthDay(str) {
    const m = /^(\d{2})-(\d{2})$/.exec(str || '');
    return m ? { mm: +m[1], dd: +m[2] } : null;
  }
  function formatDate(mm, dd) {
    return `${dd} ${MONTH_NAMES[mm - 1]}`;
  }
  function dayToX(day) {
    return PAD_L + ((day - YEAR_START) / (YEAR_END - YEAR_START)) * STRIP_W;
  }
  function dayPct(day) {
    return ((day - YEAR_START) / (YEAR_END - YEAR_START)) * 100;
  }
  function el(name, attrs, children) {
    const node = document.createElementNS('http://www.w3.org/2000/svg', name);
    if (attrs) {
      for (const k in attrs) {
        if (attrs[k] != null) node.setAttribute(k, attrs[k]);
      }
    }
    if (children) {
      for (const c of children) {
        if (c) node.appendChild(c);
      }
    }
    return node;
  }
  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, (c) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
    })[c]);
  }

  // ---------- Tooltip (single shared element) ----------
  const tooltip = document.createElement('div');
  tooltip.className = 'ad-tooltip';
  tooltip.setAttribute('role', 'tooltip');
  tooltip.id = 'ad-tooltip';
  tooltip.hidden = true;
  root.appendChild(tooltip);

  function showTooltip(target, html) {
    tooltip.innerHTML = html;
    tooltip.hidden = false;
    const rect = target.getBoundingClientRect();
    const parent = root.getBoundingClientRect();
    const x = rect.left - parent.left + rect.width / 2;
    const y = rect.top - parent.top;
    tooltip.style.left = x + 'px';
    tooltip.style.top = y + 'px';
  }
  function hideTooltip() { tooltip.hidden = true; }

  // ---------- Render ----------
  fetch('data/swift_data.json')
    .then((r) => r.json())
    .then(render)
    .catch(() => {
      root.innerHTML = '<p class="ad-error">Couldn’t load swift data.</p>';
    });

  function render(data) {
    // Key season dates from long_term_averages.
    const FIRST_ARR_START = dayOfYear(4, 23);
    const FIRST_ARR_END   = dayOfYear(4, 30);
    const MASS_ARR_START  = dayOfYear(5, 1);
    const MASS_ARR_END    = dayOfYear(5, 10);
    const DEP_START       = dayOfYear(7, 15);
    const LAST_SIGHT_START = dayOfYear(8, 15);
    const LAST_SIGHT_END   = dayOfYear(9, 15);
    const FADE_DAYS = 6; // soft fade around the single departure date

    // Build SVG.
    const svg = el('svg', {
      class: 'ad-svg',
      viewBox: `0 0 ${W} ${H}`,
      preserveAspectRatio: 'xMidYMid meet',
      role: 'img',
      'aria-label': 'Composite calendar of the typical UK swift season, January to December.',
    });

    // ---- Defs: gradient for the season band ----
    const defs = el('defs');
    const grad = el('linearGradient', {
      id: 'ad-band-grad',
      x1: '0', y1: '0', x2: '1', y2: '0',
    });
    const stops = [
      [dayPct(YEAR_START), 'out'],
      [dayPct(FIRST_ARR_START), 'out'],
      [dayPct(FIRST_ARR_END), 'mid'],
      [dayPct(MASS_ARR_START), 'mid'],
      [dayPct(MASS_ARR_END), 'peak'],
      [dayPct(DEP_START - FADE_DAYS / 2), 'peak'],
      [dayPct(DEP_START + FADE_DAYS / 2), 'tail'],
      [dayPct(LAST_SIGHT_START), 'tail'],
      [dayPct(LAST_SIGHT_END), 'out'],
      [dayPct(YEAR_END), 'out'],
    ];
    for (const [offset, name] of stops) {
      grad.appendChild(el('stop', {
        offset: offset.toFixed(3) + '%',
        'stop-color': `var(--ad-band-${name})`,
      }));
    }
    defs.appendChild(grad);
    svg.appendChild(defs);

    // ---- Strip background (subtle outline so the empty months still read) ----
    svg.appendChild(el('rect', {
      class: 'ad-strip',
      x: PAD_L, y: STRIP_Y,
      width: STRIP_W, height: STRIP_H,
    }));

    // ---- Season band (gradient) ----
    svg.appendChild(el('rect', {
      class: 'ad-band',
      x: PAD_L, y: STRIP_Y,
      width: STRIP_W, height: STRIP_H,
      fill: 'url(#ad-band-grad)',
    }));

    // ---- Month labels (axis below the strip) ----
    const axisY = STRIP_Y + STRIP_H + 8;
    svg.appendChild(el('line', {
      class: 'ad-axis',
      x1: PAD_L, x2: PAD_L + STRIP_W,
      y1: axisY, y2: axisY,
    }));
    for (const m of MONTHS) {
      svg.appendChild(el('line', {
        class: 'ad-tick',
        x1: dayToX(m.day), x2: dayToX(m.day),
        y1: axisY, y2: axisY + 4,
      }));
      svg.appendChild(el('text', {
        class: 'ad-month',
        x: dayToX(m.day),
        y: axisY + 18,
        'text-anchor': 'start',
      }, [textNode(m.label)]));
    }

    // ---- Guide lines + hover-revealed labels ----
    // Each guide is a focusable <g> with a vertical line, a small
    // handle dot at the top of the strip, and a wide invisible hit
    // rect. Hover or focus shows the label as a tooltip above.
    const guides = [
      {
        day: FIRST_ARR_START,
        title: 'First arrivals',
        sub: '~23 Apr',
        detail: 'Earliest typical sightings, usually in SW England (range 23–30 Apr).',
      },
      {
        day: MASS_ARR_START,
        title: 'Mass arrival',
        sub: '~1 May',
        detail: 'The bulk of the UK population arrives (range 1–10 May).',
      },
      {
        day: DEP_START,
        title: 'Departure begins',
        sub: '~15 Jul',
        detail: 'Adults start heading south — males first, then females, then juveniles.',
      },
      {
        day: LAST_SIGHT_END,
        title: 'Last sightings',
        sub: '~15 Aug – 15 Sep',
        detail: 'Most birds have gone by mid-August; stragglers linger into September.',
      },
    ];
    for (const g of guides) {
      const x = dayToX(g.day);
      const group = el('g', {
        class: 'ad-guide-group',
        tabindex: '0',
        role: 'button',
        'aria-describedby': 'ad-tooltip',
        'aria-label': `${g.title}, ${g.sub}. ${g.detail}`,
      });
      // Wider invisible hit target around the line.
      const HIT_W = 18;
      group.appendChild(el('rect', {
        class: 'ad-guide-hit',
        x: x - HIT_W / 2, y: STRIP_Y - 12,
        width: HIT_W, height: STRIP_H + 24,
      }));
      // Visible vertical guide line.
      group.appendChild(el('line', {
        class: 'ad-guide',
        x1: x, x2: x,
        y1: STRIP_Y - 8, y2: STRIP_Y + STRIP_H + 4,
      }));
      // Small handle dot above the strip — visual anchor for the hover hit.
      group.appendChild(el('circle', {
        class: 'ad-guide-handle',
        cx: x, cy: STRIP_Y - 8, r: 2.5,
      }));

      const tipHtml = `
        <div class="ad-tip__year">${escapeHtml(g.title)}</div>
        <div class="ad-tip__date">${escapeHtml(g.sub)}</div>
        <div class="ad-tip__notes">${escapeHtml(g.detail)}</div>
      `;
      group.addEventListener('mouseenter', () => showTooltip(group, tipHtml));
      group.addEventListener('mouseleave', hideTooltip);
      group.addEventListener('focus', () => showTooltip(group, tipHtml));
      group.addEventListener('blur', hideTooltip);
      svg.appendChild(group);
    }

    root.insertBefore(svg, tooltip);
  }

  function textNode(t) {
    return document.createTextNode(t);
  }
})();
