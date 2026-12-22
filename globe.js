/* Descent: a scroll-driven globe that turns to Morocco and closes in on the region.
   Drawn on a 2D canvas from Natural Earth 110m country outlines (public domain).
   The only numbers on screen are the published census figures; the "km across"
   readout is the width of the visible frame, computed from the projection. */
(function () {
  var wrap = document.getElementById("descent");
  if (!wrap) return;
  var cvs = document.getElementById("globe");
  if (!cvs || !cvs.getContext) return;
  var ctx = cvs.getContext("2d");

  var spanEl = document.getElementById("globeSpan");
  var hintEl = document.getElementById("globeHint");
  var landEl = document.getElementById("globeLand");
  var barEl = document.getElementById("globeBar");
  var lvlEl = document.getElementById("globeLvl");
  var lvlEls = [].slice.call(document.querySelectorAll(".descent__steps span"));

  var COUNTRIES = (window.WORLD || []);
  /* Morocco is drawn from its own boundary data, at the extent Morocco draws itself:
     c = country rings, s = Casablanca-Settat, k = its outline, i = its region borders */
  var GEO = window.GEO || { c: [], s: [], k: [], i: [] };
  var CITIES = [
    { name: "Casablanca", lon: -7.5898, lat: 33.5731 },
    { name: "Settat", lon: -7.6167, lat: 33.0 }
  ];
  var REGION = { lon: -7.7, lat: 32.7 };

  /* Each level gets a travel leg and then a plateau, so it settles before the next one starts. */
  var KEYS = [
    { p: 0.00, lon: -26, lat: 14, z: 1.0 },
    { p: 0.09, lon: -20, lat: 13, z: 1.03 },
    { p: 0.27, lon: 4, lat: 12, z: 1.35 },
    { p: 0.35, lon: -1, lat: 16, z: 1.40 },
    { p: 0.55, lon: -8.6, lat: 29.6, z: 8.4 },
    { p: 0.62, lon: -8.6, lat: 29.6, z: 8.8 },
    { p: 0.78, lon: -8.2, lat: 29.5, z: 9.7 },
    { p: 0.82, lon: -8.1, lat: 29.7, z: 9.95 },
    { p: 0.97, lon: -7.9, lat: 33.05, z: 62 }
  ];

  var RAD = Math.PI / 180;
  var EARTH_KM = 6371;
  var W = 0, H = 0, DPR = 1, cx = 0, cy = 0, base = 0;
  var p = 0, visible = false, raf = 0;
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  var COL = {};
  function readColours() {
    var s = getComputedStyle(document.documentElement);
    COL.ink = s.getPropertyValue("--ink").trim() || "#1a1a17";
    COL.paper = s.getPropertyValue("--paper").trim() || "#f1eee7";
    COL.rule = s.getPropertyValue("--rule").trim() || "#dcd8ce";
    COL.faint = s.getPropertyValue("--ink-faint").trim() || "#8a8578";
    COL.accent = s.getPropertyValue("--accent").trim() || "#b4462f";
    COL.accent2 = s.getPropertyValue("--accent-2").trim() || "#2f6b53";
    COL.mono = s.getPropertyValue("--mono").trim() || "ui-monospace, monospace";
  }

  function smooth(t) { return t * t * (3 - 2 * t); }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function lerp(a, b, t) { return a + (b - a) * t; }

  function camera(prog) {
    var i = 0;
    while (i < KEYS.length - 2 && prog > KEYS[i + 1].p) i++;
    var a = KEYS[i], b = KEYS[i + 1];
    var t = smooth(clamp((prog - a.p) / (b.p - a.p), 0, 1));
    var lon = lerp(a.lon, b.lon, t);
    var lat = lerp(a.lat, b.lat, t);
    var z = Math.exp(lerp(Math.log(a.z), Math.log(b.z), t));
    return { lon: lon, lat: lat, scale: base * z, z: z };
  }

  function project(lon, lat, cam) {
    var l0 = cam.lon * RAD, p0 = cam.lat * RAD, l1 = lon * RAD, p1 = lat * RAD;
    var cosc = Math.sin(p0) * Math.sin(p1) + Math.cos(p0) * Math.cos(p1) * Math.cos(l1 - l0);
    var x = Math.cos(p1) * Math.sin(l1 - l0);
    var y = Math.cos(p0) * Math.sin(p1) - Math.sin(p0) * Math.cos(p1) * Math.cos(l1 - l0);
    var len = Math.sqrt(x * x + y * y);
    if (cosc < 0 && len > 0) { x /= len; y /= len; } /* fold hidden points onto the limb */
    return [cx + cam.scale * x, cy - cam.scale * y, cosc];
  }

  function ringPath(ring, cam) {
    tracePath(ring, cam, true);
  }
  /* Append a ring (or an open chain when close is false) to the current path.
     project() folds points behind the globe onto the limb, so a ring that straddles
     the horizon must never be closed with a straight chord across the disc: each run of
     visible points is closed with an arc along the limb instead, and a ring with nothing
     visible is not drawn at all. (project returns the raw cosine, so visibility is > 0.) */
  function tracePath(pts, cam, close) {
    var i, m, q, n = pts.length, vis = [], any = false, anchor = -1;
    for (i = 0; i < n; i++) {
      q = project(pts[i][0], pts[i][1], cam);
      if (q[2] > 0) any = true; else anchor = i;
      vis.push(q);
    }
    if (close) {
      if (!any) return false;
      if (anchor < 0) {
        for (i = 0; i < n; i++) {
          q = vis[i];
          if (i === 0) ctx.moveTo(q[0], q[1]); else ctx.lineTo(q[0], q[1]);
        }
        ctx.closePath();
        return true;
      }
      var run = [], emitted = 0;
      var emit = function () {
        if (run.length > 1) {
          var a = run[0], b = run[run.length - 1];
          ctx.moveTo(a[0], a[1]);
          for (m = 1; m < run.length; m++) ctx.lineTo(run[m][0], run[m][1]);
          var a1 = Math.atan2(b[1] - cy, b[0] - cx);
          var a2 = Math.atan2(a[1] - cy, a[0] - cx);
          var d = a2 - a1;
          while (d > Math.PI) d -= Math.PI * 2;
          while (d < -Math.PI) d += Math.PI * 2;
          ctx.arc(cx, cy, cam.scale, a1, a2, d < 0);
          ctx.closePath();
          emitted++;
        }
        run = [];
      };
      for (i = 1; i <= n; i++) {
        q = vis[(anchor + i) % n];
        if (q[2] > 0) run.push(q); else emit();
      }
      emit();
      return emitted > 0;
    }
    var pen = false;
    for (i = 0; i < n; i++) {
      q = vis[i];
      if (q[2] <= 0) { pen = false; continue; }
      if (pen) ctx.lineTo(q[0], q[1]); else { ctx.moveTo(q[0], q[1]); pen = true; }
    }
    return true;
  }

  function drawGraticule(cam) {
    ctx.strokeStyle = COL.rule;
    ctx.lineWidth = 1;
    ctx.globalAlpha = 0.55;
    var step = 30, a, b, i, q;
    for (a = -180; a < 180; a += step) {
      ctx.beginPath();
      for (b = -80; b <= 80; b += 4) {
        q = project(a, b, cam);
        if (b === -80) ctx.moveTo(q[0], q[1]); else ctx.lineTo(q[0], q[1]);
      }
      ctx.stroke();
    }
    for (b = -60; b <= 60; b += step) {
      ctx.beginPath();
      for (a = -180; a <= 180; a += 4) {
        q = project(a, b, cam);
        if (a === -180) ctx.moveTo(q[0], q[1]); else ctx.lineTo(q[0], q[1]);
      }
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  function drawCountries(cam) {
    var i, j, c, rings;
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, cam.scale, 0, Math.PI * 2);
    ctx.clip();
    ctx.fillStyle = COL.ink;
    ctx.strokeStyle = COL.paper;
    ctx.lineWidth = cam.z > 2 ? 0.8 : 0.6;
    for (i = 0; i < COUNTRIES.length; i++) {
      c = COUNTRIES[i];
      rings = c.r;
      /* one path for every ring so a country made of two parts fills without a seam */
      ctx.beginPath();
      for (j = 0; j < rings.length; j++) tracePath(rings[j], cam, true);
      ctx.fill();
      ctx.beginPath();
      if (c.b) {
        /* a country drawn to its own extent: stroke only the outer boundary */
        for (j = 0; j < c.b.length; j++) tracePath(c.b[j], cam, false);
      } else {
        for (j = 0; j < rings.length; j++) tracePath(rings[j], cam, true);
      }
      ctx.stroke();
    }
    /* Morocco, at the extent Morocco draws itself */
    if (GEO.c.length) {
      ctx.beginPath();
      for (i = 0; i < GEO.c.length; i++) tracePath(GEO.c[i], cam, true);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawMorocco(cam, prog) {
    if (!GEO.c.length || prog < 0.40) return;
    var a = clamp((prog - 0.42) / 0.10, 0, 1);
    ctx.globalAlpha = a;
    ctx.fillStyle = COL.accent;
    ctx.beginPath();
    for (var i = 0; i < GEO.c.length; i++) tracePath(GEO.c[i], cam, true);
    ctx.fill();
    ctx.strokeStyle = COL.paper;
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    for (i = 0; i < GEO.k.length; i++) tracePath(GEO.k[i], cam, false);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  /* the regions step: their borders, then every region but one falls back to ink */
  function drawRegionBorders(cam, prog) {
    if (!GEO.c.length) return;
    var b = clamp((prog - 0.60) / 0.10, 0, 1);
    if (b > 0) {
      ctx.globalAlpha = b;
      ctx.strokeStyle = COL.paper;
      ctx.lineWidth = cam.z > 20 ? 1.2 : 0.9;
      ctx.beginPath();
      for (var i = 0; i < GEO.i.length; i++) tracePath(GEO.i[i], cam, false);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
    var d = clamp((prog - 0.82) / 0.08, 0, 1);
    if (d > 0) {
      ctx.globalAlpha = d;
      ctx.fillStyle = COL.ink;
      ctx.beginPath();
      for (i = 0; i < GEO.c.length; i++) tracePath(GEO.c[i], cam, true);
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.fillStyle = COL.accent;
      ctx.beginPath();
      for (i = 0; i < GEO.s.length; i++) tracePath(GEO.s[i], cam, true);
      ctx.fill();
      ctx.strokeStyle = COL.paper;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      for (i = 0; i < GEO.s.length; i++) tracePath(GEO.s[i], cam, true);
      ctx.stroke();
    }
  }

  function drawRegion(cam, prog) {
    if (!GEO.s.length || prog < 0.88) return;
    var a = clamp((prog - 0.88) / 0.05, 0, 1);
    /* where the region sits on screen, so the label rides above it at any zoom */
    var minx = 1e9, maxx = -1e9, miny = 1e9, maxy = -1e9;
    for (var i = 0; i < GEO.s.length; i++) {
      for (var k = 0; k < GEO.s[i].length; k++) {
        var q = project(GEO.s[i][k][0], GEO.s[i][k][1], cam);
        if (q[2] < 0) continue;
        if (q[0] < minx) minx = q[0];
        if (q[0] > maxx) maxx = q[0];
        if (q[1] < miny) miny = q[1];
        if (q[1] > maxy) maxy = q[1];
      }
    }
    if (minx > maxx) return;
    ctx.globalAlpha = a;
    var lx = clamp((minx + maxx) / 2, 70, W - 70);
    var ly = clamp(miny - 18, 104, H - 26);
    ctx.font = "600 12px " + COL.mono;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.lineWidth = 4;
    ctx.lineJoin = "round";
    ctx.strokeStyle = COL.paper;
    ctx.strokeText("CASABLANCA-SETTAT", lx, ly);
    ctx.fillStyle = COL.ink;
    ctx.fillText("CASABLANCA-SETTAT", lx, ly);

    var ca = clamp((cam.z - 40) / 20, 0, 1);
    if (ca > 0) {
      ctx.globalAlpha = a * ca;
      for (i = 0; i < CITIES.length; i++) {
        var c = CITIES[i];
        var cp = project(c.lon, c.lat, cam);
        if (cp[2] < 0) continue;
        ctx.fillStyle = COL.paper;
        ctx.beginPath(); ctx.arc(cp[0], cp[1], 5, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = COL.ink;
        ctx.beginPath(); ctx.arc(cp[0], cp[1], 3, 0, Math.PI * 2); ctx.fill();
        ctx.font = "9.5px " + COL.mono;
        ctx.textBaseline = "middle";
        ctx.lineWidth = 3.5;
        ctx.lineJoin = "round";
        ctx.strokeStyle = COL.paper;
        if (i === 0) {
          ctx.textAlign = "right";
          ctx.strokeText(c.name.toUpperCase(), cp[0] - 10, cp[1]);
          ctx.fillStyle = COL.ink;
          ctx.fillText(c.name.toUpperCase(), cp[0] - 10, cp[1]);
        } else {
          ctx.textAlign = "left";
          ctx.strokeText(c.name.toUpperCase(), cp[0] + 10, cp[1]);
          ctx.fillStyle = COL.ink;
          ctx.fillText(c.name.toUpperCase(), cp[0] + 10, cp[1]);
        }
      }
    }
    ctx.globalAlpha = 1;
  }

  function draw() {
    var cam = camera(p);
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.clearRect(0, 0, W, H);

    /* the globe itself: a faint disc so the sphere reads before the land does */
    ctx.fillStyle = COL.rule;
    ctx.globalAlpha = 0.35;
    ctx.beginPath(); ctx.arc(cx, cy, cam.scale, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 1;

    drawGraticule(cam);
    drawCountries(cam);
    drawMorocco(cam, p);
    drawRegionBorders(cam, p);
    drawRegion(cam, p);

    var half = Math.min(W, H) / 2;
    var span = 2 * EARTH_KM * Math.asin(clamp(half / cam.scale, 0, 1));
    if (spanEl) {
      spanEl.textContent = span > 2000
        ? "≈ " + (Math.round(span / 1000) * 1000).toLocaleString("en-US") + " km across"
        : span > 200
          ? "≈ " + (Math.round(span / 100) * 100).toLocaleString("en-US") + " km across"
          : "≈ " + (Math.round(span / 10) * 10) + " km across";
    }
    if (hintEl) hintEl.style.opacity = p > 0.06 ? "0" : "1";
    if (lvlEls.length) {
      var lvl = p < 0.15 ? 0 : p < 0.33 ? 1 : p < 0.60 ? 2 : p < 0.82 ? 3 : 4;
      for (var i = 0; i < lvlEls.length; i++) lvlEls[i].classList.toggle("on", i === lvl);
    }
    if (lvlEl) lvlEl.style.opacity = 1 - clamp((p - 0.90) / 0.05, 0, 1);
    if (landEl) {
      var la = clamp((p - 0.91) / 0.06, 0, 1);
      landEl.style.opacity = la;
      landEl.style.transform = "translateY(" + (1 - la) * 14 + "px)";
    }
    if (barEl) barEl.style.transform = "scaleX(" + (0.209 * clamp((p - 0.94) / 0.06, 0, 1)) + ")";
  }

  function progress() {
    var r = wrap.getBoundingClientRect();
    var total = wrap.offsetHeight - window.innerHeight;
    if (total <= 0) return 0;
    return clamp(-r.top / total, 0, 1);
  }

  function loop() {
    if (!visible) { raf = 0; return; }
    p = reduce ? 0.99 : progress();
    draw();
    raf = requestAnimationFrame(loop);
  }

  function size() {
    var r = cvs.getBoundingClientRect();
    W = r.width; H = r.height;
    DPR = Math.min(window.devicePixelRatio || 1, 2);
    cvs.width = Math.round(W * DPR);
    cvs.height = Math.round(H * DPR);
    cx = W / 2; cy = H / 2;
    base = Math.min(W, H) * 0.34;
    readColours();
    draw();
  }

  readColours();
  size();
  window.addEventListener("resize", function () { size(); });
  new MutationObserver(function () { readColours(); draw(); })
    .observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });

  if ("IntersectionObserver" in window) {
    new IntersectionObserver(function (entries) {
      visible = entries[0].isIntersecting;
      if (visible && !raf) loop();
    }, { rootMargin: "300px 0px" }).observe(wrap);
  } else {
    visible = true; loop();
  }
  p = reduce ? 0.99 : progress();
  draw();

  /* measurement hooks, no effect on what is drawn */
  window.__globe = {
    paint: function (prog) { p = prog; draw(); },
    state: function () { var c = camera(p); return { p: p, scale: c.scale, lon: c.lon, lat: c.lat, z: c.z, dpr: DPR }; },
    screen: function (lon, lat) { var q = project(lon, lat, camera(p)); return q[2] > 0 ? [q[0], q[1]] : null; }
  };
})();
