/* ChargeGuard V2 · legal pages and pilot flows (legalflows.js). No dependencies.
   - Legal: marks the section being read in the sticky index (state only, no motion).
   - Flows: "N of M answered" over the questions a form's own script requires. It reads the form;
     it never changes the form, its fields or its submit script. Hidden when there is nothing to count
     (no token, or the script has replaced the form with its thank-you line). */
(function (w, d) {
  'use strict';
  var qa = function (s, r) { return Array.prototype.slice.call((r || d).querySelectorAll(s)); };

  /* ---------- legal: current section in the index ---------- */
  function wireIndex() {
    var links = qa('.lf-index a');
    if (!links.length || !('IntersectionObserver' in w)) return;
    var byId = {};
    links.forEach(function (a) { byId[a.getAttribute('href').slice(1)] = a; });
    var heads = qa('.lf-prose h2[id]');
    function mark() {
      var cur = null;
      // the last heading that has passed the reading line
      var line = (w.innerHeight || 800) * 0.3;
      heads.forEach(function (h) { if (h.getBoundingClientRect().top - line <= 0) cur = h; });
      if (!cur) cur = heads[0];
      links.forEach(function (a) { if (byId[cur.id] === a) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current'); });
    }
    var ticking = false;
    w.addEventListener('scroll', function () {
      if (ticking) return; ticking = true;
      w.requestAnimationFrame(function () { ticking = false; mark(); });
    }, { passive: true });
    w.addEventListener('resize', mark);
    mark();
  }

  /* ---------- flows: answered count ---------- */
  function wireProgress() {
    var box = d.querySelector('[data-lf-progress]');
    if (!box) return;
    var sheet = box.parentNode;
    var form = sheet.querySelector('form');
    if (!form) return;
    var bar = box.querySelector('.lf-progress__bar');
    var doneEl = box.querySelector('[data-lf-done]'), totalEl = box.querySelector('[data-lf-total]');
    var segs = [];

    // a question needs an answer when it has the "type your own" box the submit script reads
    function questions() { return qa('.diag-question', form).filter(function (q) { return q.querySelector('.diag-manual'); }); }
    function answered(q) {
      var manual = q.querySelector('.diag-manual');
      if (manual && manual.value.trim()) return true;
      return !!q.querySelector('input[type="radio"]:checked');
    }
    function update() {
      var qs = questions();
      if (!qs.length || form.hidden) { box.hidden = true; return; }
      if (segs.length !== qs.length) {
        bar.textContent = '';
        segs = qs.map(function () { var i = d.createElement('i'); bar.appendChild(i); return i; });
      }
      var n = 0;
      qs.forEach(function (q, k) { var a = answered(q); if (a) n++; segs[k].classList.toggle('is-done', a); });
      doneEl.textContent = n; totalEl.textContent = qs.length;
      box.classList.toggle('is-complete', n === qs.length);
      box.hidden = false;
    }
    form.addEventListener('change', update);
    form.addEventListener('input', update);
    if ('MutationObserver' in w) new MutationObserver(update).observe(form, { childList: true, attributes: true, attributeFilter: ['hidden'] });
    update();
  }

  /* ---------- internal guide: wide tables a keyboard can scroll (fix round F2) ----------
     A scrolling wrapper becomes a labelled, focusable region only while it actually overflows,
     so arrow keys can scroll it. The words and the tables themselves are untouched. */
  function wireScrollers() {
    var boxes = qa('.cg-internal .table-wrap, .cg-internal .template');
    if (!boxes.length) return;
    function label(el) {
      var n = el, h = null;
      while (n && !h) {
        var p = n.previousElementSibling;
        while (p && !h) { if (/^H[2-4]$/.test(p.tagName)) h = p; else { var inner = p.querySelectorAll ? p.querySelectorAll('h2,h3,h4') : []; if (inner.length) h = inner[inner.length - 1]; } p = p.previousElementSibling; }
        n = n.parentElement;
        if (n && n.tagName === 'MAIN') break;
      }
      var t = h ? h.textContent.replace(/\s+/g, ' ').trim() : '';
      return (el.classList.contains('template') ? 'Template' : 'Table') + (t ? ': ' + t : '') + ' (scrolls sideways)';
    }
    function sync() {
      boxes.forEach(function (el) {
        var over = el.scrollWidth > el.clientWidth + 1;
        if (over) {
          el.setAttribute('tabindex', '0'); el.setAttribute('role', 'region');
          if (!el.hasAttribute('aria-label')) el.setAttribute('aria-label', label(el));
          el.classList.add('is-scroller');
        } else if (el.classList.contains('is-scroller')) {
          el.removeAttribute('tabindex'); el.removeAttribute('role'); el.removeAttribute('aria-label');
          el.classList.remove('is-scroller');
        }
      });
    }
    var t;
    w.addEventListener('resize', function () { clearTimeout(t); t = setTimeout(sync, 150); });
    sync();
  }

  function init() { wireIndex(); wireProgress(); wireScrollers(); }
  if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', init); else init();
})(window, document);
