/* ChargeGuard V2 · company group behaviour (about, faq, diagnostic).
   Loads after cg2.js. Every feature checks for its own markup, so one file serves the group.
   Content is complete in the HTML; this only adds motion, filtering and progress. */
(function (w, d) {
  'use strict';
  var html = d.documentElement;
  var CG2 = w.CG2 || {};
  var qa = function (s, r) { return Array.prototype.slice.call((r || d).querySelectorAll(s)); };
  var reduced = function () { return !!CG2.reduced || !html.classList.contains('motion'); };

  /* ---------- About: manifesto lines are "read" as the visitor reaches them ---------- */
  function manifesto() {
    var lines = qa('[data-mf] .mf-line');
    if (!lines.length || reduced() || !('IntersectionObserver' in w)) return;
    var meter = qa('[data-mf-meter] i');
    // a white copy of each line, wiped down over the grey line; hidden from assistive tech
    lines.forEach(function (line) {
      var ink = line.cloneNode(true);
      ink.className = 'mf-line__ink';
      ink.setAttribute('aria-hidden', 'true');
      ink.removeAttribute('id');
      line.appendChild(ink);
    });
    html.classList.add('mf-armed');
    var count = 0;
    function read(line, instant) {
      if (line.classList.contains('is-read')) return;
      if (instant) line.classList.add('is-now');
      line.classList.add('is-read');
      if (meter[count]) meter[count].classList.add('is-on');
      count++;
    }
    // lines already above the fold-line on load (a reload mid-page) are shown read, at once
    lines.forEach(function (line) { if (line.getBoundingClientRect().bottom < w.innerHeight * 0.4) read(line, true); });
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting || en.boundingClientRect.top < 0) {
          read(en.target, en.boundingClientRect.bottom < 0);
          io.unobserve(en.target);
        }
      });
    }, { rootMargin: '0px 0px -38% 0px', threshold: 0 });
    lines.forEach(function (line) { if (!line.classList.contains('is-read')) io.observe(line); });
    // if motion is switched off while reading, show everything
    w.matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', function (e) {
      if (e.matches) lines.forEach(function (l) { read(l, true); });
    });
  }

  /* ---------- About: architecture connections draw once in view ---------- */
  function architecture() {
    qa('[data-arch]').forEach(function (el) {
      if (reduced() || !CG2.onView) { el.classList.add('is-in'); return; }
      CG2.onView(el, { ratio: 0.3, once: true, enter: function () { el.classList.add('is-in'); } });
    });
  }

  /* ---------- FAQ: filter as you type, counts, empty state, topic rail ---------- */
  function faq() {
    var input = d.getElementById('faq-q');
    if (!input) return;
    var items = qa('.fq-item'), groups = qa('.fq-group');
    var count = d.getElementById('faq-count'), live = d.getElementById('faq-live');
    var empty = d.getElementById('faq-empty'), emptyQ = d.getElementById('faq-empty-q');
    var clear = d.getElementById('faq-clear');
    var total = items.length;
    var norm = function (s) { return s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[‘’]/g, "'").replace(/\s+/g, ' '); };
    items.forEach(function (it) { it._text = norm(it.textContent + ' ' + (it.closest('.fq-group').getAttribute('data-topic') || '')); });
    var railLinks = qa('.fq-rail a[href^="#"]');
    var canHighlight = !!(w.CSS && CSS.highlights && w.Highlight);
    var liveTimer;

    function highlight(terms) {
      if (!canHighlight) return;
      CSS.highlights.delete('faq-hit');
      if (!terms.length) return;
      var ranges = [];
      items.forEach(function (it) {
        if (it.hidden) return;
        var walker = d.createTreeWalker(it, NodeFilter.SHOW_TEXT);
        var node;
        while ((node = walker.nextNode())) {
          var t = node.nodeValue.toLowerCase();
          terms.forEach(function (term) {
            var i = t.indexOf(term);
            while (i > -1) {
              var r = new Range(); r.setStart(node, i); r.setEnd(node, i + term.length); ranges.push(r);
              i = t.indexOf(term, i + term.length);
            }
          });
        }
      });
      if (ranges.length) { try { var hl = new Highlight(); ranges.forEach(function (r) { hl.add(r); }); CSS.highlights.set('faq-hit', hl); } catch (e) {} }
    }

    function run() {
      var q = norm(input.value.trim());
      var terms = q ? q.split(' ').filter(Boolean) : [];
      var shown = 0;
      items.forEach(function (it) {
        var ok = terms.every(function (t) { return it._text.indexOf(t) > -1; });
        it.hidden = !ok;
        if (ok) shown++;
      });
      groups.forEach(function (g) {
        var n = qa('.fq-item:not([hidden])', g).length;
        g.hidden = n === 0;
        var tag = g.querySelector('[data-n]');
        if (tag) tag.textContent = terms.length ? n + ' of ' + g.querySelectorAll('.fq-item').length : g.querySelectorAll('.fq-item').length + ' answers';
        var link = d.querySelector('.fq-rail a[href="#' + g.id + '"]');
        if (link) {
          link.classList.toggle('is-empty', n === 0);
          var c = link.querySelector('span'); if (c) c.textContent = n;
        }
      });
      clear.hidden = !input.value;
      empty.hidden = shown !== 0;
      if (!shown) emptyQ.textContent = input.value.trim();
      var msg;
      if (!terms.length) { count.innerHTML = 'Showing all <b>' + total + '</b> answers'; msg = 'Showing all ' + total + ' answers'; }
      else if (shown) { count.innerHTML = '<b>' + shown + '</b> of ' + total + ' answers match'; msg = shown + (shown === 1 ? ' answer matches' : ' answers match'); }
      else { count.innerHTML = 'No answers match'; msg = 'No answers match. Try fewer words.'; }
      clearTimeout(liveTimer);
      liveTimer = setTimeout(function () { live.textContent = msg; }, 450);
      highlight(shown ? terms : []);
    }
    input.addEventListener('input', run);
    input.addEventListener('keydown', function (e) { if (e.key === 'Escape' && input.value) { e.preventDefault(); input.value = ''; run(); } });
    clear.addEventListener('click', function () { input.value = ''; run(); input.focus(); });
    qa('[data-faq-clear]').forEach(function (b) { b.addEventListener('click', function () { input.value = ''; run(); input.focus(); }); });
    // a jump link while filtering clears the filter first, so the whole topic is there
    railLinks.forEach(function (a) {
      a.addEventListener('click', function () { if (input.value) { input.value = ''; run(); } });
    });
    if (input.value) run();

    // topic rail: mark the topic being read
    if ('IntersectionObserver' in w) {
      var current = null;
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) { en.target._vis = en.isIntersecting; });
        var first = groups.filter(function (g) { return g._vis && !g.hidden; })[0];
        if (first && first !== current) {
          current = first;
          railLinks.forEach(function (a) { if (a.getAttribute('href') === '#' + first.id) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current'); });
        }
      }, { rootMargin: '-20% 0px -55% 0px' });
      groups.forEach(function (g) { io.observe(g); });
    }
  }

  /* ---------- Diagnostic: step tracker beside the (unchanged) form ---------- */
  function diagnostic() {
    var form = d.getElementById('diagnostic-form'), track = d.getElementById('dg-track');
    if (!form || !track) return;
    if (form.hidden) return; // no token: the page shows its own notice instead
    var sets = qa('fieldset.diag-question', form);
    var btns = qa('button[data-step]', track);
    var num = track.querySelector('[data-done]'), bar = track.querySelector('.dg-track__bar i');
    var progress = track.querySelector('[role="progressbar"]');
    track.hidden = false;
    function answered(fs) {
      var manual = fs.querySelector('.diag-manual');
      return !!(fs.querySelector('input[type="radio"]:checked') || (manual && manual.value.trim()));
    }
    function update() {
      var n = 0;
      sets.forEach(function (fs, i) {
        var ok = answered(fs); if (ok) n++;
        fs.classList.toggle('is-done', ok);
        if (btns[i]) {
          btns[i].classList.toggle('is-done', ok);
          var s = btns[i].querySelector('.sr-only'); if (s) s.textContent = ok ? ', answered' : ', not answered yet';
        }
      });
      num.textContent = n;
      bar.style.setProperty('--p', (n / sets.length).toFixed(3));
      progress.setAttribute('aria-valuenow', String(n));
    }
    form.addEventListener('input', update);
    form.addEventListener('change', update);
    btns.forEach(function (b, i) {
      b.addEventListener('click', function () {
        var fs = sets[i]; if (!fs) return;
        fs.scrollIntoView({ behavior: reduced() ? 'auto' : 'smooth', block: 'start' });
        var target = fs.querySelector('input:checked') || fs.querySelector('input');
        if (target) target.focus({ preventScroll: true });
      });
    });
    // the step in view is marked in the tracker
    if ('IntersectionObserver' in w) {
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) { en.target._vis = en.isIntersecting; });
        var i = sets.findIndex(function (fs) { return fs._vis; });
        btns.forEach(function (b, j) { b.classList.toggle('is-here', j === i); if (j === i) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current'); });
      }, { rootMargin: '-30% 0px -50% 0px' });
      sets.forEach(function (fs) { io.observe(fs); });
    }
    // after a successful send the page script replaces the questions with a confirmation
    if ('MutationObserver' in w) {
      new MutationObserver(function () {
        if (!form.querySelector('fieldset')) {
          form.classList.add('is-sent');
          num.textContent = sets.length; bar.style.setProperty('--p', '1'); progress.setAttribute('aria-valuenow', String(sets.length));
          btns.forEach(function (b) { b.classList.add('is-done'); b.disabled = true; });
          var note = track.querySelector('.dg-track__note'); if (note) note.textContent = 'Sent. Your answers are recorded.';
        }
      }).observe(form, { childList: true });
    }
    update();
  }

  function init() { manifesto(); architecture(); faq(); diagnostic(); }
  if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', init); else init();
})(window, document);
