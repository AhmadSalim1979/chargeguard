/* ChargeGuard V2 · shared behaviour (cg2.js). No dependencies.
   - Nav: phone menu with focus trap, inert page, Escape to close.
   - Reduced motion: CG2.reduced, live; html.motion is set in <head>.
   - Enter-on-view: [data-enter] gets .is-in once it is in view (CSS does the motion).
   - Videos: [data-film] pause when offscreen; [data-autoplay] play muted in view (never under reduced motion).
   - Pause control helper: CG2.player(el, {pause, play, replay}).
   Pages with their own motion script set <html data-story>; that script reports readiness itself. */
(function (w, d) {
  'use strict';
  var html = d.documentElement;
  var mqReduce = w.matchMedia('(prefers-reduced-motion: reduce)');
  var CG2 = w.CG2 = w.CG2 || {};
  CG2.reduced = mqReduce.matches;
  var onChange = function (mq, fn) { if (mq.addEventListener) mq.addEventListener('change', fn); else if (mq.addListener) mq.addListener(fn); };
  onChange(mqReduce, function (e) {
    CG2.reduced = e.matches;
    // Switching reduced motion on always shows final states. Switching it off again re-enables motion,
    // except on pages with their own story script (<html data-story>): they stay at rest for this visit.
    if (e.matches) html.classList.remove('motion');
    else if (!html.hasAttribute('data-story')) html.classList.add('motion');
  });

  // Data saver or a slow connection: phone-size films, and nothing autoplays.
  var conn = w.navigator.connection || {};
  CG2.lite = !!conn.saveData || /(^|-)(2g|3g)$/.test(conn.effectiveType || '');

  var qa = function (s, r) { return Array.prototype.slice.call((r || d).querySelectorAll(s)); };

  /* ---------- onView: run fn(entry, ratio) when an element crosses a visibility ratio ---------- */
  // ratio is measured against the smaller of the element and the viewport, so tall elements still count as "in view".
  CG2.onView = function (el, opts) {
    opts = opts || {};
    var need = opts.ratio == null ? 0.25 : opts.ratio;
    var inView = false;
    if (!('IntersectionObserver' in w)) { if (opts.enter) opts.enter(); return { disconnect: function () {} }; }
    var steps = []; for (var i = 0; i <= 20; i++) steps.push(i / 20);
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        var base = Math.min(en.boundingClientRect.height, en.rootBounds ? en.rootBounds.height : w.innerHeight) || 1;
        var r = en.isIntersecting ? en.intersectionRect.height / base : 0;
        if (!inView && r >= need - 0.001) { inView = true; if (opts.enter) opts.enter(); if (opts.once) io.disconnect(); }
        else if (inView && (!en.isIntersecting || (opts.leaveRatio && r < opts.leaveRatio))) { inView = false; if (opts.leave) opts.leave(); }
      });
    }, { threshold: steps });
    io.observe(el);
    return io;
  };

  /* ---------- Enter on view ---------- */
  var enterIO = ('IntersectionObserver' in w) ? new IntersectionObserver(function (entries) {
    entries.forEach(function (en) {
      if (!en.isIntersecting) return;
      // A block enters as one group: its [data-enter] siblings come in with it.
      var p = en.target.parentNode, sibs = p ? qa(':scope > [data-enter]', p) : [en.target];
      if (sibs.indexOf(en.target) < 0) sibs.push(en.target);
      sibs.forEach(function (el) { el.classList.add('is-in'); enterIO.unobserve(el); });
    });
  }, { rootMargin: '0px 0px -10% 0px', threshold: 0.15 }) : null;
  CG2.enter = function (els) {
    (els || qa('[data-enter]')).forEach(function (el) {
      if (!enterIO || CG2.reduced) el.classList.add('is-in'); else enterIO.observe(el);
    });
  };

  /* ---------- Pause control helper ---------- */
  // el contains [data-ctl="pause"] and optionally [data-ctl="replay"]. Returns {set(paused), finish(), reset()}.
  CG2.player = function (el, h) {
    var bp = el.querySelector('[data-ctl="pause"]'), br = el.querySelector('[data-ctl="replay"]');
    var label = bp ? bp.querySelector('span') : null;
    var api = {
      paused: false,
      set: function (p) { api.paused = p; if (bp) { bp.setAttribute('aria-pressed', String(p)); if (label) label.textContent = p ? 'Play' : 'Pause'; } },
      finish: function () { api.set(false); if (bp) bp.disabled = true; },
      reset: function () { if (bp) bp.disabled = false; api.set(false); }
    };
    if (bp) bp.addEventListener('click', function () { var p = !api.paused; api.set(p); (p ? h.pause : h.play)(); });
    if (br) br.addEventListener('click', function () { api.reset(); h.replay(); });
    el.hidden = false;
    return api;
  };

  /* ---------- Videos ---------- */
  // Films carry a 1080p <source> and a 720p one with media="(max-width: 1023px)". On data saver,
  // the 720p file is used at every size.
  function liteSources(v) {
    var small = v.querySelector('source[data-small]');
    if (!small) return;
    qa('source', v).forEach(function (s) { if (s !== small) v.removeChild(s); });
    small.removeAttribute('media');
    // Don't call load() now: that fetches every film on slow connections before anyone presses play.
    // Re-run source selection only on the first real play, so only the chosen film downloads.
    v.preload = 'none';
    v.dataset.needsLoad = '1';
    v.addEventListener('play', function once() {
      if (!v.dataset.needsLoad) return;
      delete v.dataset.needsLoad;
      v.removeEventListener('play', once);
      v.load();
      var p = v.play(); if (p && p.catch) p.catch(function () {});
    });
  }
  function wireVideos() {
    qa('video[data-film], video[data-autoplay]').forEach(function (v) {
      if (CG2.lite) liteSources(v);
      CG2.onView(v, {
        ratio: 0.5,
        enter: function () { if (v.hasAttribute('data-autoplay') && !CG2.reduced && !CG2.lite && !v.dataset.userPaused) { v.muted = true; var p = v.play(); if (p && p.catch) p.catch(function () {}); } },
        leave: function () { if (!v.paused) { v.dataset.autoPaused = '1'; v.pause(); } }
      });
      v.addEventListener('pause', function () { if (!v.dataset.autoPaused && !v.ended && v.currentTime > 0 && !v.seeking) v.dataset.userPaused = '1'; delete v.dataset.autoPaused; });
      v.addEventListener('play', function () { delete v.dataset.userPaused; });
    });
  }

  /* ---------- Nav menu: focus trap + inert ---------- */
  function wireNav() {
    var btn = d.querySelector('.nav__toggle'), sheet = d.getElementById('nav-sheet');
    if (!btn || !sheet) return;
    sheet.tabIndex = -1;   // a scroll container is a Tab stop in Firefox; keep it out of the cycle
    var outside = function () { return qa('body > *:not(.nav):not(script):not(svg)'); };
    var focusables = function () { return [btn].concat(qa('a[href], button:not([disabled])', sheet)); };
    var open = false, closeTimer;
    function setOpen(o, returnFocus) {
      if (o === open) return; open = o;
      clearTimeout(closeTimer);
      btn.setAttribute('aria-expanded', String(o));
      btn.setAttribute('aria-label', o ? 'Close menu' : 'Open menu');
      html.classList.toggle('nav-open', o);
      outside().forEach(function (el) { if (o) el.setAttribute('inert', ''); else el.removeAttribute('inert'); });
      if (o) {
        sheet.hidden = false;
        sheet.scrollTop = 0;
        // Focus moves to the first link once the sheet is visible (a hidden element can't take focus).
        requestAnimationFrame(function () { requestAnimationFrame(function () {
          if (!open) return;
          sheet.classList.add('is-open');
          var first = sheet.querySelector('a'); if (first) first.focus({ preventScroll: true });
        }); });
      } else {
        sheet.classList.remove('is-open');
        closeTimer = setTimeout(function () { sheet.hidden = true; }, CG2.reduced ? 0 : 240);
        if (returnFocus) btn.focus();
      }
    }
    btn.addEventListener('click', function () { setOpen(!open, true); });
    d.addEventListener('keydown', function (e) {
      if (!open) return;
      if (e.key === 'Escape') { e.preventDefault(); setOpen(false, true); return; }
      if (e.key !== 'Tab') return;
      var f = focusables(), i = f.indexOf(d.activeElement);
      if (i === -1) { e.preventDefault(); (e.shiftKey ? f[f.length - 1] : f[1] || f[0]).focus(); }   // focus was on the sheet itself or outside
      else if (e.shiftKey && i === 0) { e.preventDefault(); f[f.length - 1].focus(); }
      else if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); f[0].focus(); }
    });
    sheet.addEventListener('click', function (e) { if (e.target.closest('a')) setOpen(false, false); });
    onChange(w.matchMedia('(min-width: 1024px)'), function (e) { if (e.matches) setOpen(false, false); });
  }

  /* ---------- Tabs (ARIA tabs pattern; arrow keys, Home/End) ---------- */
  function wireTabs() {
    qa('[role="tablist"]').forEach(function (list) {
      var tabs = qa('[role="tab"]', list);
      var vertical = list.getAttribute('aria-orientation') === 'vertical';
      function select(tab, focus) {
        tabs.forEach(function (t) {
          var on = t === tab, panel = d.getElementById(t.getAttribute('aria-controls'));
          t.setAttribute('aria-selected', String(on));
          t.tabIndex = on ? 0 : -1;
          if (panel) {
            panel.hidden = !on;
            if (!on) qa('video', panel).forEach(function (v) { if (!v.paused) { v.dataset.autoPaused = '1'; v.pause(); } });
          }
        });
        if (focus) tab.focus({ preventScroll: true });
        // A horizontal tab strip (phones) keeps the chosen tab in view without moving the page.
        if (list.scrollWidth > list.clientWidth + 2) {
          var left = tab.offsetLeft - (list.clientWidth - tab.offsetWidth) / 2;
          list.scrollTo({ left: Math.max(0, left), behavior: CG2.reduced ? 'auto' : 'smooth' });
        }
      }
      if (list.hasAttribute('data-orient')) {
        var mqO = w.matchMedia(list.getAttribute('data-orient'));
        var setO = function () { list.setAttribute('aria-orientation', mqO.matches ? 'horizontal' : 'vertical'); };
        setO(); onChange(mqO, setO);
      }
      select(tabs.filter(function (t) { return t.getAttribute('aria-selected') === 'true'; })[0] || tabs[0], false);
      tabs.forEach(function (t, i) {
        t.addEventListener('click', function () { select(t, false); });
        t.addEventListener('keydown', function (e) {
          var k = e.key, n = null;
          if (k === (vertical ? 'ArrowDown' : 'ArrowRight') || k === 'ArrowRight' || k === 'ArrowDown') n = tabs[(i + 1) % tabs.length];
          else if (k === 'ArrowLeft' || k === 'ArrowUp') n = tabs[(i - 1 + tabs.length) % tabs.length];
          else if (k === 'Home') n = tabs[0];
          else if (k === 'End') n = tabs[tabs.length - 1];
          if (n) { e.preventDefault(); select(n, true); }
        });
      });
    });
  }

  /* ---------- Film control bar: [data-fwrap] holds one video and a [data-fbar] ----------
     Play/Pause, Replay, a seek slider, time, and Full screen (native; Esc exits and focus comes back).
     Without JS the native controls stay. On touch screens, tapping the picture opens it full screen. */
  var fmt = function (t) { t = Math.max(0, Math.floor(t || 0)); return Math.floor(t / 60) + ':' + (t % 60 < 10 ? '0' : '') + (t % 60); };
  var coarse = w.matchMedia('(hover: none) and (pointer: coarse)');
  function wireFilmBars() {
    qa('[data-fwrap]').forEach(function (fig) {
      var v = fig.querySelector('video'), bar = fig.querySelector('[data-fbar]');
      if (!v || !bar) return;
      var bPlay = bar.querySelector('[data-fctl="play"]'), bRep = bar.querySelector('[data-fctl="replay"]'), bFull = bar.querySelector('[data-fctl="full"]');
      var seek = bar.querySelector('[data-fseek]'), time = bar.querySelector('[data-ftime]'), label = bPlay.querySelector('span');
      var total = seek ? seek.max : '';
      v.controls = false; v.tabIndex = -1; bar.hidden = false; fig.classList.add('has-bar');   // the bar is the keyboard path (Firefox would add a dead Tab stop on the picture)
      var canFull = !!(v.requestFullscreen || v.webkitEnterFullscreen || v.webkitRequestFullscreen);
      if (!canFull) { bFull.hidden = true; fig.classList.add('no-full'); }
      function sync() {
        var playing = !v.paused && !v.ended;
        bPlay.setAttribute('aria-pressed', String(playing));
        label.textContent = playing ? 'Pause' : 'Play';
        fig.classList.toggle('is-playing', playing);
      }
      var dragging = false;
      function tick() {
        var t = v.currentTime || 0;
        if (time) time.textContent = fmt(t);
        if (seek && !dragging) { seek.value = t.toFixed(1); seek.setAttribute('aria-valuetext', fmt(t) + ' of ' + fmt(+total)); seek.style.setProperty('--p', (100 * t / (v.duration || +total || 1)).toFixed(2) + '%'); }
      }
      ['play', 'pause', 'ended', 'playing'].forEach(function (e) { v.addEventListener(e, sync); });
      v.addEventListener('timeupdate', tick); v.addEventListener('seeked', tick);
      v.addEventListener('loadedmetadata', function () { if (seek && v.duration) seek.max = v.duration.toFixed(1); tick(); });
      function play() { v.muted = true; var p = v.play(); if (p && p.catch) p.catch(function () {}); }
      bPlay.addEventListener('click', function () { if (v.paused || v.ended) play(); else v.pause(); });
      bRep.addEventListener('click', function () { try { v.currentTime = 0; } catch (e) {} play(); });
      if (seek) {
        seek.addEventListener('input', function () { dragging = true; try { v.currentTime = +seek.value; } catch (e) {} if (time) time.textContent = fmt(+seek.value); seek.style.setProperty('--p', (100 * seek.value / (seek.max || 1)).toFixed(2) + '%'); });
        seek.addEventListener('change', function () { dragging = false; tick(); });
      }
      function enlarge() {
        var p;
        if (v.requestFullscreen) p = v.requestFullscreen();
        else if (v.webkitRequestFullscreen) p = v.webkitRequestFullscreen();
        else if (v.webkitEnterFullscreen) { v.webkitEnterFullscreen(); }
        if (p && p.then) p.then(function () { try { if (coarse.matches && screen.orientation && screen.orientation.lock) screen.orientation.lock('landscape').catch(function () {}); } catch (e) {} }).catch(function () {});
        if (v.paused) play();
      }
      bFull.addEventListener('click', enlarge);
      // In full screen the native controls (scrubbing, sound) are shown; inline, the bar is the control.
      var onFs = function () {
        var on = (d.fullscreenElement || d.webkitFullscreenElement) === v;
        v.controls = on;
        if (!on && fig.classList.contains('is-full')) { try { if (screen.orientation && screen.orientation.unlock) screen.orientation.unlock(); } catch (e) {} bFull.focus({ preventScroll: true }); }
        fig.classList.toggle('is-full', on);
      };
      d.addEventListener('fullscreenchange', onFs); d.addEventListener('webkitfullscreenchange', onFs);
      v.addEventListener('webkitendfullscreen', function () { bFull.focus({ preventScroll: true }); });
      // Picture click: touch screens enlarge (the film is too small to read at phone width); mouse toggles play.
      v.addEventListener('click', function () {
        if (fig.classList.contains('is-full')) return;
        if (coarse.matches && canFull) enlarge(); else bPlay.click();
      });
      sync(); tick();
    });
  }

  function init() {
    wireNav();
    wireTabs();
    CG2.enter();
    wireFilmBars();
    wireVideos();
    CG2.ready = true;
    if (!html.hasAttribute('data-story')) w.__cgMotionReady = true;
  }
  if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', init); else init();
})(window, document);
