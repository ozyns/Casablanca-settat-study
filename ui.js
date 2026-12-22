/* Interface: theme, the numbered rail, quiet reveal.
   Nothing here touches content, numbers or the figures. */
(function () {
  var root = document.documentElement;

  /* ── theme ───────────────────────────────────────────────── */
  var KEY = 'tsm-theme';
  function stored() { try { return localStorage.getItem(KEY); } catch (e) { return null; } }
  function save(v) { try { localStorage.setItem(KEY, v); } catch (e) {} }
  function apply(v) {
    root.setAttribute('data-theme', v);
    var b = document.getElementById('themeBtn');
    if (b) {
      var dark = v === 'dark';
      b.textContent = dark ? 'Light' : 'Dark';
      b.setAttribute('aria-pressed', dark ? 'true' : 'false');
      b.setAttribute('aria-label', dark ? 'Switch to light' : 'Switch to dark');
    }
    document.dispatchEvent(new Event('themechange'));
  }
  var pref = stored();
  if (!pref) pref = (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) ? 'dark' : 'light';
  apply(pref);
  var btn = document.getElementById('themeBtn');
  if (btn) btn.addEventListener('click', function () {
    var next = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    save(next); apply(next);
  });

  /* ── rail: which section are we in ───────────────────────── */
  var railLinks = [].slice.call(document.querySelectorAll('.rail a'));
  var sheetLinks = [].slice.call(document.querySelectorAll('.railm__sheet a'));
  var secs = railLinks.map(function (a) { return document.querySelector(a.getAttribute('href')); });
  var nowN = document.getElementById('railNow');
  var nowName = document.getElementById('railNowName');

  function setActive(i) {
    railLinks.forEach(function (a, k) { a.classList.toggle('is-here', k === i); });
    sheetLinks.forEach(function (a, k) { a.classList.toggle('is-here', k === i); });
    if (nowN && i >= 0) {
      nowN.textContent = railLinks[i].querySelector('span').textContent;
      if (nowName) nowName.textContent = railLinks[i].querySelectorAll('span')[1].textContent;
    }
  }

  var queued = false;
  function onScroll() {
    if (queued) return;
    queued = true;
    requestAnimationFrame(function () {
      queued = false;
      var y = window.scrollY + window.innerHeight * 0.42, best = 0;
      for (var i = 0; i < secs.length; i++) {
        if (secs[i] && secs[i].getBoundingClientRect().top + window.scrollY <= y) best = i;
      }
      setActive(best);
    });
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll, { passive: true });
  onScroll();

  /* ── rail sheet on narrow screens ────────────────────────── */
  var sheet = document.getElementById('railSheet');
  var scrim = document.getElementById('railScrim');
  var open = document.getElementById('railBtn');
  function setSheet(v) {
    if (!sheet) return;
    sheet.classList.toggle('is-open', v);
    if (scrim) scrim.classList.toggle('is-open', v);
    if (open) open.setAttribute('aria-expanded', v ? 'true' : 'false');
    document.body.style.overflow = v ? 'hidden' : '';
  }
  if (open) open.addEventListener('click', function () { setSheet(!sheet.classList.contains('is-open')); });
  if (scrim) scrim.addEventListener('click', function () { setSheet(false); });
  sheetLinks.forEach(function (a) { a.addEventListener('click', function () { setSheet(false); }); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') setSheet(false); });

  /* ── quiet reveal ────────────────────────────────────────── */
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduce) return;
  root.classList.add('js-motion');
  var SEL = '.chapter__head, .cols, .fig, .statrow, .findings li, .threeway, .transition, .findingline, .closing, .methodgrid, .sources, .srcline';
  function start() {
    var pending = [].slice.call(document.querySelectorAll(SEL)).filter(function (n) {
      return n.getBoundingClientRect().top > window.innerHeight * 0.92;
    });
    pending.forEach(function (n) { n.classList.add('reveal'); });
    var q = false;
    function update() {
      q = false;
      var line = window.innerHeight * 0.94;
      var atBottom = window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 4;
      pending = pending.filter(function (n) {
        if (atBottom || n.getBoundingClientRect().top < line) { n.classList.add('in'); return false; }
        return true;
      });
      if (!pending.length) window.removeEventListener('scroll', onS);
    }
    function onS() { if (q) return; q = true; requestAnimationFrame(update); }
    window.addEventListener('scroll', onS, { passive: true });
    window.addEventListener('resize', onS, { passive: true });
    update();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();


  /* ── figure readout: follows the cursor, a tap on touch ────── */
  (function () {
    var tip = document.createElement('div');
    tip.className = 'readout';
    tip.setAttribute('role', 'tooltip');
    tip.setAttribute('aria-hidden', 'true');
    document.body.appendChild(tip);
    var cur = null, tx = 0, ty = 0, on = false, timer = 0;

    function place() {
      var w = tip.offsetWidth, h = tip.offsetHeight;
      var x = tx + 16, y = ty + 18;
      if (x + w > window.innerWidth - 10) x = tx - w - 16;
      if (y + h > window.innerHeight - 10) y = ty - h - 18;
      if (x < 10) x = 10;
      if (y < 10) y = 10;
      tip.style.transform = 'translate(' + Math.round(x) + 'px,' + Math.round(y) + 'px)';
    }
    function show(el, x, y) {
      var k = el.getAttribute('data-tip');
      if (!k) return hide();
      if (cur !== el) {
        cur = el;
        tip.textContent = '';
        var a = document.createElement('span');
        a.className = 'readout__k';
        a.textContent = k;
        tip.appendChild(a);
        var v = el.getAttribute('data-tip2');
        if (v) {
          var b = document.createElement('span');
          b.className = 'readout__v';
          b.textContent = v;
          tip.appendChild(b);
        }
      }
      tx = x; ty = y;
      place();
      if (!on) { on = true; tip.classList.add('is-on'); tip.setAttribute('aria-hidden', 'false'); }
    }
    function hide() {
      clearTimeout(timer);
      if (!on) return;
      on = false; cur = null;
      tip.classList.remove('is-on');
      tip.setAttribute('aria-hidden', 'true');
    }
    function mark(e) {
      var t = e.target;
      return t && t.closest ? t.closest('[data-tip]') : null;
    }
    document.addEventListener('pointermove', function (e) {
      if (e.pointerType === 'touch') return;
      var el = mark(e);
      if (el) show(el, e.clientX, e.clientY); else hide();
    }, { passive: true });
    document.addEventListener('pointerdown', function (e) {
      if (e.pointerType !== 'touch') return;
      var el = mark(e);
      if (!el) return hide();
      show(el, e.clientX, e.clientY);
      clearTimeout(timer);
      timer = setTimeout(hide, 2800);
    }, { passive: true });
    window.addEventListener('scroll', hide, { passive: true });
    document.addEventListener('pointerleave', hide);
  })();

})();
