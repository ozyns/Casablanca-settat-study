/* The Two-Speed Metropolis — Casablanca-Settat, 2014–2024
   Values come from communes.js (the package's own fields) and from data/*.json
   (the package's own files). Nothing is recalculated here: counts are counts of
   flags and every printed number is a package value formatted for display. */
(function () {
  'use strict';
  var C = window.CASA;
  if (!C) return;

  /* ── formatting (English) ─────────────────────────────────────── */
  var NA = 'Not available';
  function fx(v, d) { return v == null ? NA : Number(v).toFixed(d == null ? 4 : d); }
  function pct(v, d) {
    if (v == null) return NA;
    var s = Math.abs(v).toFixed(d == null ? 1 : d);
    return (v > 0 ? '+' : v < 0 ? '\u2212' : '') + s + '%';
  }
  function pc(v, d) { return v == null ? NA : Number(v).toFixed(d == null ? 1 : d) + '%'; }
  function n0(v) { return v == null ? NA : Math.round(v).toLocaleString('en-US'); }
  function num(v, d) { return v == null ? NA : Number(v).toFixed(d == null ? 0 : d); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
    return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]; }); }
  function el(t, c, x) { var n = document.createElement(t); if (c) n.className = c;
    if (x != null) n.textContent = x; return n; }
  function tipOf(d) {
    var parts = [];
    if (d.m24 != null) parts.push('index ' + fx(d.m24));
    if (d.hd != null) parts.push('incidence ' + pc(d.hd, 2));
    if (d.pp != null) parts.push(n0(d.pp) + ' people');
    return parts.join(' · ');
  }
  function norm(s) { return (s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(); }

  var BY = C.byCode();
  var ORDER = C.drawOrder();
  var PROV = C.provinces;

  /* ── palette ─────────────────────────────────────────────────── */
  /* Two sets, read from the live theme. A ramp step designed for a white card
     disappears on a dark one, so the dark set is derived rather than inverted:
     each ramp runs from just above the card to a bright version of the same
     rulebook hue, with the same number of steps and the same breaks. The highest
     value stays the step furthest from the ground in both themes; only the
     direction of lightness flips, because the ground flipped. Structural colours
     (axis, hatch, the boundary between two communes, the not-applicable fill, the
     missing-data grey) are matched to the dark ground by contrast, not by hue.
     Contrast against the ground, light/dark: ramp ends SEQ 1.48/1.49, OCHRE
     1.44/1.54; axis 1.71/1.73; missing grey 1.37/1.32; not-applicable 1.16/1.14. */
  var RAMP = {
    light: {
      SEQ: ['#B7DBDD', '#99C5C7', '#7CAFB1', '#5E999C', '#3F8487', '#176F73'],
      OCHRE: ['#F4D1AC', '#E8BF92', '#DBAE77', '#CF9C5D', '#C18B43'],
      DIV: ['#176F73', '#69A9A6', '#C9D7D4', '#E5C0AE', '#CE8E6B', '#B65343'],
      seq2014: '#7CAFB1', ochre2014: '#E8BF92',
      teal: '#176F73', ochre: '#C18B43', terra: '#B65343',
      HH: '#B65343', LL: '#176F73', gone: '#D9DDE0',
      CLUSTER: { 1: '#176F73', 2: '#C18B43', 3: '#69747D' },
      urban: '#99C5C7', rural: '#CDD2D6', na: '#EFEEE7', hatchline: '#B9BFC4',
      axis: '#C9C6BC', axis2: '#DCDAD2', boundary: '#FFFFFF', hollow: '#FFFFFF',
      hollowEdge: '#69747D', dots: '#FFFFFF', paper: '#F7F6F2', ink: '#1C2833'
    },
    dark: {
      SEQ: ['#2E4248', '#36555A', '#3E686C', '#487A7E', '#528E92', '#5DA4A8'],
      OCHRE: ['#46403B', '#655541', '#826A49', '#A18153', '#C39A5E'],
      DIV: ['#64B2B6', '#4F8A8D', '#3C6468', '#6F4744', '#A15F53', '#CB7462'],
      seq2014: '#3E686C', ochre2014: '#826A49',
      teal: '#5DA4A8', ochre: '#C39A5E', terra: '#CB7462',
      HH: '#CB7462', LL: '#5DA4A8', gone: '#2E3841',
      CLUSTER: { 1: '#5DA4A8', 2: '#C39A5E', 3: '#8B98A3' },
      urban: '#45878B', rural: '#3F4A54', na: '#242E37', hatchline: '#4A555F',
      axis: '#3E4A54', axis2: '#2A343D', boundary: '#1B242C', hollow: '#1B242C',
      hollowEdge: '#9AA6B0', dots: '#1B242C', paper: '#1B242C', ink: '#F3F1EA'
    }
  };
  var PAL = RAMP.light;
  var SEQ = [], OCHRE = [], DIV = [], HH = '', LL = '', GONE = '', CLUSTER = {};
  var SEQ_EDGES = [0.01, 0.02, 0.035, 0.05, 0.075];
  var OCHRE_EDGES = [20, 40, 70, 120];
  var DIV_EDGES = [-0.03, -0.015, -0.004, 0.004, 0.015];
  function isDark() {
    return document.documentElement.getAttribute('data-theme') === 'dark';
  }
  function syncPal() {
    var p = RAMP[isDark() ? 'dark' : 'light'];
    PAL = p;
    SEQ = p.SEQ.slice(); OCHRE = p.OCHRE.slice(); DIV = p.DIV.slice();
    HH = p.HH; LL = p.LL; GONE = p.gone;
    CLUSTER = { 1: p.CLUSTER[1], 2: p.CLUSTER[2], 3: p.CLUSTER[3] };
  }
  syncPal();

  function seqCol(v) {
    if (v == null) return GONE;
    for (var i = 0; i < SEQ_EDGES.length; i++) if (v < SEQ_EDGES[i]) return SEQ[i];
    return SEQ[SEQ.length - 1];
  }
  function divCol(v) {
    if (v == null) return GONE;
    for (var i = 0; i < DIV_EDGES.length; i++) if (v < DIV_EDGES[i]) return DIV[i];
    return DIV[DIV.length - 1];
  }
  function healthCol(km) {
    if (km == null) return GONE;
    if (km < 5) return OCHRE[0];
    if (km < 6.5) return OCHRE[1];
    if (km < 8.5) return OCHRE[2];
    if (km < 11) return OCHRE[3];
    return OCHRE[4];
  }
  function ochreCol(v) {
    if (v == null) return GONE;
    for (var i = 0; i < OCHRE_EDGES.length; i++) if (v < OCHRE_EDGES[i]) return OCHRE[i];
    return OCHRE[OCHRE.length - 1];
  }

  /* ── LISA, by the settled display rule ───────────────────────── */
  function lisaKey(d, y) {
    var q = y === 2014 ? d.q14 : d.q24;
    var st = y === 2014 ? d.st14 : d.st24;
    if (st === 's' && (q === 'HH' || q === 'LL')) return q;
    if (st === 'q' || st === 'r') return 'ONE';
    return 'NS';
  }
  function lisaWord(d, y) {
    var k = lisaKey(d, y);
    if (k === 'HH') return 'High-High, stable under both definitions';
    if (k === 'LL') return 'Low-Low, stable under both definitions';
    if (k === 'ONE') return 'Significant under one neighbourhood definition only';
    return 'Not demonstrated';
  }

  /* ── state ───────────────────────────────────────────────────── */
  var state = { layer: 'mpi24', w: 'queen', sel: null, cmp: '', k: 1, tx: 0, ty: 0 };

  /* ── data ────────────────────────────────────────────────────── */
  var D = {};
  function load() {
    var files = ['overview_metrics', 'province_summary', 'poverty_evolution',
      'spatial_summary', 'economic_relationships', 'healthcare_accessibility', 'pca_components'];
    return Promise.all(files.map(function (f) {
      return fetch('data/' + f + '.json').then(function (r) { return r.json(); })
        .then(function (j) { D[f] = j; }).catch(function () { D[f] = null; });
    }));
  }

  /* ── svg helpers ─────────────────────────────────────────────── */
  var NS = 'http://www.w3.org/2000/svg';
  function svg(w, h, cls, label) {
    var s = document.createElementNS(NS, 'svg');
    s.setAttribute('viewBox', '0 0 ' + w + ' ' + h);
    s.setAttribute('role', 'img');
    s.setAttribute('preserveAspectRatio', 'xMidYMid meet');
    if (cls) s.setAttribute('class', cls);
    if (label) s.setAttribute('aria-label', label);
    return s;
  }
  function mk(tag, attrs, parent) {
    var n = document.createElementNS(NS, tag);
    for (var k in attrs) if (attrs[k] != null) n.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(n);
    return n;
  }
  function txt(parent, x, y, s, attrs) {
    var t = mk('text', Object.assign({ x: x, y: y }, attrs || {}), parent);
    t.textContent = s; return t;
  }

  /* ── chart: dumbbell ─────────────────────────────────────────── */
  function dumbbell(host, a, b, labels, opts) {
    opts = opts || {};
    var W = 900, H = 250, padL = 24, padR = 24, y = 96;
    var s = svg(W, H, 'chartwide atype', 'Regional multidimensional poverty index in 2014 and 2024, for the whole region of Casablanca-Settat');
    var max = opts.max || Math.max(a, b) * 1.25;
    var x = function (v) { return padL + (v / max) * (W - padL - padR); };
    // baseline and ticks
    mk('line', { x1: padL, x2: W - padR, y1: 140, y2: 140, stroke: PAL.axis }, s);
    [0, 0.01, 0.02, 0.03].filter(function (t) { return t <= max; }).forEach(function (t) {
      mk('line', { x1: x(t), x2: x(t), y1: 140, y2: 146, stroke: PAL.axis }, s);
      txt(s, x(t), 162, t.toFixed(2), { 'text-anchor': 'middle', class: 'axis' });
    });
    mk('line', { x1: x(a), x2: x(b), y1: y, y2: y, stroke: PAL.axis, 'stroke-width': 2 }, s);
    mk('circle', { cx: x(a), cy: y, r: 9, fill: PAL.hollow, stroke: PAL.hollowEdge, 'stroke-width': 2,
      'data-tip': 'Casablanca-Settat · ' + labels[0], 'data-tip2': 'Index ' + fx(a) }, s);
    mk('circle', { cx: x(b), cy: y, r: 9, fill: PAL.teal,
      'data-tip': 'Casablanca-Settat · ' + labels[1], 'data-tip2': 'Index ' + fx(b) + ' · was ' + fx(a) + ' in ' + labels[0] }, s);
    var left = a <= b;
    var yl = narrow() ? 52 : 18, yv = narrow() ? 12 : 4, xo = narrow() ? 20 : 16;
    txt(s, x(a) + (left ? -xo : xo), y - yl, labels[0], { 'text-anchor': left ? 'end' : 'start', class: 'chartlab' });
    txt(s, x(a) + (left ? -xo : xo), y - yv, fx(a), { 'text-anchor': left ? 'end' : 'start', class: 'chartval' });
    txt(s, x(b) + (left ? xo : -xo), y - yl, labels[1], { 'text-anchor': left ? 'start' : 'end', class: 'chartlab' });
    txt(s, x(b) + (left ? xo : -xo), y - yv, fx(b), { 'text-anchor': left ? 'start' : 'end', class: 'chartval' });
    if (!narrow()) {
      txt(s, padL, 200, 'Open circle: ' + labels[0] + '  ·  filled: ' + labels[1], { class: 'chartlab' });
      if (opts.delta) txt(s, padL, 222, opts.delta, { class: 'chartlab' });
    }
    host.appendChild(s);
    if (narrow()) {
      figNote(host, 'Open circle: ' + labels[0] + ' · filled: ' + labels[1]);
      if (opts.delta) figNote(host, opts.delta);
    }
  }

  /* ── chart: grouped bars, one panel per indicator ────────────── */
  function componentPanels(host, region) {
    var panels = [
      { k: 'headcount', t: 'Incidence (H)', u: '%', d: 2 },
      { k: 'intensity', t: 'Intensity (A)', u: '%', d: 2 },
      { k: 'mpi', t: 'Index (MPI = H × A)', u: 'index', d: 4 }
    ];
    var W = 900, H = 300, gap = 34, pw = (W - gap * 2) / 3, ph = 190, base = 232;
    var s = svg(W, H, 'chartwide', 'Incidence, intensity and the multidimensional poverty index for the region in 2014 and 2024, each indicator on its own scale');
    panels.forEach(function (p, i) {
      var ox = i * (pw + gap);
      var v14 = region.ensemble['2014'][p.k], v24 = region.ensemble['2024'][p.k];
      var max = p.k === 'mpi' ? 0.03 : Math.max(v14, v24) * 1.3;
      txt(s, ox, 18, p.t, { class: 'charttitle' });
      txt(s, ox, 36, p.u, { class: 'chartlab' });
      var bw = pw * 0.26;
      [[v14, '2014', PAL.seq2014], [v24, '2024', PAL.teal]].forEach(function (bar, j) {
        var h = (bar[0] / max) * ph;
        var bx = ox + pw * 0.14 + j * (bw + pw * 0.16);
        mk('rect', { x: bx, y: base - h, width: bw, height: h, fill: bar[2] }, s);
        txt(s, bx + bw / 2, base - h - 8, p.d === 4 ? fx(bar[0]) : num(bar[0], 2),
          { 'text-anchor': 'middle', class: 'chartval' });
        txt(s, bx + bw / 2, base + 18, bar[1], { 'text-anchor': 'middle', class: 'chartlab' });
      });
      mk('line', { x1: ox, x2: ox + pw, y1: base, y2: base, stroke: PAL.axis }, s);
    });
    host.appendChild(s);
  }

  /* ── chart: rural vs urban, three indicators ─────────────────── */
  function ruralUrban(host, region) {
    var ind = [
      { k: 'mpi', t: 'Index', d: 4, unit: '' },
      { k: 'headcount', t: 'Incidence', d: 2, unit: '%' },
      { k: 'vulnerability', t: 'Vulnerability', d: 2, unit: '%' }
    ];
    var NB = narrow();
    var W = 900, H = NB ? 750 : 396, padL = NB ? 230 : 130, padR = NB ? 170 : 90,
      top = NB ? 44 : 34, rowH = NB ? 232 : 118, rowGap = NB ? 44 : 17,
      barH = NB ? 26 : 11, firstRow = NB ? 46 : 24;
    var s = svg(W, H, 'chartwide', 'Index, incidence and vulnerability for the rural and urban populations of the region in 2014 and 2024, one scale per indicator');
    ind.forEach(function (p, i) {
      var y = top + i * rowH;
      var r14 = region.rural['2014'][p.k], r24 = region.rural['2024'][p.k];
      var u14 = region.urbain['2014'][p.k], u24 = region.urbain['2024'][p.k];
      var max = Math.max(r14, r24, u14, u24) * 1.18;
      var x = function (v) { return padL + (v / max) * (W - padL - padR); };
      txt(s, 0, y + 6, p.t, { class: 'charttitle' });
      var rows = [
        ['Rural 2014', r14, PAL.ochre2014], ['Rural 2024', r24, PAL.ochre],
        ['Urban 2014', u14, PAL.seq2014], ['Urban 2024', u24, PAL.teal]
      ];
      rows.forEach(function (r, j) {
        var by = y + firstRow + j * rowGap;
        txt(s, 0, by + (NB ? 22 : 10), r[0], { class: 'chartlab' });
        mk('rect', { x: padL, y: by, width: Math.max(1.5, x(r[1]) - padL), height: barH, fill: r[2] }, s);
        var lab = p.d === 4 ? fx(r[1]) : num(r[1], 2) + p.unit;
        if (NB) txt(s, W - 16, by + 22, lab, { class: 'chartval', 'text-anchor': 'end' });
        else txt(s, x(r[1]) + 8, by + 10, lab, { class: 'chartval' });
      });
    });
    if (!narrow()) txt(s, 0, H - 6, 'Bars share one scale per indicator. Values are official regional aggregates by settlement type.',
      { class: 'chartlab' });
    host.appendChild(s);
    if (narrow()) figNote(host, 'Bars share one scale per indicator. Values are official regional aggregates by settlement type.');
  }

  /* ── chart: provincial dumbbells ─────────────────────────────── */
  function provinceChart(host, prov) {
    var list = prov.provinces.slice().sort(function (a, b) {
      return b.official['2024'].mpi - a.official['2024'].mpi;
    });
    var NB = narrow();
    var W = 900, rowH = NB ? 58 : 46, H = list.length * rowH + 60, padL = NB ? 250 : 210, padR = NB ? 235 : 120;
    var s = svg(W, H, 'chartwide ntype', 'Official provincial index in 2014 and 2024 for the nine provinces and prefectures of the region, one row each');
    var max = Math.max.apply(null, list.map(function (p) { return p.official['2014'].mpi; })) * 1.12;
    var plotR = W - padR;          /* right edge of the plot area */
    var valX = plotR + 16;         /* fixed value column: same x on every row */
    var x = function (v) { return Math.min(padL + (v / max) * (plotR - padL), plotR - 12); };
    list.forEach(function (p, i) {
      var y = 34 + i * rowH;
      var a = p.official['2014'].mpi, b = p.official['2024'].mpi;
      var pname = p.name.replace(/^Province de /, '').replace(/^Province d./, '').replace(/^Préfecture de /, '').replace(/^Préfecture d./, '');
      txt(s, 0, y + 5, pname, { class: 'chartlab' });
      mk('line', { x1: x(a), x2: x(b), y1: y, y2: y, stroke: PAL.axis2, 'stroke-width': 3 }, s);
      mk('circle', { cx: x(a), cy: y, r: 6.5, fill: PAL.hollow, stroke: PAL.hollowEdge, 'stroke-width': 2,
        'data-tip': pname + ' · 2014', 'data-tip2': 'Index ' + fx(a) + ' · ' + p.communes + ' communes' }, s);
      mk('circle', { cx: x(b), cy: y, r: 6.5, fill: PAL.teal,
        'data-tip': pname + ' · 2024', 'data-tip2': 'Index ' + fx(b) + ' · was ' + fx(a) + ' · ' + p.communes + ' communes' }, s);
      txt(s, valX, y + 5, fx(b), { class: 'chartval' });
      txt(s, W - 4, y + 5, 'n=' + p.communes, { class: 'chartlab', 'text-anchor': 'end' });
    });
    if (!narrow()) txt(s, 0, H - 12, 'Open circle 2014 · filled 2024 · same scale for every row. n = communes in the province.',
      { class: 'chartlab' });
    host.appendChild(s);
    if (narrow()) figNote(host, 'Open circle 2014 · filled 2024 · same scale for every row. n = communes in the province.');
  }

  /* ── chart: distribution of commune values ───────────────────── */
  function distChart(host, cd) {
    var W = 900, H = 300, padL = 40, padR = 20, padT = 20, padB = 54;
    var s = svg(W, H, 'chartwide ntype', 'Distribution of the 153 communes across classes of the poverty index, 2014 and 2024');
    var bins = [
      { t: '< 0.01', f: function (v) { return v < 0.01; } },
      { t: '0.01–0.02', f: function (v) { return v >= 0.01 && v < 0.02; } },
      { t: '0.02–0.035', f: function (v) { return v >= 0.02 && v < 0.035; } },
      { t: '0.035–0.05', f: function (v) { return v >= 0.035 && v < 0.05; } },
      { t: '0.05–0.075', f: function (v) { return v >= 0.05 && v < 0.075; } },
      { t: '0.075–0.10', f: function (v) { return v >= 0.075 && v < 0.10; } },
      { t: '≥ 0.10', f: function (v) { return v >= 0.10; } }
    ];
    var years = [
      { y: '2014', key: 'm14', col: PAL.seq2014 },
      { y: '2024', key: 'm24', col: PAL.teal }
    ];
    var counts = years.map(function (yy) {
      return bins.map(function (b) {
        return C.communes.filter(function (d) { return d[yy.key] != null && b.f(d[yy.key]); }).length;
      });
    });
    var max = Math.max.apply(null, counts[0].concat(counts[1]));
    var innerW = W - padL - padR, bw = innerW / bins.length;
    var y = function (v) { return H - padB - (v / max) * (H - padT - padB); };
    for (var g = 0; g <= 4; g++) {
      var gv = Math.round(max * g / 4);
      mk('line', { x1: padL, x2: W - padR, y1: y(gv), y2: y(gv), class: 'gridline' }, s);
      txt(s, padL - 8, y(gv) + 4, String(gv), { 'text-anchor': 'end', class: 'axis' });
    }
    bins.forEach(function (b, i) {
      var bx = padL + i * bw;
      years.forEach(function (yy, j) {
        var c = counts[j][i];
        var w = bw * 0.32, off = bw * 0.14 + j * (w + bw * 0.08);
        var tipK = b.t + ' · ' + yy.y, tipV = c + ' commune' + (c === 1 ? '' : 's');
        mk('rect', { x: bx + off - 2, y: padT, width: w + 4, height: H - padB - padT, fill: 'transparent',
          'data-tip': tipK, 'data-tip2': tipV }, s);
        mk('rect', { x: bx + off, y: y(c), width: w, height: Math.max(0, H - padB - y(c)), fill: yy.col,
          'data-tip': tipK, 'data-tip2': tipV }, s);
        if (c) txt(s, bx + off + w / 2, y(c) - 6, String(c), { 'text-anchor': 'middle', class: 'chartval' });
      });
      if (!narrow() || i % 2 === 0) txt(s, bx + bw / 2, H - padB + 20, b.t, { 'text-anchor': 'middle', class: 'chartlab' });
    });
    if (!narrow()) txt(s, padL, H - 6, 'Communes per class of index value. Left bar 2014, right bar 2024.', { class: 'chartlab' });
    host.appendChild(s);
    if (narrow()) figNote(host, 'Communes per class of index value. Left bar 2014, right bar 2024.');
  }

  /* ── chart: scatter ──────────────────────────────────────────── */
  function scatter(host, pts, opt) {
    opt = opt || {};
    var W = opt.w || 900, H = opt.h || 380;
    var NB = window.matchMedia('(max-width:599px)').matches;
    var padL = 62, padR = 24, padT = 46, padB = NB ? 96 : 58;
    var s = svg(W, H, 'chartwide ntype', opt.label || 'Scatter plot');
    var xs = pts.map(function (p) { return p.x; }).filter(function (v) { return v != null; });
    var ys = pts.map(function (p) { return p.y; }).filter(function (v) { return v != null; });
    var xmin, xmax;
    if (opt.xlog) {
      xmin = opt.xmin != null ? Math.log10(Math.max(0.5, opt.xmin)) : Math.log10(Math.max(0.5, Math.min.apply(null, xs)));
      xmax = opt.xmax != null ? Math.log10(Math.max(0.5, opt.xmax)) : Math.log10(Math.max.apply(null, xs));
      if (opt.xmin == null) xmin = Math.floor(xmin);
      if (opt.xmax == null) xmax = Math.ceil(xmax);
    } else {
      xmin = opt.xmin != null ? opt.xmin : Math.min.apply(null, xs);
      xmax = opt.xmax != null ? opt.xmax : Math.max.apply(null, xs);
    }
    var ymin = opt.ymin != null ? opt.ymin : Math.min.apply(null, ys);
    var ymax = opt.ymax != null ? opt.ymax : Math.max.apply(null, ys);
    var x = function (v) {
      var t = opt.xlog ? Math.log10(Math.max(0.5, v)) : v;
      return padL + ((t - xmin) / (xmax - xmin || 1)) * (W - padL - padR);
    };
    var y = function (v) { return H - padB - ((v - ymin) / (ymax - ymin || 1)) * (H - padT - padB); };
    for (var g = 0; g <= 4; g++) {
      var yv = ymin + (ymax - ymin) * g / 4;
      mk('line', { x1: padL, x2: W - padR, y1: y(yv), y2: y(yv), class: 'gridline' }, s);
      txt(s, padL - 8, y(yv) + 4, fx(yv, opt.ydec == null ? 3 : opt.ydec),
        { 'text-anchor': 'end', class: 'axis' });
    }
    var ticks = opt.xlog ? [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000].filter(function (t) {
      return Math.log10(t) >= xmin && Math.log10(t) <= xmax; })
      : [0, 0.25, 0.5, 0.75, 1].map(function (t) { return xmin + (xmax - xmin) * t; });
    ticks.forEach(function (t, ti) {
      var major = !opt.xlog || ti === ticks.length - 1 ||
        Math.abs(Math.log10(t) - Math.round(Math.log10(t))) < 1e-9;
      txt(s, x(t), H - padB + 18, opt.xlog ? String(t) : num(t, opt.xdec == null ? 1 : opt.xdec),
        { 'text-anchor': 'middle', class: 'axis ' + (major ? 'tick-major' : 'tick-minor') });
    });
    mk('line', { x1: padL, x2: W - padR, y1: H - padB, y2: H - padB, class: 'axis' }, s);
    txt(s, W - padR, H - 14, opt.xlab || '', { 'text-anchor': 'end', class: 'chartlab' });
    txt(s, 0, 14, opt.ylab || '', { class: 'chartlab' });
    pts.forEach(function (p) {
      if (p.x == null || p.y == null) return;
      var bits = String(p.t || '').split(' · ');
      var c = mk('circle', { cx: x(p.x), cy: y(p.y), r: opt.r || 4.4,
        fill: p.c || PAL.teal, 'fill-opacity': opt.op || 0.82, stroke: PAL.boundary, 'stroke-width': .6,
        'data-tip': bits[0] || 'Commune', 'data-tip2': bits.slice(1).join(' · ') }, s);
    });
    host.appendChild(s);
    return s;
  }

  /* ── map ─────────────────────────────────────────────────────── */
  function relLum(h) {
    var m = /^#([0-9a-fA-F]{6})$/.exec(h || '');
    if (!m) return null;
    var v = m[1], c = [0, 2, 4].map(function (i) {
      var x = parseInt(v.substr(i, 2), 16) / 255;
      return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  }
  function boundaryStroke(fill) {
    var L = relLum(fill), B = relLum(PAL.boundary);
    if (L == null || B == null) return PAL.boundary;
    var c = (Math.max(L, B) + 0.05) / (Math.min(L, B) + 0.05);
    return c >= 3 ? PAL.boundary : PAL.hollowEdge;
  }
  function mapPaths(host, opts) {
    opts = opts || {};
    var s = svg(C.w, C.h);
    s.setAttribute('aria-label', opts.label || 'Map of the 153 communes');
    var g = mk('g', { class: 'pan' }, s);
    ORDER.forEach(function (code) {
      var d = BY[code];
      if (!d) return;
      var p = mk('path', { d: d.path, 'fill-rule': 'evenodd', 'data-code': code, tabindex: -1 }, g);
      p.setAttribute('fill', opts.fill ? opts.fill(d) : GONE);
      p.setAttribute('stroke', opts.stroke || boundaryStroke(p.getAttribute('fill')));
      if (opts.tip !== false) {
        p.setAttribute('data-tip', d.n);
        p.setAttribute('data-tip2', tipOf(d));
      }
      if (opts.onEach) opts.onEach(p, d);
    });
    host.appendChild(s);
    return { svg: s, g: g };
  }

  function classDefs(s) {
    var defs = mk('defs', {}, s);
    var mk1 = function (id, angle, bg) {
      var p = mk('pattern', { id: id, width: 7, height: 7, patternUnits: 'userSpaceOnUse',
        patternTransform: 'rotate(' + angle + ')' }, defs);
      mk('rect', { width: 7, height: 7, fill: bg }, p);
      mk('line', { x1: 0, y1: 0, x2: 0, y2: 7, stroke: PAL.dots, 'stroke-width': 1.6,
        'stroke-opacity': .55 }, p);
    };
    mk1('cl1', 45, CLUSTER[1]);
    mk1('cl2', -45, CLUSTER[2]);
    var p3 = mk('pattern', { id: 'cl3', width: 7, height: 7, patternUnits: 'userSpaceOnUse' }, defs);
    mk('rect', { width: 7, height: 7, fill: CLUSTER[3] }, p3);
    mk('circle', { cx: 3.5, cy: 3.5, r: 1.5, fill: PAL.dots, 'fill-opacity': .55 }, p3);
  }
  function hatchDefs(s) {
    var defs = mk('defs', {}, s);
    var pat = mk('pattern', { id: 'hatch', width: 6, height: 6, patternUnits: 'userSpaceOnUse',
      patternTransform: 'rotate(45)' }, defs);
    mk('rect', { width: 6, height: 6, fill: PAL.na }, pat);
    mk('line', { x1: 0, y1: 0, x2: 0, y2: 6, stroke: PAL.hatchline, 'stroke-width': 2 }, pat);
  }

  /* ── layer colouring ─────────────────────────────────────────── */
  function layerFill(d, layer) {
    switch (layer) {
      case 'mpi14': return seqCol(d.m14);
      case 'mpi24': return seqCol(d.m24);
      case 'change': return divCol(d.dmp);
      case 'lisa': {
        if (d.st24 === 's' && d.q24 === 'HH') return HH;
        if (d.st24 === 's' && d.q24 === 'LL') return LL;
        return GONE;
      }
      case 'jobs': return d.jb == null ? 'url(#hatch)' : ochreCol(d.jb);
      case 'health': return d.ty === 'u' ? PAL.na : (d.hk == null ? 'url(#hatch)' : healthCol(d.hk));
      default: return GONE;
    }
  }
  function oneDef(d) {
    var sig = state.w === 'queen' ? d.lq24 !== 'NS' : d.lr24 !== 'NS';
    return d.st24 !== 's' && sig;
  }
  function layerStroke(d, layer) {
    if (layer === 'lisa' && oneDef(d)) return d.q24 === 'HH' ? HH : LL;
    return PAL.boundary;
  }
  function layerDash(d, layer) {
    return layer === 'lisa' && oneDef(d) ? '2.6 2' : null;
  }

  /* ── legend ──────────────────────────────────────────────────── */
  function buildLegend(host) {
    host.innerHTML = '';
    var L = state.layer;
    function grp(title) { var g = el('div', 'legend__grp'); g.appendChild(el('div', 'legend__t', title)); return g; }
    function row(g, colour, label, dashed, hatch) {
      var r = el('div', 'legend__row');
      var sw = el('span', 'legend__sw');
      if (hatch) { sw.style.background = 'repeating-linear-gradient(45deg,' + PAL.na + ' 0 3px,' + PAL.hatchline + ' 3px 5px)'; }
      else sw.style.background = colour;
      if (dashed) sw.style.border = '1.5px dashed ' + PAL.ink;
      r.appendChild(sw); r.appendChild(el('span', null, label)); g.appendChild(r);
    }
    if (L === 'mpi14' || L === 'mpi24') {
      var g1 = grp(L === 'mpi24' ? 'Index 2024' : 'Index 2014');
      [['< 0.01', SEQ[0]], ['0.01–0.02', SEQ[1]], ['0.02–0.035', SEQ[2]],
       ['0.035–0.05', SEQ[3]], ['0.05–0.075', SEQ[4]], ['≥ 0.075', SEQ[5]]].forEach(function (b) {
        row(g1, b[1], b[0]);
      });
      host.appendChild(g1);
      var g2 = grp('Not available');
      row(g2, GONE, 'value not available for this commune');
      host.appendChild(g2);
    } else if (L === 'change') {
      var g = grp('Absolute change, index points');
      [['decrease of 0.03 or more', DIV[0]], ['−0.03 to −0.015', DIV[1]], ['−0.015 to −0.004', DIV[2]],
       ['−0.004 to +0.004', DIV[3]], ['+0.004 to +0.015', DIV[4]], ['increase above +0.015', DIV[5]]]
        .forEach(function (b) { row(g, b[1], b[0]); });
      host.appendChild(g);
      var gn = el('p', 'legend__note', 'Terracotta marks an increase, teal a decrease. The neutral band is a change too small to separate from zero at this precision.');
      host.appendChild(gn);
    } else if (L === 'lisa') {
      var g = grp('Local Moran, 2024 · ' + (state.w === 'queen' ? 'Queen' : 'Rook') + ' weights');
      row(g, HH, 'High-High, both definitions');
      row(g, LL, 'Low-Low, both definitions');
      row(g, GONE, 'one definition only (dashed outline)', true);
      row(g, GONE, 'not demonstrated');
      host.appendChild(g);
      var gn = grp('Reading the layer');
      gn.appendChild(el('p', 'legend__note', 'Only adjusted significant clusters are coloured. A dashed outline marks a commune that holds under one neighbourhood definition; it is shown apart and never counted with the stable clusters.'));
      host.appendChild(gn);
    } else if (L === 'jobs') {
      var g = grp('Jobs per 1,000 residents');
      [['< 20', OCHRE[0]], ['20–40', OCHRE[1]], ['40–70', OCHRE[2]], ['70–120', OCHRE[3]], ['≥ 120', OCHRE[4]]]
        .forEach(function (b) { row(g, b[1], b[0]); });
      host.appendChild(g);
      var gn = grp('Not available');
      row(gn, null, 'no approved code match (8 communes)', false, true);
      host.appendChild(gn);
    } else if (L === 'health') {
      var g = grp('Weighted distance to a health centre, km');
      [['< 5 km', OCHRE[0]], ['5–6.5 km', OCHRE[1]], ['6.5–8.5 km', OCHRE[2]],
       ['8.5–11 km', OCHRE[3]], ['≥ 11 km', OCHRE[4]]]
        .forEach(function (b) { row(g, b[1], b[0]); });
      host.appendChild(g);
      var g2 = grp('Outside this layer');
      row(g2, PAL.na, 'urban commune, indicator not applicable');
      row(g2, null, 'rural, value not available', false, true);
      host.appendChild(g2);
    }
  }

  function htmlLegend(host, title, items) {
    /* The legend is a sibling of its figure, so a redraw has to clear the old one
       by name or a theme change would leave two legends stacked. */
    if (host.id) {
      Array.prototype.slice.call(host.parentNode.querySelectorAll('[data-for="' + host.id + '"]'))
        .forEach(function (old) { old.parentNode.removeChild(old); });
    }
    var box = el('div', 'legend__grp');
    if (host.id) box.setAttribute('data-for', host.id);
    box.style.marginTop = '10px';
    if (title) box.appendChild(el('div', 'legend__t', title));
    items.forEach(function (it) {
      var r = el('div', 'legend__row');
      var sw = el('span', 'legend__sw');
      if (it[3]) sw.className = 'legend__sw ' + it[3];
      else if (it[2]) sw.style.background = 'repeating-linear-gradient(45deg,' + PAL.na + ' 0 3px,' + PAL.hatchline + ' 3px 5px)';
      else sw.style.background = it[1];
      r.appendChild(sw); r.appendChild(el('span', null, it[0]));
      box.appendChild(r);
    });
    host.parentNode.insertBefore(box, host.nextSibling);
  }

  /* ── detail panel ────────────────────────────────────────────── */
  function dclWord(d) {
    return d.dcl === 'am' ? 'Improving' : d.dcl === 'st' ? 'Stagnant' : d.dcl === 'ag' ? 'Worsened' : NA;
  }
  function giWord(d) {
    if (d.gc === 'h') return 'Hot spot (Gi* ' + fx(d.gz, 2) + ')';
    if (d.gc === 'c') return 'Cold spot (Gi* ' + fx(d.gz, 2) + ')';
    return 'Not significant';
  }
  function detailRows(d) {
    var rows = [
      ['Province or prefecture', PROV[d.pv] || NA, 0],
      ['Settlement type', d.ty === 'u' ? 'Urban' : 'Rural', 0],
      ['Index 2014', fx(d.m14), d.m14 == null],
      ['Index 2024', fx(d.m24), d.m24 == null],
      ['Absolute change', d.dmp == null ? NA : (d.dmp > 0 ? '+' : d.dmp < 0 ? '\u2212' : '') + Math.abs(d.dmp).toFixed(4), d.dmp == null],
      ['Relative change', pct(d.dpc), d.dpc == null],
      ['Incidence 2024', pc(d.hd, 2), d.hd == null],
      ['Intensity 2024', pc(d.it, 2), d.it == null],
      ['Vulnerability 2024', pc(d.vu, 2), d.vu == null],
      ['Population 2024', n0(d.pp), d.pp == null]
    ];
    var rows2 = [
      ['HCP change class', dclWord(d), 0],
      ['LISA 2024', lisaWord(d, 2024), 0],
      ['Gi* 2024', giWord(d), 0],
      ['Employment density', d.jb == null ? 'Not available · no approved code match' : num(d.jb, 1) + ' per 1,000', d.jb == null],
      ['Health centre distance', d.hk == null ? (d.ty === 'u' ? 'Not applicable · urban' : 'Not available') : num(d.hk, 1) + ' km weighted', d.hk == null],
      ['Typology class', d.cl == null ? 'Not available · no approved code match' : 'Class ' + d.cl, d.cl == null]
    ];
    return { a: rows, b: rows2 };
  }
  function renderDetail() {
    var nameEl = document.getElementById('detailName');
    var metaEl = document.getElementById('detailMeta');
    var bodyEl = document.getElementById('detailBody');
    var d = state.sel ? BY[state.sel] : null;
    if (!d) {
      nameEl.textContent = 'Point at a commune';
      metaEl.textContent = 'Hover the map to read a value, or click to open the full record.';
      bodyEl.innerHTML = '<p class="detail__empty">No commune selected. Choose one on the map or through the search field. The map opens on the 2024 index so there is always a layer to read.</p>';
      return;
    }
    nameEl.textContent = d.n;
    metaEl.textContent = (PROV[d.pv] || '') + ' · ' + (d.ty === 'u' ? 'urban commune' : 'rural commune');
    var rows = detailRows(d);
    function dl(list) {
      var box = el('dl', 'dl');
      list.forEach(function (r) {
        var w = el('div');
        w.appendChild(el('dt', null, r[0]));
        var dd = el('dd', r[2] ? 'na' : null, r[1]);
        w.appendChild(dd); box.appendChild(w);
      });
      return box;
    }
    bodyEl.innerHTML = '';
    bodyEl.appendChild(el('div', 'detail__sec', 'Poverty'));
    bodyEl.appendChild(dl(rows.a));
    bodyEl.appendChild(el('div', 'detail__sec', 'Spatial, economic and typology'));
    bodyEl.appendChild(dl(rows.b));
    var tags = el('div');
    tags.style.marginTop = '10px';
    var k = lisaKey(d, 2024);
    if (k === 'HH') tags.appendChild(el('span', 'tag tag--hh', 'High-High cluster'));
    if (k === 'LL') tags.appendChild(el('span', 'tag tag--ll', 'Low-Low cluster'));
    if (k === 'ONE') tags.appendChild(el('span', 'tag', 'One definition only'));
    if (d.gc === 'h') tags.appendChild(el('span', 'tag tag--hh', 'Gi* hot spot'));
    if (d.gc === 'c') tags.appendChild(el('span', 'tag tag--ll', 'Gi* cold spot'));
    if (d.jb == null) tags.appendChild(el('span', 'tag tag--na', 'Economic data unavailable'));
    bodyEl.appendChild(tags);
    bodyEl.appendChild(el('p', 'note', 'Unavailable means the approved data package has no value for this commune in this analysis. It is never a zero.'));
  }

  function renderCompare() {
    var sel = document.getElementById('compareSelect');
    var box = document.getElementById('compareBody');
    box.innerHTML = '';
    if (!state.cmp || !state.sel || state.cmp === state.sel) return;
    var a = BY[state.sel], b = BY[state.cmp];
    if (!a || !b) return;
    var fields = [['Index 2014', 'm14', 4], ['Index 2024', 'm24', 4], ['Incidence 2024', 'hd', 2, '%'],
      ['Vulnerability 2024', 'vu', 2, '%'], ['Population 2024', 'pp', 0]];
    var wrap = el('div', 'cmp');
    [a, b].forEach(function (d) {
      var col = el('div');
      col.appendChild(el('h4', null, d.n));
      var dlx = el('dl', 'dl');
      fields.forEach(function (f) {
        var w = el('div');
        w.appendChild(el('dt', null, f[0]));
        w.appendChild(el('dd', d[f[1]] == null ? 'na' : null,
          d[f[1]] == null ? 'n/a' : (f[2] === 0 ? n0(d[f[1]]) : Number(d[f[1]]).toFixed(f[2]) + (f[3] || ''))));
        dlx.appendChild(w);
      });
      col.appendChild(dlx); wrap.appendChild(col);
    });
    box.appendChild(wrap);
  }

  /* ── main map ────────────────────────────────────────────────── */
  var mapRef = null;
  function paintMap() {
    if (!mapRef) return;
    mapRef.g.querySelectorAll('path').forEach(function (p) {
      var d = BY[p.getAttribute('data-code')];
      if (!d) return;
      p.setAttribute('fill', layerFill(d, state.layer));
      p.setAttribute('stroke', layerStroke(d, state.layer));
      var dash = layerDash(d, state.layer);
      if (dash) p.setAttribute('stroke-dasharray', dash); else p.removeAttribute('stroke-dasharray');
      p.classList.toggle('is-sel', state.sel === d.c);
    });
  }
  function applyZoom() {
    if (!mapRef) return;
    mapRef.g.setAttribute('transform', 'translate(' + state.tx + ' ' + state.ty + ') scale(' + state.k + ')');
  }
  function initMap() {
    var host = document.getElementById('map');
    if (!host) return;
    var made = mapPaths(host, {
      fill: function (d) { return layerFill(d, state.layer); },
      stroke: PAL.boundary
    });
    mapRef = made;
    hatchDefs(made.svg);
    var tip = document.getElementById('mapTip');
    var svgEl = made.svg;
    svgEl.style.cursor = 'grab';

    function pointToSvg(ev) {
      var r = svgEl.getBoundingClientRect();
      var x = (ev.clientX - r.left) / r.width * C.w;
      var y = (ev.clientY - r.top) / r.height * C.h;
      return { x: x, y: y, r: r };
    }
    function tipText(d) {
      var v;
      if (state.layer === 'mpi14') v = 'Index 2014 · ' + fx(d.m14);
      else if (state.layer === 'mpi24') v = 'Index 2024 · ' + fx(d.m24);
      else if (state.layer === 'change') v = 'Change · ' + (d.dmp > 0 ? '+' : d.dmp < 0 ? '\u2212' : '') + Math.abs(d.dmp).toFixed(4);
      else if (state.layer === 'lisa') v = lisaWord(d, 2024);
      else if (state.layer === 'jobs') v = d.jb == null ? 'Employment · not available' : 'Employment · ' + num(d.jb, 1) + ' per 1,000';
      else v = d.hk == null ? (d.ty === 'u' ? 'Health access · not applicable' : 'Health access · not available')
        : 'Health access · ' + num(d.hk, 1) + ' km';
      return '<b>' + esc(d.n) + '</b>' + esc(v);
    }
    svgEl.addEventListener('pointermove', function (ev) {
      var p = pointToSvg(ev);
      var target = ev.target.closest('path');
      if (!target || !target.getAttribute('data-code')) { tip.hidden = true; return; }
      var d = BY[target.getAttribute('data-code')];
      tip.innerHTML = tipText(d);
      tip.hidden = false;
      var hostRect = host.getBoundingClientRect();
      tip.style.left = (ev.clientX - hostRect.left) + 'px';
      tip.style.top = (ev.clientY - hostRect.top) + 'px';
      svgEl.querySelectorAll('path.is-hover').forEach(function (n) { n.classList.remove('is-hover'); });
      target.classList.add('is-hover');
    });
    svgEl.addEventListener('pointerleave', function () { tip.hidden = true; });

    var drag = null;
    svgEl.addEventListener('pointerdown', function (ev) {
      var t = ev.target.closest('path');
      drag = { x: ev.clientX, y: ev.clientY, tx: state.tx, ty: state.ty, moved: false, code: t && t.getAttribute('data-code') };
      svgEl.setPointerCapture(ev.pointerId);
      svgEl.style.cursor = 'grabbing';
    });
    svgEl.addEventListener('pointermove', function (ev) {
      if (!drag) return;
      var dx = ev.clientX - drag.x, dy = ev.clientY - drag.y;
      if (Math.abs(dx) + Math.abs(dy) > 4) drag.moved = true;
      if (!drag.moved || state.k === 1) return;
      var r = svgEl.getBoundingClientRect();
      state.tx = drag.tx + dx / r.width * C.w;
      state.ty = drag.ty + dy / r.height * C.h;
      applyZoom();
    });
    svgEl.addEventListener('pointerup', function (ev) {
      svgEl.style.cursor = 'grab';
      if (drag && !drag.moved && drag.code) selectCommune(drag.code);
      drag = null;
    });
    svgEl.addEventListener('wheel', function (ev) {
      ev.preventDefault();
      var f = ev.deltaY < 0 ? 1.18 : 1 / 1.18;
      zoomAt(f, ev);
    }, { passive: false });

    function zoomAt(f, ev) {
      var nk = Math.min(8, Math.max(1, state.k * f));
      if (nk === state.k) return;
      var r = svgEl.getBoundingClientRect();
      var cx = ev ? (ev.clientX - r.left) / r.width * C.w : C.w / 2;
      var cy = ev ? (ev.clientY - r.top) / r.height * C.h : C.h / 2;
      var k2 = nk / state.k;
      state.tx = cx - k2 * (cx - state.tx);
      state.ty = cy - k2 * (cy - state.ty);
      state.k = nk;
      if (state.k === 1) { state.tx = 0; state.ty = 0; }
      applyZoom();
    }
    document.getElementById('zoomIn').addEventListener('click', function () { zoomAt(1.35); });
    document.getElementById('zoomOut').addEventListener('click', function () { zoomAt(1 / 1.35); });
    document.getElementById('zoomReset').addEventListener('click', function () {
      state.k = 1; state.tx = 0; state.ty = 0; applyZoom();
    });
    document.getElementById('layerSelect').addEventListener('change', function (ev) {
      state.layer = ev.target.value;
      document.getElementById('weightsCtl').hidden = state.layer !== 'lisa';
      paintMap(); buildLegend(document.getElementById('mapLegend'));
    });
    document.querySelectorAll('#weightsCtl .seg button').forEach(function (b) {
      b.addEventListener('click', function () {
        state.w = b.getAttribute('data-w');
        document.querySelectorAll('#weightsCtl .seg button').forEach(function (x) {
          var on = x === b;
          x.classList.toggle('is-on', on);
          x.setAttribute('aria-checked', on ? 'true' : 'false');
        });
        paintMap();
        buildLegend(document.getElementById('mapLegend'));
      });
    });
    paintMap();
  }

  function selectCommune(code) {
    state.sel = code;
    paintMap();
    renderDetail();
    var cs = document.getElementById('communeSearch');
    if (cs) cs.value = BY[code] ? BY[code].n : '';
    var sel = document.getElementById('compareSelect');
    if (sel && sel.value) { state.cmp = sel.value; renderCompare(); }
  }

  /* ── search ──────────────────────────────────────────────────── */
  function initSearch() {
    var input = document.getElementById('communeSearch');
    var list = document.getElementById('suggest');
    if (!input) return;
    var items = C.communes.slice().sort(function (a, b) { return a.n.localeCompare(b.n); });
    var idx = -1;
    function close() { list.hidden = true; list.innerHTML = ''; idx = -1; }
    function render(q) {
      var hits = items.filter(function (d) { return norm(d.n).indexOf(norm(q)) > -1; }).slice(0, 8);
      list.innerHTML = '';
      if (!hits.length) { close(); return; }
      hits.forEach(function (d) {
        var li = el('li');
        li.innerHTML = esc(d.n) + '<small>' + esc(PROV[d.pv]) + ' · ' + (d.ty === 'u' ? 'urban' : 'rural') + '</small>';
        li.setAttribute('role', 'option');
        li.addEventListener('mousedown', function (ev) { ev.preventDefault(); selectCommune(d.c); close(); });
        list.appendChild(li);
      });
      list.hidden = false;
      idx = -1;
    }
    input.addEventListener('input', function () { render(input.value); });
    input.addEventListener('focus', function () { if (input.value) render(input.value); });
    input.addEventListener('blur', function () { setTimeout(close, 120); });
    input.addEventListener('keydown', function (ev) {
      var lis = list.querySelectorAll('li');
      if (ev.key === 'ArrowDown' && lis.length) { ev.preventDefault(); idx = Math.min(idx + 1, lis.length - 1); }
      else if (ev.key === 'ArrowUp' && lis.length) { ev.preventDefault(); idx = Math.max(idx - 1, 0); }
      else if (ev.key === 'Enter') {
        ev.preventDefault();
        if (idx >= 0 && lis[idx]) lis[idx].dispatchEvent(new MouseEvent('mousedown'));
        else if (lis[0]) lis[0].dispatchEvent(new MouseEvent('mousedown'));
        return;
      } else if (ev.key === 'Escape') { close(); return; }
      lis.forEach(function (li, i) { li.classList.toggle('is-on', i === idx); });
    });
  }

  /* ── compare select ──────────────────────────────────────────── */
  function initCompare() {
    var sel = document.getElementById('compareSelect');
    if (!sel) return;
    C.communes.slice().sort(function (a, b) { return a.n.localeCompare(b.n); }).forEach(function (d) {
      var o = document.createElement('option');
      o.value = d.c; o.textContent = d.n;
      sel.appendChild(o);
    });
    sel.addEventListener('change', function () {
      state.cmp = sel.value;
      renderCompare();
    });
  }

  /* ── chapter figures ─────────────────────────────────────────── */
  function drawHero() {
    var host = document.getElementById('heroMap');
    if (!host) return;
    var made = mapPaths(host, {
      fill: function (d) { return seqCol(d.m24); },
      stroke: PAL.paper,
      title: false
    });
    made.svg.querySelectorAll('path').forEach(function (p, i) {
      p.style.opacity = '0';
      p.style.transition = 'opacity .5s ease ' + Math.min(1200, i * 4) + 'ms';
      requestAnimationFrame(function () { p.style.opacity = '1'; });
    });
  }
  function drawRegion() {
    var host = document.getElementById('figRegion');
    if (!host) return;
    var s = svg(C.w, C.h, null, 'Map of the 153 communes of Casablanca-Settat, with urban communes in cool grey and rural communes in warm grey, labelled by province');
    var g = mk('g', {}, s);
    ORDER.forEach(function (code) {
      var d = BY[code];
      if (!d) return;
      var p = mk('path', { d: d.path, 'fill-rule': 'evenodd' }, g);
      p.setAttribute('fill', d.ty === 'u' ? PAL.urban : PAL.rural);
      p.setAttribute('stroke', boundaryStroke(d.ty === 'u' ? PAL.urban : PAL.rural));
      p.setAttribute('stroke-width', '0.8');
      p.setAttribute('data-tip', d.n + ' · ' + PROV[d.pv]);
      p.setAttribute('data-tip2', tipOf(d));
    });
    // province labels at the centroid of their communes
    PROV.forEach(function (name, pi) {
      var cs = C.communes.filter(function (d) { return d.pv === pi && d.lx != null; });
      if (!cs.length) return;
      var mx = cs.reduce(function (a, d) { return a + d.lx; }, 0) / cs.length;
      var my = cs.reduce(function (a, d) { return a + d.ly; }, 0) / cs.length;
      var t = txt(s, mx, my, name.toUpperCase(), { 'text-anchor': 'middle', class: 'chartlab' });
      t.setAttribute('font-size', '13');
      t.setAttribute('letter-spacing', '0.08em');
      t.setAttribute('fill', PAL.ink);
      t.setAttribute('stroke', PAL.paper);
      t.setAttribute('stroke-width', '3');
      t.setAttribute('paint-order', 'stroke');
    });
    host.appendChild(s);
    htmlLegend(host, 'Settlement type', [
      ['Urban commune', PAL.urban], ['Rural commune', PAL.rural]
    ]);
  }
  function narrow() { return window.matchMedia('(max-width:599px)').matches; }
  function figNote(host, text) {
    var p = el('p', 'fig__note', text);
    host.appendChild(p);
    return p;
  }
  function drawUrbanRural() {
    var host = document.getElementById('figUrbanRural');
    if (!host) return;
    var u = C.communes.filter(function (d) { return d.ty === 'u'; }).length;
    var r = C.communes.filter(function (d) { return d.ty === 'r'; }).length;
    var total = u + r;
    var wrap = el('div', 'ur');
    wrap.setAttribute('role', 'img');
    wrap.setAttribute('aria-label', 'Bar showing the share of the 153 communes of the region that are urban (' + u + ') and rural (' + r + ').');
    var title = el('div', 'ur__title', 'Share of the 153 communes');
    var row = el('div', 'ur__row');
    row.appendChild(el('span', '', 'Urban \u00b7 ' + u));
    row.appendChild(el('span', '', 'Rural \u00b7 ' + r));
    var bar = el('div', 'ur__bar');
    var bu = el('i'); bu.style.width = (u / total * 100) + '%'; bu.style.background = PAL.teal;
    var br = el('i'); br.style.width = (r / total * 100) + '%'; br.style.background = PAL.ochre;
    bar.appendChild(bu); bar.appendChild(br);
    wrap.appendChild(title); wrap.appendChild(row); wrap.appendChild(bar);
    host.appendChild(wrap);
    figNote(host, 'Urban communes are 19% of the region\u2019s communes and hold most of its population; the analyses in chapters 5 to 7 apply to the 145 communes with an approved code match.');
  }
  /* ── theme change: every figure is drawn from the palette, so redraw ── */
  function redrawAll() {
    ['heroMap', 'figRegion', 'figUrbanRural'].concat(CHART_HOSTS).forEach(function (id) {
      var h = document.getElementById(id);
      if (h) h.innerHTML = '';
    });
    drawHero();
    drawRegion();
    drawUrbanRural();
    paintMap();
    buildLegend(document.getElementById('mapLegend'));
    drawCharts();
  }

  function drawCharts() {
    var host;
    CHART_HOSTS.forEach(function (id) { clearFigState(document.getElementById(id)); });
    if ((host = document.getElementById('figDumbbell')) && D.overview_metrics) {
      var reg = D.overview_metrics.region;
      dumbbell(host, reg.ensemble['2014'].mpi, reg.ensemble['2024'].mpi, ['2014', '2024'],
        { delta: 'The index is a value between 0 and 1. Both values are official regional aggregates for the two reference years.' });
    }
    if ((host = document.getElementById('figComponents')) && D.overview_metrics) {
      componentPanels(host, D.overview_metrics.region);
    }
    if ((host = document.getElementById('figRuralUrban')) && D.overview_metrics) {
      ruralUrban(host, D.overview_metrics.region);
    }
    if ((host = document.getElementById('figProvince')) && D.province_summary) {
      provinceChart(host, D.province_summary);
    }
    if ((host = document.getElementById('figDist')) && D.overview_metrics) {
      distChart(host, D.overview_metrics.commune_distribution);
    }
    if ((host = document.getElementById('figJobs')) && D.economic_relationships) {
      var pts = D.economic_relationships.points.filter(function (p) { return p.jobs_per_1000 != null && p.mpi_2024 != null; })
        .map(function (p) {
          return { x: p.jobs_per_1000, y: p.mpi_2024,
            c: p.commune_type === 'Urbain' ? PAL.teal : PAL.ochre,
            t: p.short_name + ' · ' + num(p.jobs_per_1000, 1) + ' per 1,000 · index ' + fx(p.mpi_2024) };
        });
      scatter(host, pts, { xlog: true, xlab: 'Jobs per 1,000 residents (log scale)',
        ylab: 'Index 2024', ydec: 3, h: 400,
        label: 'Jobs per 1,000 residents against the 2024 poverty index, for the 145 communes with an approved code match' });
    }
    if ((host = document.getElementById('figJobsSplit')) && D.economic_relationships) {
      var all = D.economic_relationships.points;
      var usable = all.filter(function (p) { return p.jobs_per_1000 != null && p.mpi_2024 != null; });
      var shared = {
        xmin: Math.max(1, Math.floor(Math.min.apply(null, usable.map(function (p) { return p.jobs_per_1000; })))),
        xmax: Math.ceil(Math.max.apply(null, usable.map(function (p) { return p.jobs_per_1000; }))),
        ymin: 0,
        ymax: Math.ceil(Math.max.apply(null, usable.map(function (p) { return p.mpi_2024; })) * 100) / 100
      };
      [['Rural', 'Rural', PAL.ochre], ['Urban', 'Urbain', PAL.teal]].forEach(function (grp) {
        var wrap = el('div');
        wrap.style.marginBottom = '26px';
        var h = el('h4', 'charttitle', grp[0] + ' communes · n = ' + all.filter(function (p) {
          return p.commune_type === grp[1] && p.jobs_per_1000 != null; }).length);
        h.style.font = '600 13px var(--sans)';
        h.style.margin = '0 0 6px';
        wrap.appendChild(h);
        var sub = el('div');
        wrap.appendChild(sub);
        host.appendChild(wrap);
        var pts = all.filter(function (p) { return p.commune_type === grp[1] && p.jobs_per_1000 != null && p.mpi_2024 != null; })
          .map(function (p) { return { x: p.jobs_per_1000, y: p.mpi_2024, c: grp[2],
            t: p.short_name + ' · index ' + fx(p.mpi_2024) }; });
        scatter(sub, pts, { xlog: true, xlab: 'Jobs per 1,000 (log)', ylab: 'Index 2024', ydec: 3, h: 320,
          xmin: shared.xmin, xmax: shared.xmax, ymin: shared.ymin, ymax: shared.ymax,
          label: grp[0] + ' communes: jobs per 1,000 residents against the 2024 poverty index, ' +
            pts.length + ' communes, drawn on the same axes as the other panel' });
      });
      var note = el('p', 'chartlab', 'One scale for both panels: the horizontal and vertical ranges are set by the 145 communes together, so the two clouds can be read against each other.');
      note.style.margin = '0';
      host.appendChild(note);
    }
    if ((host = document.getElementById('figHealth')) && D.healthcare_accessibility) {
      var hp = D.healthcare_accessibility.points.filter(function (p) {
        return p.health_km_weighted != null && p.mpi_2024 != null; })
        .map(function (p) { return { x: p.health_km_weighted, y: p.mpi_2024, c: PAL.teal,
          t: p.short_name + ' · ' + num(p.health_km_weighted, 1) + ' km · index ' + fx(p.mpi_2024) }; });
      scatter(host, hp, { xlab: 'Weighted distance to a health centre (km)', ylab: 'Index 2024', ydec: 3, h: 400,
        label: 'Weighted distance to the nearest health centre against the 2024 poverty index, for the 124 rural communes' });
    }
    if ((host = document.getElementById('figClusterMap'))) {
      var made = mapPaths(host, {
        label: 'Map of the 145 classified communes, three territorial classes, with the 8 communes that have no approved code match shown hatched',
        fill: function (d) { return d.cl == null ? 'url(#hatch)' : 'url(#cl' + d.cl + ')'; },
        stroke: PAL.boundary
      });
      classDefs(made.svg);
      hatchDefs(made.svg);
      htmlLegend(host, 'Typology class', [
        ['Class 1 · 39 communes', CLUSTER[1], false, 'sw-cl1'],
        ['Class 2 · 24 communes', CLUSTER[2], false, 'sw-cl2'],
        ['Class 3 · 82 communes', CLUSTER[3], false, 'sw-cl3'],
        ['No approved code match · no class', null, true]
      ]);
    }
    if ((host = document.getElementById('figProfile')) && D.pca_components) {
      profileChart(host, D.pca_components.clustering.clusters);
    }
    if ((host = document.getElementById('figClassMpi')) && D.pca_components) {
      classMpiChart(host, D.pca_components.clustering.clusters);
    }
  }

  var VARS = [
    ['population', 'Population (median)', 0],
    ['household_size', 'Household size (median)', 1],
    ['jobs_per_1000', 'Jobs per 1,000 (median)', 1],
    ['forprofit_per_1000', 'For-profit establishments per 1,000', 1],
    ['share_services_pct', 'Services, % of establishments', 1],
    ['share_industry_pct', 'Industry, % of establishments', 1],
    ['share_size_10_plus_pct', 'Establishments of 10+ jobs, %', 1],
    ['mpi_2024', 'Index 2024 \u00b7 not used in the clustering', 4]
  ];
  function profileChart(host, clusters) {
    var NB = narrow();
    var padL = NB ? 430 : 250, padR = NB ? 140 : 90;
    var pitch = NB ? 100 : 62, barPitch = NB ? 28 : 15, barH = NB ? 18 : 11;
    var GAP = NB ? 58 : 36, yTop = NB ? 54 : 40;
    var W = 900, H = yTop + VARS.length * pitch + GAP + (NB ? 24 : 18);
    var s = svg(W, H, 'chartwide', 'Median values of the seven clustering variables and of the 2024 index for each of the three territorial classes, 145 classified communes');
    classDefs(s);
    VARS.forEach(function (v, i) {
      var last = i === VARS.length - 1;
      var y = yTop + i * pitch + (last ? GAP : 0);
      var vals = clusters.map(function (c) { return c.medians[v[0]]; });
      var max = Math.max.apply(null, vals) * 1.05;
      if (last) {
        /* the index took no part in the clustering: a rule sets it apart from the inputs */
        var rule = y - (NB ? 40 : 26);
        mk('line', { x1: 0, x2: W, y1: rule, y2: rule, class: 'gridline' }, s);
      }
      txt(s, 0, y + 4, v[1], { class: 'chartlab' });
      clusters.forEach(function (c, j) {
        var val = c.medians[v[0]];
        var w = Math.max(2, (val / max) * (W - padL - padR));
        var by = y + 10 + j * barPitch;
        mk('rect', { x: padL, y: by, width: w, height: barH, fill: 'url(#cl' + c.id + ')' }, s);
        txt(s, padL + w + 8, by + barH - 4, v[2] === 0 ? n0(val) : val.toFixed(v[2]), { class: 'chartval' });
      });
    });
    host.appendChild(s);
    var note2 = el('p', 'chartlab', 'Class 1 teal \u00b7 class 2 ochre \u00b7 class 3 slate. A median of 0.0 means most communes in the class have none of that kind of establishment; it is a value, not a missing one. Below the rule is the 2024 poverty index, which took no part in the clustering: it describes what the classes turn out to mean, not how they were formed.');
    note2.style.margin = '10px 0 0';
    host.appendChild(note2);
  }
  function classMpiChart(host, clusters) {
    var W = 900, H = 260, padL = 60, padB = 46, padT = 30, s = svg(W, H, 'chartwide ntype', 'Median 2024 index and interquartile range for each of the three territorial classes');
    var max = Math.max.apply(null, clusters.map(function (c) { return c.mpi_2024_quartiles[1]; })) * 1.25;
    var bw = (W - padL - 40) / clusters.length;
    clusters.forEach(function (c, i) {
      var x = padL + i * bw + bw * 0.2;
      var q1 = c.mpi_2024_quartiles[0], q3 = c.mpi_2024_quartiles[1];
      var med = c.medians.mpi_2024;
      var y = function (v) { return H - padB - (v / max) * (H - padT - padB); };
      var dash = c.id === 1 ? 'none' : (c.id === 2 ? '7 4' : '2 3');
      mk('line', { x1: x + 40, x2: x + 40, y1: y(q1), y2: y(q3), stroke: CLUSTER[c.id], 'stroke-width': 8,
        'stroke-dasharray': dash, 'stroke-linecap': 'butt' }, s);
      mk('circle', { cx: x + 40, cy: y(med), r: 6, fill: PAL.hollow, stroke: CLUSTER[c.id], 'stroke-width': 2.5 }, s);
      txt(s, x + 40, y(q3) - 10, fx(q3), { 'text-anchor': 'middle', class: 'chartval' });
      txt(s, x + 40, y(q1) + 20, fx(q1), { 'text-anchor': 'middle', class: 'chartval' });
      txt(s, x + 40, H - padB + 20, 'Class ' + c.id + ' · n = ' + c.n, { 'text-anchor': 'middle', class: 'chartlab' });
    });
    mk('line', { x1: padL, x2: W - 40, y1: H - padB, y2: H - padB, class: 'axis' }, s);
    txt(s, 0, 18, 'Interquartile range and median of the index, by class', { class: 'charttitle' });
    host.appendChild(s);
  }

  /* ── navigation and progress ─────────────────────────────────── */
  function initNav() {
    var links = Array.prototype.slice.call(document.querySelectorAll('.nav a'));
    var secs = links.map(function (a) { return document.querySelector(a.getAttribute('href')); });
    var bar = document.getElementById('progressBar');
    /* the document height is a layout read; it used to be taken on every scroll
       event, which forced a layout inside every animation frame. Cached here and
       invalidated on resize and on any change to the page's height. */
    var docH = 0, barW = -1, tops = [];
    function measure() {
      docH = document.documentElement.scrollHeight - window.innerHeight;
      tops = secs.map(function (s) { return s ? s.offsetTop : 0; });
    }
    function onScroll() {
      var y = window.scrollY + 120, best = -1;
      for (var i = 0; i < tops.length; i++) { if (tops[i] <= y) best = i; }
      links.forEach(function (a, i) { a.classList.toggle('is-here', i === best); });
      var w = Math.min(100, Math.max(0, (window.scrollY / (docH || 1)) * 100));
      if (bar && Math.abs(w - barW) > 0.1) { barW = w; bar.style.width = w + '%'; }
    }
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', function () { measure(); onScroll(); }, { passive: true });
    if ('ResizeObserver' in window) new ResizeObserver(measure).observe(document.body);
    measure();
    onScroll();
  }

  /* ── loading and error states ────────────────────────────────── */
  var CHART_HOSTS = ['figDumbbell', 'figComponents', 'figRuralUrban', 'figProvince', 'figDist',
    'figJobs', 'figJobsSplit', 'figHealth', 'figClusterMap', 'figProfile', 'figClassMpi'];
  function setFigState(host, msg) {
    if (!host) return;
    var p = host.querySelector('.figstate');
    if (!p) { p = el('p', 'figstate'); host.appendChild(p); }
    p.textContent = msg;
  }
  function clearFigState(host) {
    var p = host && host.querySelector('.figstate');
    if (p) p.parentNode.removeChild(p);
  }

  /* ── boot ────────────────────────────────────────────────────── */
  function boot() {
    if (!window.CASA || !CASA.communes) {
      var m = document.getElementById('map');
      if (m) { m.innerHTML = ''; setFigState(m, 'The map data could not be loaded. Reload the page.'); }
      return;
    }
    CHART_HOSTS.forEach(function (id) { setFigState(document.getElementById(id), 'Loading data…'); });
    drawHero();
    drawRegion();
    drawUrbanRural();
    initMap();
    buildLegend(document.getElementById('mapLegend'));
    initSearch();
    initCompare();
    renderDetail();
    initNav();
    load().then(function () {
      drawCharts();
      CHART_HOSTS.forEach(function (id) {
        var h = document.getElementById(id);
        if (h && !h.querySelector('svg')) setFigState(h, 'This figure could not be loaded. Reload the page.');
      });
      var mq = window.matchMedia('(max-width:599px)');
      var last = mq.matches;
      var onChange = function (e) {
        if (e.matches === last) return;
        last = e.matches;
        ['figDumbbell', 'figComponents', 'figRuralUrban', 'figProvince', 'figDist', 'figJobs',
          'figJobsSplit', 'figHealth', 'figClusterMap', 'figProfile', 'figClassMpi'].forEach(function (id) {
          var h = document.getElementById(id);
          if (h) h.innerHTML = '';
        });
        drawCharts();
      };
      if (mq.addEventListener) mq.addEventListener('change', onChange);
      else if (mq.addListener) mq.addListener(onChange);
      document.addEventListener('themechange', function () {
        syncPal();
        redrawAll();
      });
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
