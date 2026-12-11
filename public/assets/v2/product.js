/* ChargeGuard V2 · product group behaviour (product.js). Needs cg2.js (CG2.onView, CG2.reduced).
   /product: hero deck enter, tour rail, chapter films, six interactive explainers.
   /use-case/tms-eld-integration-chargeguard: the data-source map's staggered enter.
   Every explainer's markup is readable without JS; motion only runs under html.motion. */
(function (w, d) {
  'use strict';
  var html = d.documentElement;
  var qa = function (s, r) { return Array.prototype.slice.call((r || d).querySelectorAll(s)); };
  var q = function (s, r) { return (r || d).querySelector(s); };
  var motion = function () { return html.classList.contains('motion') && !(w.CG2 && w.CG2.reduced); };
  var later = function (fn, ms) { return w.setTimeout(fn, ms); };
  var below = function (el) { return el.getBoundingClientRect().top > w.innerHeight; };

  /* ---------- Hero deck: one staggered enter on load ---------- */
  function deck() {
    var el = q('.pt-deck'); if (!el) return;
    requestAnimationFrame(function () { requestAnimationFrame(function () { el.classList.add('is-in'); }); });
  }

  /* ---------- Tour rail + chapter progress ---------- */
  function rail() {
    var chs = qa('.pt-ch[data-ch]'), links = qa('.pt-rail a[data-rail]'), list = q('.pt-rail__list');
    if (!chs.length || !links.length) return;
    var active = -1, ticking = false;
    function update() {
      ticking = false;
      var mid = w.innerHeight * 0.45, now = -1, prog = 0;
      chs.forEach(function (c, i) {
        var r = c.getBoundingClientRect();
        if (r.top <= mid) { now = i; prog = Math.max(0, Math.min(1, (mid - r.top) / r.height)); }
      });
      var tour = q('.pt-tour').getBoundingClientRect();
      if (tour.bottom < mid) { now = chs.length - 1; prog = 1; }
      links.forEach(function (a, i) {
        var p = i < now ? 1 : (i === now ? prog : 0);
        a.querySelector('i').style.setProperty('--p', p.toFixed(3));
        a.classList.toggle('is-done', i < now);
        a.classList.toggle('is-active', i === now);
        if (i === now) a.setAttribute('aria-current', 'step'); else a.removeAttribute('aria-current');
      });
      if (now !== active) {
        active = now;
        if (now >= 0 && list && list.scrollWidth > list.clientWidth) {
          var a = links[now];
          list.scrollTo({ left: Math.max(0, a.parentNode.offsetLeft - 24), behavior: motion() ? 'smooth' : 'auto' });
        }
      }
    }
    var onScroll = function () { if (!ticking) { ticking = true; requestAnimationFrame(update); } };
    w.addEventListener('scroll', onScroll, { passive: true });
    w.addEventListener('resize', onScroll);
    update();
  }

  /* ---------- Films: the most visible film in the active chapter plays; the rest pause ---------- */
  function films() {
    var vids = qa('.pt-tour video[data-film]'); if (!vids.length || !('IntersectionObserver' in w)) return;
    var vis = new Map();
    function pause(v) { if (!v.paused) { v.dataset.autoPaused = '1'; v.pause(); } }
    function pick() {
      var best = null, bestR = 0;
      vids.forEach(function (v) {
        var r = vis.get(v) || 0;
        if (v.offsetParent === null) r = 0; // inside a hidden tab panel
        if (r > bestR) { bestR = r; best = v; }
      });
      vids.forEach(function (v) { if (v !== best) pause(v); });
      // Start a film only once scrolling has settled, so buffering never lands mid-scroll.
      clearTimeout(startT);
      if (best && bestR >= 0.6 && motion() && !(w.CG2 && w.CG2.lite) && !best.dataset.userPaused && best.paused) {
        startT = later(function () {
          if (Date.now() - lastScroll < 140) { pick(); return; }
          if ((vis.get(best) || 0) < 0.6 || best.offsetParent === null) return;
          best.muted = true;
          var p = best.play(); if (p && p.catch) p.catch(function () {});
        }, 160);
      }
    }
    var startT, lastScroll = 0;
    w.addEventListener('scroll', function () { lastScroll = Date.now(); }, { passive: true });
    var steps = []; for (var i = 0; i <= 10; i++) steps.push(i / 10);
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { vis.set(e.target, e.isIntersecting ? e.intersectionRatio : 0); });
      pick();
    }, { threshold: steps });
    vids.forEach(function (v) {
      io.observe(v);
      v.addEventListener('play', function () { vids.forEach(function (o) { if (o !== v) pause(o); }); });
    });
    qa('.pt-film [role="tab"]').forEach(function (t) { t.addEventListener('click', function () { requestAnimationFrame(pick); }); t.addEventListener('keydown', function () { requestAnimationFrame(pick); }); });
  }

  /* ---------- Film controls: visible Play / Pause / Replay with time, and Full screen ----------
     Without JS the native controls stay. With JS they are replaced by two large buttons (fewer Tab stops),
     and the native controls come back inside full screen, where the recording is readable on a phone. */
  function filmControls() {
    var vids = qa('.pt-tour video[data-film]'); if (!vids.length) return;
    var fmt = function (t) { t = Math.max(0, Math.floor(t || 0)); return Math.floor(t / 60) + ':' + (t % 60 < 10 ? '0' : '') + (t % 60); };
    var ICON = {
      play: '<path d="M5 3.5v9l7.5-4.5z" fill="currentColor"/>',
      pause: '<path d="M4.5 3h2.5v10H4.5zM9 3h2.5v10H9z" fill="currentColor"/>',
      replay: '<path d="M3.5 8a4.5 4.5 0 1 0 1.4-3.3M3.5 2.5v3h3" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>',
      full: '<path d="M2.5 6V2.5H6M10 2.5h3.5V6M13.5 10v3.5H10M6 13.5H2.5V10" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>'
    };
    var svg = function (k) { return '<svg viewBox="0 0 16 16" aria-hidden="true">' + ICON[k] + '</svg>'; };
    var coarse = w.matchMedia ? w.matchMedia('(pointer: coarse)') : { matches: false };
    vids.forEach(function (v) {
      var frame = v.parentNode, fig = v.closest('figure');
      var cap = fig && q('figcaption b', fig), name = cap ? cap.textContent : 'recording';
      var src = q('source', v), m = src && /#t=([\d.]+)/.exec(src.getAttribute('src') || '');
      var start = m ? +m[1] : 0, total = +v.getAttribute('data-dur') || 0;
      var len = function () { return fmt(Math.round(total)); };   // rounded, as in the captions (46.7 s reads 0:47)
      v.removeAttribute('controls'); v.controls = false;
      var bar = d.createElement('div'); bar.className = 'pt-fctl';
      bar.innerHTML = '<button type="button" class="pt-fctl__btn pt-fctl__play"></button>' +
        '<span class="pt-fctl__time num"><span data-now>' + fmt(start) + '</span> / ' + len() + '</span>' +
        '<button type="button" class="pt-fctl__btn pt-fctl__full">' + svg('full') + '<span>Full screen</span></button>';
      frame.parentNode.insertBefore(bar, frame.nextSibling);
      var play = q('.pt-fctl__play', bar), full = q('.pt-fctl__full', bar), now = q('[data-now]', bar);
      full.setAttribute('aria-label', 'Full screen: ' + name);
      function paint() {
        var k = v.ended ? 'replay' : (v.paused ? 'play' : 'pause');
        var word = { play: 'Play', pause: 'Pause', replay: 'Replay' }[k];
        if (play.dataset.k !== k) { play.dataset.k = k; play.innerHTML = svg(k) + '<span>' + word + '</span>'; }
        play.setAttribute('aria-label', word + ': ' + name + ', ' + len());
      }
      function toggle() {
        if (v.ended) { v.currentTime = start; }
        if (v.paused || v.ended) { var p = v.play(); if (p && p.catch) p.catch(function () {}); }
        else v.pause();
      }
      var inFull = function () { return d.fullscreenElement === v || d.webkitFullscreenElement === v; };
      function enlarge() {
        v.controls = true;
        var p;
        try {
          if (v.requestFullscreen) p = v.requestFullscreen();
          else if (v.webkitRequestFullscreen) p = v.webkitRequestFullscreen();
          else if (v.webkitEnterFullscreen) {           // iPhone: only the video itself can go full screen
            if (v.readyState >= 1) v.webkitEnterFullscreen(); else v.removeAttribute('playsinline');
          }
        } catch (e) { v.controls = false; return; }
        if (p && p.then) p.then(function () {
          if (w.screen && screen.orientation && screen.orientation.lock) screen.orientation.lock('landscape').catch(function () {});
        }, function () { v.controls = false; });
        if (v.paused) { var pp = v.play(); if (pp && pp.catch) pp.catch(function () {}); }
      }
      function left() {
        if (inFull()) return;
        v.controls = false; v.setAttribute('playsinline', '');
        if (w.screen && screen.orientation && screen.orientation.unlock) { try { screen.orientation.unlock(); } catch (e) {} }
      }
      d.addEventListener('fullscreenchange', left); d.addEventListener('webkitfullscreenchange', left);
      v.addEventListener('webkitendfullscreen', left);
      play.addEventListener('click', toggle);
      full.addEventListener('click', enlarge);
      // The picture itself: a tap on a phone enlarges it; a click with a mouse plays or pauses.
      v.addEventListener('click', function () { if (inFull()) return; if (coarse.matches) enlarge(); else toggle(); });
      ['play', 'pause', 'ended', 'playing'].forEach(function (e) { v.addEventListener(e, paint); });
      v.addEventListener('loadedmetadata', function () { if (isFinite(v.duration)) { total = v.duration; bar.querySelector('.pt-fctl__time').lastChild.textContent = ' / ' + len(); paint(); } });
      var shown = -1;
      v.addEventListener('timeupdate', function () { var t = Math.floor(v.currentTime); if (t !== shown) { shown = t; now.textContent = fmt(t); } });
      paint();
    });
  }

  /* ---------- 01 Contract: click a term, it is checked into the record ---------- */
  function contract() {
    var fig = q('[data-x="contract"]'); if (!fig) return;
    var terms = qa('.pt-term', fig), stamp = q('[data-stamp]', fig), count = q('[data-count]', fig);
    function row(k) { return q('.pt-rrow[data-row="' + k + '"]', fig); }
    function refresh() {
      var n = terms.filter(function (t) { return t.getAttribute('aria-pressed') === 'true'; }).length;
      count.textContent = n;
      stamp.classList.toggle('is-on', n === terms.length);
    }
    terms.forEach(function (t) {
      t.addEventListener('click', function () {
        var on = t.getAttribute('aria-pressed') !== 'true';
        t.setAttribute('aria-pressed', String(on));
        var r = row(t.dataset.term);
        r.classList.toggle('is-ok', on);
        r.classList.remove('is-fresh');
        if (on && motion()) { void r.offsetWidth; r.classList.add('is-fresh'); }
        refresh();
      });
    });
    q('[data-act="reset"]', fig).addEventListener('click', function () {
      terms.forEach(function (t) { t.setAttribute('aria-pressed', 'false'); row(t.dataset.term).classList.remove('is-ok', 'is-fresh'); });
      refresh(); terms[0].focus();
    });
    refresh();
  }

  /* ---------- 02 Rate con: brackets lock on to what ChargeGuard takes ---------- */
  function ratecon() {
    var fig = q('[data-x="ratecon"]'); if (!fig) return;
    var timers = [];
    function clear() { timers.forEach(clearTimeout); timers = []; qa('.is-on', fig).forEach(function (e) { e.classList.remove('is-on'); }); }
    function run() {
      clear();
      if (!motion()) { fig.classList.remove('is-pre'); return; }
      fig.classList.add('is-pre');
      var fields = qa('.field[data-f]', fig);
      fields.forEach(function (f, i) {
        timers.push(later(function () {
          f.classList.add('is-on');
          var r = q('[data-r="' + f.dataset.f + '"]', fig); if (r) r.classList.add('is-on');
        }, 250 + i * 260));
      });
      timers.push(later(function () { q('.pt-rcrec__sum', fig).classList.add('is-on'); }, 250 + fields.length * 260 + 200));
      timers.push(later(function () { fig.classList.remove('is-pre'); clear(); }, 250 + fields.length * 260 + 900));
    }
    if (motion() && below(fig)) {
      fig.classList.add('is-pre');
      CG2.onView(fig, { ratio: 0.45, once: true, enter: run });
    }
    q('[data-act="read"]', fig).addEventListener('click', run);
  }

  /* ---------- 03 Driver taps: Arrived, photo, Departed ---------- */
  function taps() {
    var fig = q('[data-x="taps"]'); if (!fig) return;
    var steps = qa('.pt-tapstep', fig), dwell = q('[data-dwell]', fig), done = 0;
    function paint() {
      steps.forEach(function (s, i) {
        s.classList.toggle('is-done', i < done);
        s.classList.toggle('is-next', i === done);
        var b = q('.pt-tapbtn', s);
        b.disabled = i !== done;
      });
      dwell.classList.toggle('is-on', done === steps.length);
    }
    steps.forEach(function (s, i) {
      q('.pt-tapbtn', s).addEventListener('click', function () {
        if (i !== done) return;
        done++; paint();
        var next = steps[done] && q('.pt-tapbtn', steps[done]);
        if (next) next.focus(); else q('[data-act="reset"]', fig).focus();
      });
    });
    q('[data-act="reset"]', fig).addEventListener('click', function () { done = 0; paint(); q('.pt-tapbtn', steps[0]).focus(); });
    paint();
  }

  /* ---------- 04 Detention: (time on site − free time) × rate, from the exact recorded times ---------- */
  function detention() {
    var fig = q('[data-x="detention"]'); if (!fig) return;
    var range = q('[data-o="range"]', fig);
    var ARR = 9 * 60 + 12, FREE = 120, RATE = 65;
    var o = function (k) { return q('[data-o="' + k + '"]', fig); };
    var clk = function (k) { return q('[data-clk="' + k + '"]', fig); };
    function t12(m) { m = ((m % 1440) + 1440) % 1440; var h = Math.floor(m / 60), mm = m % 60, ap = h < 12 ? 'AM' : 'PM'; h = h % 12 || 12; return h + ':' + (mm < 10 ? '0' : '') + mm + ' ' + ap; }
    function hm(m) { var h = Math.floor(m / 60), mm = m % 60; return h ? (h + ' h' + (mm ? ' ' + mm + ' min' : '')) : (mm + ' min'); }
    function usd(x) { return '$' + x.toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }
    function set() {
      var v = +range.value, dep = ARR + v, bill = Math.max(0, v - FREE), cents = Math.round(bill * RATE * 100 / 60) / 100;
      o('dep').textContent = t12(dep);
      o('dwell').textContent = hm(v);
      o('bill').textContent = bill ? hm(bill) : '0 min';
      o('label').textContent = bill ? 'Billable detention' : 'Still inside free time';
      o('usd').textContent = usd(cents);
      o('exact').textContent = bill ? bill + ' min × $65 ÷ 60' : (FREE - v) + ' min of free time left';
      fig.classList.toggle('is-free', !bill);
      clk('free').setAttribute('stroke-dasharray', Math.min(v, FREE) + ' 720');
      clk('det').setAttribute('stroke-dasharray', bill + ' 720');
      var hAng = ((dep % 720) / 720) * 360, mAng = (dep % 60) * 6;
      clk('hh').setAttribute('transform', 'rotate(' + hAng + ' 120 120)');
      clk('mh').setAttribute('transform', 'rotate(' + mAng + ' 120 120)');
      range.setAttribute('aria-valuetext', 'Departed ' + t12(dep) + '. Detention ' + (bill ? hm(bill) : 'none') + ', ' + usd(cents));
    }
    range.addEventListener('input', set);
    set();
  }

  /* ---------- 05 Invoice: each line shows its source (radio group) ---------- */
  function invoice() {
    var fig = q('[data-x="invoice"]'); if (!fig) return;
    var lines = qa('.pt-iline', fig);
    function sel(b, focus) {
      lines.forEach(function (l) { var on = l === b; l.setAttribute('aria-checked', String(on)); l.tabIndex = on ? 0 : -1; });
      qa('.pt-src__panel', fig).forEach(function (p) { p.classList.toggle('is-on', p.dataset.src === b.dataset.line); });
      if (focus) b.focus();
    }
    lines.forEach(function (l, i) {
      l.addEventListener('click', function () { sel(l, false); });
      l.addEventListener('keydown', function (e) {
        var n = null;
        if (e.key === 'ArrowDown' || e.key === 'ArrowRight') n = lines[(i + 1) % lines.length];
        else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') n = lines[(i - 1 + lines.length) % lines.length];
        if (n) { e.preventDefault(); sel(n, true); }
      });
    });
    sel(lines.filter(function (l) { return l.getAttribute('aria-checked') === 'true'; })[0] || lines[0], false);
  }

  /* ---------- 06 Payments: the factoring statement's rows arrive as suggested matches ---------- */
  function payments() {
    var fig = q('[data-x="payments"]'); if (!fig) return;
    function run() {
      if (!motion()) { fig.classList.remove('is-pre'); return; }
      fig.classList.add('is-pre');
      void fig.offsetWidth;
      requestAnimationFrame(function () { requestAnimationFrame(function () { fig.classList.remove('is-pre'); }); });
    }
    if (motion() && below(fig)) {
      fig.classList.add('is-pre');
      CG2.onView(fig, { ratio: 0.45, once: true, enter: run });
    }
    q('[data-act="import"]', fig).addEventListener('click', run);
  }

  /* ---------- Use-case page: the data-source map enters once ---------- */
  function map() {
    var m = q('.dm-map'); if (!m) return;
    if (!motion()) { m.classList.add('is-in'); return; }
    CG2.onView(m, { ratio: 0.25, once: true, enter: function () { m.classList.add('is-in'); } });
  }

  function init() {
    deck(); rail(); filmControls(); films(); contract(); ratecon(); taps(); detention(); invoice(); payments(); map();
  }
  if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', init); else init();
})(window, document);
