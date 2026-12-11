/* ChargeGuard V2 · page group "pricing" (pricing.js), for /pricing and /detention-pay-calculator.
   Needs cg2.js (CG2.onView, CG2.reduced). No other dependencies.
   - Pricing: the fleet-size ruler lights the matching plan; the trial timeline draws once in view.
   - Calculator: live results. The page's own submit script does all the arithmetic; this file only
     asks it to run once the visitor's typing settles, and settles each new figure into place (no counting). */
(function (w, d) {
  'use strict';
  var CG2 = w.CG2 || {};
  var reduced = function () { return !!CG2.reduced || w.matchMedia('(prefers-reduced-motion: reduce)').matches; };
  var onView = function (el, opts) {
    if (CG2.onView) return CG2.onView(el, opts);
    if (opts.enter) opts.enter();
  };

  /* ================= Pricing: plan board ================= */
  var PLANS = [
    { name: 'Starter', min: 1, max: 5, price: '$17 a month' },
    { name: 'Small Fleet', min: 6, max: 15, price: '$39 a month' },
    { name: 'Growth', min: 16, max: 50, price: '$79 a month' },
    { name: 'Scale', min: 51, max: 150, price: '$149 a month' },
    { name: 'Enterprise', min: 151, max: 300, price: 'contact us' }
  ];
  // The ruler gives each plan an equal fifth (20 steps), so the segments sit over their columns.
  function posToTrucks(pos) {
    var seg = Math.min(4, Math.floor(pos / 20)), p = PLANS[seg];
    var local = (pos - seg * 20) / 20;
    if (seg === 4) return p.min + Math.round(local * (p.max - p.min));
    return Math.min(p.max, p.min + Math.floor(local * (p.max - p.min + 1)));
  }
  function segOf(trucks) { for (var i = 0; i < 4; i++) if (trucks <= PLANS[i].max) return i; return 4; }
  function trucksToPos(trucks) {
    var seg = segOf(trucks), p = PLANS[seg];
    if (seg === 4) return Math.round(80 + Math.min(1, (trucks - p.min) / (p.max - p.min)) * 20);
    return Math.round(seg * 20 + ((trucks - p.min) + 0.5) / (p.max - p.min + 1) * 20);
  }

  function wireBoard(board) {
    var meter = board.querySelector('[data-meter]');
    var range = d.getElementById('pr-range'), num = d.getElementById('pr-trucks');
    var outPlan = board.querySelector('[data-out-plan]'), outPrice = board.querySelector('[data-out-price]');
    var plans = Array.prototype.slice.call(board.querySelectorAll('.pr-plan'));
    if (!meter || !range || !num) return;
    meter.hidden = false;
    var current = -1;

    function render(trucks, pos) {
      var seg = segOf(trucks), p = PLANS[seg];
      board.style.setProperty('--pos', pos);
      board.style.setProperty('--lamp', seg);
      var label = trucks + (trucks === 1 ? ' truck' : ' trucks');
      range.setAttribute('aria-valuetext', label + ': ' + p.name + ' plan, ' + p.price);
      if (seg !== current) {
        current = seg;
        plans.forEach(function (el, i) { el.classList.toggle('is-lit', i === seg); });
        outPlan.textContent = p.name;
        outPrice.textContent = seg === 4 ? '151+ trucks: contact us' : p.price;
      }
    }
    function settle() { board.classList.add('is-on', 'is-settled'); }

    range.addEventListener('input', function () {
      settle();
      var pos = +range.value, t = posToTrucks(pos);
      num.value = String(t);
      render(t, pos);
    });
    num.addEventListener('input', function () {
      var t = parseInt(num.value, 10);
      if (isNaN(t) || t < 1) return;
      settle();
      var pos = trucksToPos(t);
      range.value = String(pos);
      render(t, pos);
    });
    num.addEventListener('change', function () {
      var t = parseInt(num.value, 10);
      if (isNaN(t) || t < 1) { t = 1; num.value = '1'; }
      var pos = trucksToPos(t);
      range.value = String(pos);
      render(t, pos);
    });

    var start = parseInt(num.value, 10) || 4;
    var startPos = trucksToPos(start);
    range.value = String(startPos);
    render(start, startPos);
    board.classList.add('is-live');

    if (reduced()) { settle(); return; }
    // Entrance, once: plans rise (CSS, data-enter), the ruler draws to the fleet size, the lamp settles.
    onView(board, { ratio: 0.3, once: true, enter: function () {
      requestAnimationFrame(function () {
        board.classList.add('is-on');
        setTimeout(function () { board.classList.add('is-settled'); }, 1500);
      });
    } });
  }

  function wireTimeline(el) {
    if (reduced()) { el.classList.add('is-on'); return; }
    onView(el, { ratio: 0.4, once: true, enter: function () { el.classList.add('is-on'); } });
  }

  /* ================= Calculator: live results ================= */
  function wireCalculator(card) {
    var form = card.querySelector('.calc-form');
    var result = d.getElementById('calc-result');
    if (!form || !result) return;
    var ids = ['calc-trucks', 'calc-hours', 'calc-rate', 'calc-collection-rate'];
    var mins = [1, 0, 0, 0], maxs = [10000, 168, 1000, 100];
    var inputs = ids.map(function (id) { return d.getElementById(id); });
    var formula = card.querySelector('[data-formula]');
    var split = card.querySelector('[data-split]'), paidOut = card.querySelector('[data-paid]'), unpaidOut = card.querySelector('[data-unpaid]');
    var figures = [d.getElementById('calc-eligible-value'), d.getElementById('calc-uncollected-value')];

    // Mirrors the page script's own checks without side effects, so typing never moves focus or shows errors.
    var names = ['the number of trucks', 'your detention hours per week', 'your detention rate', 'the share that gets paid'];
    function state() {
      var overMax = false, ok = true, missing = -1, bad = false;
      inputs.forEach(function (input, i) {
        var v = parseFloat(input.value);
        if (input.value.trim() === '' || isNaN(v) || v < mins[i]) { ok = false; if (missing < 0) { missing = i; bad = !!(input.validity && input.validity.badInput); } }
        else if (v > maxs[i]) overMax = true;
      });
      return { ok: ok && !overMax, overMax: ok && overMax, missing: missing, bad: bad };
    }
    function run() {
      if (form.requestSubmit) form.requestSubmit();
      else form.dispatchEvent(new Event('submit', { cancelable: true }));
    }

    // Neutral state: while a field is empty or out of range the old figures are hidden behind a dash,
    // so a stale result is never shown next to an unfinished entry.
    var lastFormula = formula ? formula.textContent : '';
    Array.prototype.forEach.call(card.querySelectorAll('.dc-roll'), function (r) {
      var dash = d.createElement('span');
      dash.className = 'dc-dash'; dash.setAttribute('aria-hidden', 'true'); dash.textContent = '$ \u2014';
      r.appendChild(dash);
    });
    function setEmpty(s) {
      var empty = !s.ok && !s.overMax;
      result.classList.toggle('is-empty', empty);
      if (!formula) return;
      if (empty) formula.textContent = s.bad ? 'That entry is not a usable number: enter ' + names[s.missing] + ' as a plain number.' : 'Add ' + names[s.missing] + ' to see the estimate.';
      else if (formula.textContent !== lastFormula && result.classList.contains('was-empty')) formula.textContent = lastFormula;
      result.classList.toggle('was-empty', empty);
    }

    // Results run once typing settles (400 ms), not on every keystroke.
    var SETTLE = 400, timer;
    form.addEventListener('input', function () {
      clearTimeout(timer);
      var s = state();
      setEmpty(s);
      result.classList.toggle('is-stale', s.ok);
      if (s.ok) timer = setTimeout(run, SETTLE);
    });
    // A value above its ceiling (168 h a week, 100%, ...) is capped by the page script when the field is left.
    form.addEventListener('change', function () { if (state().overMax) { clearTimeout(timer); result.classList.remove('is-stale', 'is-empty'); run(); } });
    form.addEventListener('submit', function () {
      clearTimeout(timer);
      result.classList.remove('is-stale');
      var s = state();
      if (s.ok || s.overMax) result.classList.remove('is-empty', 'was-empty');
      echo();
    });

    var fmtN = function (n) { return n.toLocaleString('en-US', { maximumFractionDigits: 2 }); };
    function echo() {
      var v = inputs.map(function (i) { return parseFloat(i.value); });
      // only valid, in-range values ever reach the formula line
      if (v.some(function (x, i) { return !isFinite(x) || x < mins[i] || x > maxs[i]; })) return;
      if (formula) { formula.textContent = fmtN(v[0]) + (v[0] === 1 ? ' truck' : ' trucks') + ' \u00d7 ' + fmtN(v[1]) + ' h a week \u00d7 52 weeks \u00d7 $' + fmtN(v[2]) + ' an hour'; lastFormula = formula.textContent; }
      var c = Math.min(100, Math.max(0, v[3]));
      if (split) split.style.setProperty('--paid', String(c / 100));
      if (paidOut) paidOut.textContent = fmtN(Math.round(c * 10) / 10) + '%';
      if (unpaidOut) unpaidOut.textContent = fmtN(Math.round((100 - c) * 10) / 10) + '%';
    }

    // The new figure replaces the old one outright (the old one is never kept on screen), then settles
    // 18% up or down in 200 ms: opacity and transform only, no blur, and a running settle is cancelled first.
    var toNum = function (t) { return parseFloat(String(t).replace(/[^0-9.]/g, '')) || 0; };
    var last = figures.map(function (f) { return f ? f.textContent : ''; });
    function roll(el, before, after) {
      el.classList.toggle('is-long', after.length > 10);
      if (reduced() || !el.animate) return;
      if (el.getAnimations) el.getAnimations().forEach(function (a) { a.cancel(); });
      var dir = toNum(after) >= toNum(before) ? 1 : -1;
      el.animate(
        [{ transform: 'translateY(' + (dir * 18) + '%)', opacity: 0 }, { transform: 'translateY(0)', opacity: 1 }],
        { duration: 200, easing: 'cubic-bezier(.22,1,.36,1)' });
    }
    if ('MutationObserver' in w) {
      var mo = new MutationObserver(function () {
        var changed = false;
        figures.forEach(function (f, i) {
          if (!f) return;
          var now = f.textContent;
          if (now !== last[i]) { roll(f, last[i], now); last[i] = now; changed = true; }
        });
        if (changed) echo();
      });
      figures.forEach(function (f) { if (f) mo.observe(f, { childList: true, characterData: true, subtree: true }); });
    }
  }

  function init() {
    var board = d.querySelector('[data-board]');
    if (board) wireBoard(board);
    var time = d.querySelector('[data-time]');
    if (time) wireTimeline(time);
    var card = d.getElementById('detention-calculator-card');
    if (card) wireCalculator(card);
  }
  if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', init); else init();
})(window, document);
