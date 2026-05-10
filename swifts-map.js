// Lizzie Kevan Curtis — Swifts migration map
// Renders the Common Swift annual migration on a muted Leaflet basemap.
// Spring (UK-bound) route is a smooth solid line; autumn (Africa-bound)
// route is a smooth dashed line, mirroring the project's reference design.
//
// Lat/lng waypoints are taken from data/swift_data.json (migration_route).
// They're inlined here so the page works as static HTML without fetch.

(function () {
  'use strict';

  const mapEl = document.getElementById('map');
  if (!mapEl || typeof L === 'undefined') return;

  // ---------- Waypoints ----------
  // [lat, lng] pairs along each leg.

  const SPRING_WAYPOINTS = [
    [-3,    23],     // Congo Basin (wintering)
    [ 5,     2],     // Gulf of Guinea
    [14,   -14],     // Sahel / Senegal
    [25,   -16],     // Off NW Africa coast (Atlantic-hugging detour)
    [32,    -8],     // Morocco
    [39,    -6],     // Iberia
    [46,   -1.5],    // Bay of Biscay / NW France
    [50.5, -3.5],    // SW England landfall
    [52.5, -1.5],    // UK breeding grounds
  ];

  const AUTUMN_WAYPOINTS = [
    [52.5, -1.5],    // UK departure
    [44,   -2],      // Bay of Biscay
    [39,   -4],      // Iberia (slightly inland from spring track)
    [32,   -3],      // NW Africa, more easterly than spring
    [18,    2],      // Sahel — interior crossing
    [10,    8],      // West Africa interior
    [-3,   23],      // Congo Basin
  ];

  // ---------- Smoothing ----------
  // Catmull-Rom spline: produces a smooth curve through every waypoint
  // without overshooting. Each segment is sampled at SEGMENTS points.

  function smoothCatmullRom(points, segments) {
    if (points.length < 2) return points.slice();
    const out = [];
    for (let i = 0; i < points.length - 1; i++) {
      const p0 = points[i === 0 ? i : i - 1];
      const p1 = points[i];
      const p2 = points[i + 1];
      const p3 = points[i + 2 < points.length ? i + 2 : i + 1];
      for (let s = 0; s < segments; s++) {
        const t = s / segments;
        const t2 = t * t;
        const t3 = t2 * t;
        const lat = 0.5 * (
          (2 * p1[0]) +
          (-p0[0] + p2[0]) * t +
          (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 +
          (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3
        );
        const lng = 0.5 * (
          (2 * p1[1]) +
          (-p0[1] + p2[1]) * t +
          (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 +
          (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3
        );
        out.push([lat, lng]);
      }
    }
    out.push(points[points.length - 1]);
    return out;
  }

  // ---------- Map ----------

  const map = L.map(mapEl, {
    zoomControl: false,
    attributionControl: false,
    scrollWheelZoom: false,
    doubleClickZoom: false,
    boxZoom: false,
    dragging: false,
    touchZoom: false,
    keyboard: false,
    zoomSnap: 0.25,
  });

  // Panes give us deterministic stacking: land sits below the routes,
  // even though land loads asynchronously after routes are added.
  map.createPane('landPane');
  map.getPane('landPane').style.zIndex = 350;
  map.createPane('shadowPane');
  map.getPane('shadowPane').style.zIndex = 400;
  map.createPane('routesPane');
  map.getPane('routesPane').style.zIndex = 450;

  // CartoDB Voyager (no labels) — clean, light, sits well under the
  // sepia/saturate filter applied in styles.css.
  // (Disabled — we now render flat vector land instead, see below.)
  // L.tileLayer(
  //   'https://{s}.basemaps.cartocdn.com/rastertiles/voyager_nolabels/{z}/{x}/{y}{r}.png',
  //   { attribution: '&copy; OpenStreetMap &copy; CARTO', subdomains: 'abcd' }
  // ).addTo(map);

  // ---------- Land layer ----------
  // Flat two-tone map: page background = sea, GeoJSON land = single fill.
  // Source: world-atlas land-110m (TopoJSON, ~50KB), one merged feature
  // covering all continents — no country borders, no shadows, just shape.

  fetch('https://cdn.jsdelivr.net/npm/world-atlas@2/land-110m.json')
    .then((r) => r.json())
    .then((topo) => {
      if (typeof topojson === 'undefined') return;
      const land = topojson.feature(topo, topo.objects.land);
      L.geoJSON(land, {
        pane: 'landPane',
        className: 'land-fill',
        interactive: false,
        style: {
          fillColor: '#B4ABA2',
          fillOpacity: 1,
          color: 'transparent',
          weight: 0,
          stroke: false,
        },
      }).addTo(map);
    })
    .catch(() => { /* swallow — sea-only map is still legible */ });

  // ---------- Routes ----------

  const springSmooth = smoothCatmullRom(SPRING_WAYPOINTS, 24);
  const autumnSmooth = smoothCatmullRom(AUTUMN_WAYPOINTS, 24);

  // Static "shadow" routes — always visible underneath the animated trails
  // so the full path is legible at a glance even when the trail is mid-flight.
  // Solid for spring, dashed for autumn, in a darker brown that sits just
  // below the cream foreground colour.
  L.polyline(springSmooth, {
    pane: 'shadowPane',
    className: 'route-shadow route-shadow--spring',
    color: '#6F6154',
    weight: 1,
    opacity: 1,
    interactive: false,
    smoothFactor: 1,
  }).addTo(map);

  L.polyline(autumnSmooth, {
    pane: 'shadowPane',
    className: 'route-shadow route-shadow--autumn',
    color: '#6F6154',
    weight: 1,
    opacity: 1,
    interactive: false,
    smoothFactor: 1,
    dashArray: '6 5',
  }).addTo(map);

  const springLine = L.polyline(springSmooth, {
    pane: 'routesPane',
    className: 'route-spring',
    color: '#F4FFE1',
    weight: 1,
    opacity: 1,
    interactive: false,
    smoothFactor: 1,
  }).addTo(map);

  const autumnLine = L.polyline(autumnSmooth, {
    pane: 'routesPane',
    className: 'route-autumn',
    color: '#F4FFE1',
    weight: 1,
    opacity: 1,
    interactive: false,
    smoothFactor: 1,
  }).addTo(map);

  // Invisible hover-target overlays — wider transparent polylines layered
  // on top so the user can hover anywhere along a route to see a tooltip.
  // Leaflet's bindTooltip handles positioning and follow-the-cursor.
  const springHover = L.polyline(springSmooth, {
    pane: 'routesPane',
    className: 'route-hover',
    color: '#000',
    weight: 18,
    opacity: 0,
    interactive: true,
    bubblingMouseEvents: false,
    smoothFactor: 1,
  }).addTo(map);

  springHover.bindTooltip(
    'Spring migration',
    { className: 'route-tooltip', sticky: true, direction: 'top', offset: [0, -8], opacity: 1 }
  );

  const autumnHover = L.polyline(autumnSmooth, {
    pane: 'routesPane',
    className: 'route-hover',
    color: '#000',
    weight: 18,
    opacity: 0,
    interactive: true,
    bubblingMouseEvents: false,
    smoothFactor: 1,
  }).addTo(map);

  autumnHover.bindTooltip(
    'Autumn migration',
    { className: 'route-tooltip', sticky: true, direction: 'top', offset: [0, -8], opacity: 1 }
  );

  // Destination markers — appear when the animated trail reaches the
  // endpoint and disappear when the tail passes by. Same cream as the
  // animated trail. Stay in the routes pane so they sit above land.
  const ukDest = L.circleMarker([52.5, -1.5], {
    pane: 'routesPane',
    className: 'route-dest',
    radius: 4,
    color: '#F4FFE1',
    fillColor: '#F4FFE1',
    fillOpacity: 1,
    weight: 0,
    opacity: 0,
    interactive: false,
  }).addTo(map);

  const congoDest = L.circleMarker([-3, 23], {
    pane: 'routesPane',
    className: 'route-dest',
    radius: 4,
    color: '#F4FFE1',
    fillColor: '#F4FFE1',
    fillOpacity: 1,
    weight: 0,
    opacity: 0,
    interactive: false,
  }).addTo(map);

  // ---------- Bounds & zoom ----------
  // Pad bounds so the routes sit comfortably in the middle, not flush
  // against the edges. We compute bounds from both routes combined.

  const allPoints = SPRING_WAYPOINTS.concat(AUTUMN_WAYPOINTS);
  const bounds = L.latLngBounds(allPoints).pad(0.18);
  map.fitBounds(bounds, { animate: false });

  // Lock zoom to current level so the map stays a static graphic.
  const z = map.getZoom();
  map.setMinZoom(z);
  map.setMaxZoom(z);
  map.setMaxBounds(bounds.pad(0.4));

  // Refit on resize so the routes stay centred when viewport changes.
  let resizeRaf = 0;
  window.addEventListener('resize', () => {
    if (resizeRaf) return;
    resizeRaf = requestAnimationFrame(() => {
      resizeRaf = 0;
      map.invalidateSize();
      map.fitBounds(bounds, { animate: false });
      const nz = map.getZoom();
      map.setMinZoom(nz);
      map.setMaxZoom(nz);
    });
  });

  // Expose for future filter wiring.
  window.__swiftsMap = { map, springLine, autumnLine, ukDest, congoDest, bounds };

  // ---------- Looping draw animation ----------
  // Constant loop: spring trail draws Congo → UK, then autumn trail draws
  // UK → Congo, then repeats. Each phase animates a moving "trail" along
  // the path — head leads, tail trims behind so the line is never fully
  // visible, just the active segment travelling along.
  //
  // Technique: stroke-dasharray = `[trail, pathLen + trail]` produces a
  // single visible dash of length `trail` on the path. We animate
  // stroke-dashoffset to slide it from before-the-start to past-the-end.

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function startRouteAnimation() {
    const springEl = springLine.getElement && springLine.getElement();
    const autumnEl = autumnLine.getElement && autumnLine.getElement();
    const ukEl = ukDest.getElement && ukDest.getElement();
    const congoEl = congoDest.getElement && congoDest.getElement();
    if (!springEl || !autumnEl || !ukEl || !congoEl) {
      // SVG paths not yet attached; try again next frame.
      return requestAnimationFrame(startRouteAnimation);
    }

    const springLen = springEl.getTotalLength ? springEl.getTotalLength() : 0;
    const autumnLen = autumnEl.getTotalLength ? autumnEl.getTotalLength() : 0;
    if (!springLen || !autumnLen) {
      return requestAnimationFrame(startRouteAnimation);
    }

    // Visible trail = ~35% of an average route length. Big enough to read
    // as a moving line, small enough to feel like a head-and-tail.
    const trail = ((springLen + autumnLen) / 2) * 0.35;

    // Configure dasharray once. Pattern: trail visible, then a long gap so
    // the next repetition lands well past the end of the path — ensures
    // only one segment is ever visible.
    springEl.style.strokeDasharray = trail + ' ' + (springLen + trail);
    autumnEl.style.strokeDasharray = trail + ' ' + (autumnLen + trail);

    if (reducedMotion) {
      // Honour user preference: show the full route at rest, no animation.
      springEl.style.strokeDasharray = 'none';
      autumnEl.style.strokeDasharray = 'none';
      // Static destinations visible at rest so endpoints are still legible.
      ukEl.style.opacity = '1';
      congoEl.style.opacity = '1';
      return;
    }

    // Phase timings (ms). Pause between phases so the eye registers the
    // direction change before the next trail begins.
    const SPRING_DUR = 4800;
    const AUTUMN_DUR = 4200;
    const PAUSE = 350;
    const TOTAL = SPRING_DUR + PAUSE + AUTUMN_DUR + PAUSE;

    // Hidden offsets:
    //   `trail`           → dash sits at [-trail … 0] (before path start)
    //   `-(L + trail)`    → dash sits at [L + trail … L + 2*trail] (past end)
    const springStart = trail;
    const springEnd = -(springLen + trail);
    const autumnStart = trail;
    const autumnEnd = -(autumnLen + trail);

    // Ease in/out so the trail accelerates and decelerates rather than
    // sliding linearly — feels more like flight.
    const ease = (t) => t < 0.5
      ? 2 * t * t
      : 1 - Math.pow(-2 * t + 2, 2) / 2;

    // Destination dot opacity helpers. Two flavours:
    //   dotOpAtEnd  — fades in as the trail head approaches the path end,
    //                then HOLDS at 1 (dot persists once arrived).
    //   dotOpAtStart — starts at 1, fades out as the trail tail leaves
    //                  the path start.
    // FADE controls the soft transition window in path units.
    const FADE = 10;
    function dotOpAtEnd(offset, trail, pathLen) {
      const head = -offset + trail;
      if (head < pathLen - FADE) return 0;
      if (head < pathLen) return (head - (pathLen - FADE)) / FADE;
      return 1;
    }
    function dotOpAtStart(offset) {
      const tail = -offset;
      if (tail <= 0) return 1;
      if (tail < FADE) return 1 - tail / FADE;
      return 0;
    }

    let t0 = null;
    function frame(ts) {
      if (t0 === null) t0 = ts;
      const elapsed = (ts - t0) % TOTAL;

      let springOff = springStart;
      let autumnOff = autumnStart;
      let ukOp = 0;
      let congoOp = 0;

      if (elapsed < SPRING_DUR) {
        // Spring drawing: Congo → UK.
        // Congo dot persists at 1 (held from prior pause) until the spring
        // tail crosses Congo (path start), then fades out.
        // UK dot fades in as the spring head reaches UK, then holds at 1.
        const p = ease(elapsed / SPRING_DUR);
        springOff = springStart + (springEnd - springStart) * p;
        autumnOff = autumnStart;
        congoOp = dotOpAtStart(springOff);
        ukOp = dotOpAtEnd(springOff, trail, springLen);
      } else if (elapsed < SPRING_DUR + PAUSE) {
        // Post-spring pause: UK dot held, Congo gone.
        springOff = springEnd;
        autumnOff = autumnStart;
        congoOp = 0;
        ukOp = 1;
      } else if (elapsed < SPRING_DUR + PAUSE + AUTUMN_DUR) {
        // Autumn drawing: UK → Congo.
        // UK dot persists at 1 until the autumn tail crosses UK (path
        // start of autumn), then fades out.
        // Congo dot fades in as the autumn head reaches Congo, then holds.
        const p = ease((elapsed - SPRING_DUR - PAUSE) / AUTUMN_DUR);
        springOff = springEnd;
        autumnOff = autumnStart + (autumnEnd - autumnStart) * p;
        ukOp = dotOpAtStart(autumnOff);
        congoOp = dotOpAtEnd(autumnOff, trail, autumnLen);
      } else {
        // Post-autumn pause: Congo dot held (origin of next spring), UK gone.
        // Reset offsets so next loop's first frame is the hidden initial state.
        springOff = springStart;
        autumnOff = autumnEnd;
        congoOp = 1;
        ukOp = 0;
      }

      springEl.style.strokeDashoffset = springOff.toString();
      autumnEl.style.strokeDashoffset = autumnOff.toString();
      ukEl.style.opacity = ukOp.toString();
      congoEl.style.opacity = congoOp.toString();

      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }

  startRouteAnimation();
})();
