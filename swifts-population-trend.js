// Lizzie Kevan Curtis — Population trend (UK BBS index 1995–2024)
//
// Filled area chart with a vertical yellow gradient: saturated at the
// top, fading to transparent against the page background near the
// floor. Dashed baseline at index 100 carries the "1995 baseline"
// label in the top-left of the plot. Bottom and left axis lines bound
// the chart; year tick labels are read along the X-axis. Per-year
// hover handles still surface a tooltip with the index value.
//
// Data: data/swift_data.json (population_trend.annual_index).

(function () {
  'use strict';

  const root = document.getElementById('population-trend-chart');
  if (!root) return;

  // ---------- Layout (viewBox px; SVG scales fluidly) ----------
  const W = 920;
  const PAD_L = 44;   // y-axis labels
  const PAD_R = 24;
  const PAD_T = 28;   // headroom for "1995 baseline" label
  const PAD_B = 36;   // year axis below
  const PLOT_W = W - PAD_L - PAD_R;
  const PLOT_H = 300;
  const PLOT_X = PAD_L;
  const PLOT_Y = PAD_T;
  const H = PAD_T + PLOT_H + PAD_B;

  const Y_MIN = 0;
  const Y_MAX = 105;

  // ---------- Helpers ----------
  function el(name, attrs, children) {
    const node = document.createElementNS('http://www.w3.org/2000/svg', name);
    if (attrs) for (const k in attrs) {
      if (attrs[k] != null) node.setAttribute(k, attrs[k]);
    }
    if (children) for (const c of children) if (c) node.appendChild(c);
    return node;
  }
  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, (c) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
    })[c]);
  }
  function textNode(t) { return document.createTextNode(t); }

  // ---------- Tooltip (shared) ----------
  const tooltip = document.createElement('div');
  tooltip.className = 'ad-tooltip';
  tooltip.setAttribute('role', 'tooltip');
  tooltip.id = 'pt-tooltip';
  tooltip.hidden = true;
  root.appendChild(tooltip);

  function showTooltip(target, html) {
    tooltip.innerHTML = html;
    tooltip.hidden = false;
    const rect = target.getBoundingClientRect();
    const parent = root.getBoundingClientRect();
    let left = rect.left - parent.left + rect.width / 2;
    // Clamp horizontally so the tooltip never overflows the chart's
    // right edge (or the page on the rightmost handles). Using
    // transform: translate(-50%) the tooltip extends ttW/2 either side
    // of `left`, so keep that span inside [0, parent.width].
    const ttW = tooltip.offsetWidth;
    const minLeft = ttW / 2 + 4;
    const maxLeft = parent.width - ttW / 2 - 4;
    if (maxLeft >= minLeft) {
      left = Math.max(minLeft, Math.min(maxLeft, left));
    }
    tooltip.style.left = left + 'px';
    tooltip.style.top  = (rect.top  - parent.top) + 'px';
  }
  function hideTooltip() { tooltip.hidden = true; }

  // ---------- Render ----------
  fetch('data/swift_data.json')
    .then((r) => r.json())
    .then(render)
    .catch(() => {
      root.innerHTML = '<p class="ad-error">Couldn\u2019t load swift data.</p>';
    });

  function render(data) {
    const series = (data.population_trend && data.population_trend.annual_index) || [];
    if (!series.length) return;

    const yearMin = series[0].year;
    const yearMax = series[series.length - 1].year;
    const baselineIdx = data.population_trend.baseline_index || 100;

    function xFor(year) {
      return PLOT_X + ((year - yearMin) / (yearMax - yearMin)) * PLOT_W;
    }
    function yFor(idx) {
      return PLOT_Y + (1 - (idx - Y_MIN) / (Y_MAX - Y_MIN)) * PLOT_H;
    }
    const yBaseline = yFor(baselineIdx);
    const yFloor    = yFor(Y_MIN);

    // Build SVG
    const svg = el('svg', {
      class: 'pt-svg',
      viewBox: `0 0 ${W} ${H}`,
      preserveAspectRatio: 'xMidYMid meet',
      role: 'img',
      'aria-label': `UK Common Swift population, shown as a percentage of the ${yearMin} baseline, from ${yearMin} to ${yearMax}.`,
    });

    // ---- Gradient defs ----
    const defs = el('defs');
    const grad = el('linearGradient', {
      id: 'pt-area-gradient',
      x1: 0, x2: 0, y1: 0, y2: 1,
    });
    grad.appendChild(el('stop', { offset: '0%',   class: 'pt-grad-top' }));
    grad.appendChild(el('stop', { offset: '100%', class: 'pt-grad-bottom' }));
    defs.appendChild(grad);
    svg.appendChild(defs);

    // ---- Y-axis labels + dashed baseline ----
    const Y_TICKS = [0, 25, 50, 75, 100];
    for (const t of Y_TICKS) {
      const y = yFor(t);
      svg.appendChild(el('text', {
        class: 'pt-y-label',
        x: PLOT_X - 10, y: y + 4,
        'text-anchor': 'end',
      }, [textNode(t + '%')]));
    }
    // Baseline dashed line at index 100
    svg.appendChild(el('line', {
      class: 'pt-baseline',
      x1: PLOT_X, x2: PLOT_X + PLOT_W, y1: yBaseline, y2: yBaseline,
    }));

    // ---- Filled area under the curve ----
    const areaPts = [];
    areaPts.push(`${xFor(yearMin)},${yFloor}`);
    for (const d of series) {
      areaPts.push(`${xFor(d.year)},${yFor(d.index)}`);
    }
    areaPts.push(`${xFor(yearMax)},${yFloor}`);
    svg.appendChild(el('polygon', {
      class: 'pt-area',
      points: areaPts.join(' '),
    }));

    // ---- Axis lines (bottom + left) ----
    const axisY = PLOT_Y + PLOT_H;
    svg.appendChild(el('line', {
      class: 'pt-axis',
      x1: PLOT_X, x2: PLOT_X + PLOT_W,
      y1: axisY, y2: axisY,
    }));
    svg.appendChild(el('line', {
      class: 'pt-axis',
      x1: PLOT_X, x2: PLOT_X,
      y1: PLOT_Y, y2: axisY,
    }));

    // ---- X-axis: years (every 5 years + endpoints) ----
    const yearTicks = [];
    for (let y = Math.ceil(yearMin / 5) * 5; y <= yearMax; y += 5) yearTicks.push(y);
    if (yearTicks[0] !== yearMin) yearTicks.unshift(yearMin);
    if (yearTicks[yearTicks.length - 1] !== yearMax) yearTicks.push(yearMax);
    for (const yr of yearTicks) {
      const x = xFor(yr);
      let anchor = 'middle';
      if (yr === yearMin) anchor = 'start';
      else if (yr === yearMax) anchor = 'end';
      svg.appendChild(el('text', {
        class: 'pt-year-label',
        x, y: axisY + 18,
        'text-anchor': anchor,
      }, [textNode(String(yr))]));
    }

    // ---- "1995 baseline" label ----
    svg.appendChild(el('text', {
      class: 'pt-baseline-label',
      x: PLOT_X + 8,
      y: yBaseline - 8,
      'text-anchor': 'start',
    }, [textNode('1995 baseline')]));

    // ---- Per-year hover handles (invisible, focusable) ----
    for (const d of series) {
      const x = xFor(d.year);
      const yPt = yFor(d.index);
      // Translate the index (where 1995 = 100) into plain-English copy.
      // Index 100 = same as baseline; <100 = "X% fewer"; >100 = "X% more".
      const isBaseline = d.year === yearMin;
      const delta = d.index - baselineIdx;
      let mainLine;
      let subLine = '';
      if (isBaseline) {
        mainLine = 'Baseline year (population in later years is shown relative to this)';
      } else {
        mainLine = `${d.index}% of ${yearMin} numbers`;
        if (delta < 0) subLine = `Down ${Math.abs(delta)}% since ${yearMin}`;
        else if (delta > 0) subLine = `Up ${delta}% since ${yearMin}`;
        else subLine = `Same as ${yearMin}`;
      }
      const group = el('g', {
        class: 'pt-handle-group',
        tabindex: '0',
        role: 'button',
        'aria-describedby': 'pt-tooltip',
        'aria-label': isBaseline
          ? `${d.year}: baseline year`
          : `${d.year}: ${d.index}% of ${yearMin} population (${subLine.toLowerCase()})`,
      });
      const HIT_W = 16;
      group.appendChild(el('rect', {
        class: 'pt-handle-hit',
        x: x - HIT_W / 2, y: PLOT_Y - 8,
        width: HIT_W, height: PLOT_H + 16,
      }));
      group.appendChild(el('circle', {
        class: 'pt-handle-dot',
        cx: x, cy: yPt, r: 2.5,
      }));
      const tip = `
        <div class="ad-tip__year">${escapeHtml(String(d.year))}</div>
        <div class="ad-tip__date">${escapeHtml(mainLine)}${subLine ? ` <span style="opacity:.7">(${escapeHtml(subLine.toLowerCase())})</span>` : ''}</div>
        ${d.note && !isBaseline ? `<div class="ad-tip__notes">${escapeHtml(d.note)}</div>` : ''}
      `;
      group.addEventListener('mouseenter', () => showTooltip(group, tip));
      group.addEventListener('mouseleave', hideTooltip);
      group.addEventListener('focus', () => showTooltip(group, tip));
      group.addEventListener('blur', hideTooltip);
      svg.appendChild(group);
    }

    root.insertBefore(svg, tooltip);
  }
})();
