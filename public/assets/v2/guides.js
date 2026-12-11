/* ChargeGuard V2 · guides group (guides.js). Needs nothing; runs after cg2.js.
   - Reading progress: the 2 px line under the nav follows the article (transform only).
   - Table of contents: highlights the section being read; the phone contents list closes after a jump.
   Everything works without this file: the contents are plain links and nothing is hidden. */
(function (w, d) {
  'use strict';
  var art = d.querySelector('[data-read]');
  if (!art) return;
  var bar = d.querySelector('.g-progress i');
  var heads = Array.prototype.slice.call(art.querySelectorAll('h2[id]'));
  var links = {};
  Array.prototype.forEach.call(d.querySelectorAll('.g-toc a[href^="#"]'), function (a) { links[a.getAttribute('href').slice(1)] = a; });
  var current = null, queued = false;

  function navH() { var n = d.getElementById('nav'); return n ? n.getBoundingClientRect().height : 68; }

  function update() {
    queued = false;
    var vh = w.innerHeight, r = art.getBoundingClientRect();
    if (bar) {
      var span = Math.max(1, r.height - vh * 0.5);
      var p = Math.min(1, Math.max(0, (vh * 0.3 - r.top) / span));
      bar.style.transform = 'scaleX(' + p.toFixed(4) + ')';
    }
    var line = navH() + vh * 0.25, id = null;
    for (var i = 0; i < heads.length; i++) { if (heads[i].getBoundingClientRect().top <= line) id = heads[i].id; else break; }
    if (!id && heads.length) id = heads[0].id;
    if (id !== current) {
      if (current && links[current]) { links[current].classList.remove('is-active'); links[current].removeAttribute('aria-current'); }
      if (id && links[id]) { links[id].classList.add('is-active'); links[id].setAttribute('aria-current', 'location'); }
      current = id;
    }
  }
  function queue() { if (!queued) { queued = true; w.requestAnimationFrame(update); } }
  w.addEventListener('scroll', queue, { passive: true });
  w.addEventListener('resize', queue);
  update();

  var m = d.querySelector('.g-toc-m');
  if (m) m.addEventListener('click', function (e) { if (e.target.closest('a')) m.open = false; });
})(window, document);
