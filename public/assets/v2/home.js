/* ChargeGuard V2 · homepage story (home.js). Needs gsap + ScrollTrigger and cg2.js.
   Every motion here has one of three jobs: explain the workflow, show one load's record
   filling in, or give feedback. Only the dock clock counts, and its minutes and dollars
   are real values (minute × $65 ÷ 60). The HTML already holds every final state, so
   without JS, or with reduced motion, nothing here runs and everything is shown. */
(function (w, d) {
  'use strict';
  var html = d.documentElement;
  var ready = function () { w.__cgMotionReady = true; };
  if (!html.classList.contains('motion')) { ready(); return; }
  if (!w.gsap || !w.ScrollTrigger || !w.CG2) { html.classList.remove('motion'); ready(); return; }
  var gsap = w.gsap, ST = w.ScrollTrigger, CG2 = w.CG2;
  gsap.registerPlugin(ST);

  /* ---------- helpers ---------- */
  var q = function (s, r) { return (r || d).querySelector(s); };
  var qa = function (s, r) { return Array.prototype.slice.call((r || d).querySelectorAll(s)); };
  var OUT = 'power3.out', INOUT = 'power2.inOut', IN = 'power1.in';
  var pad = function (n) { return (n < 10 ? '0' : '') + n; };
  var usd = function (v) { return '$' + v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); };
  var hm = function (m) { var h = Math.floor(m / 60), r = m % 60; return h ? h + ' h ' + pad(r) + ' min' : r + ' min'; };
  var clockTime = function (t) { var h = Math.floor(t / 60) % 24, m = t % 60; return (h % 12 || 12) + ':' + pad(m) + (h < 12 ? ' AM' : ' PM'); };
  var ARRIVE = 552, FREE = 120, DET = 93, RATE = 65; // 9:12 AM, 2 h free, 1 h 33 min at $65/h

  /* The dock clock. m = minutes since arrival (0 → 213). Hands and arcs move continuously;
     the readout changes whole minute by whole minute, dollars in lockstep. */
  function dockClock(root) {
    var k = function (s) { return q('[data-clk="' + s + '"]', root); };
    var free = k('free'), det = k('det'), hh = k('hh'), mh = k('mh'), now = k('now'), label = k('label'), min = k('min'), money = k('usd');
    var last = -1;
    return function (m) {
      m = Math.max(0, Math.min(FREE + DET, m));
      var t = ARRIVE + m;
      hh.setAttribute('transform', 'rotate(' + ((t % 720) / 2).toFixed(2) + ' 120 120)');
      mh.setAttribute('transform', 'rotate(' + ((t % 60) * 6).toFixed(2) + ' 120 120)');
      free.setAttribute('stroke-dashoffset', (FREE - Math.min(m, FREE)).toFixed(2));
      det.setAttribute('stroke-dashoffset', (DET - Math.max(0, m - FREE)).toFixed(2));
      var whole = Math.floor(m + 1e-6);
      if (whole === last) return;
      last = whole;
      now.textContent = clockTime(ARRIVE + whole);
      var inFree = whole < FREE;
      root.classList.toggle('is-free', inFree);
      label.textContent = inFree ? 'Free time left' : 'Detention';
      min.textContent = inFree ? hm(FREE - whole) : hm(whole - FREE);
      money.textContent = inFree ? '$0.00' : usd((whole - FREE) * RATE / 60);
    };
  }
  function sweep(tl, setter, at, freeDur, detDur) {
    var o = { m: 0 };
    tl.to(o, { m: FREE, duration: freeDur, ease: 'none', onUpdate: function () { setter(o.m); } }, at)
      .to(o, { m: FREE + DET, duration: detDur, ease: 'none', onUpdate: function () { setter(o.m); } }, at + freeDur);
  }
  // A ledger cell holds a placeholder and its value; filling it cross-fades the two.
  function fill(tl, cell, at, dur) {
    if (!cell) return;
    dur = dur || 0.25;
    tl.to(qa('.ph', cell), { autoAlpha: 0, duration: dur * 0.6, ease: IN }, at)
      .to(q('.v', cell), { autoAlpha: 1, duration: dur, ease: OUT }, at + dur * 0.2);
  }
  function resetCells(root) {
    qa('.cell', root).forEach(function (c) {
      var ph = qa('.ph', c);
      gsap.set(ph, { autoAlpha: 0 });
      gsap.set(ph[ph.length - 1], { autoAlpha: 1 });   // the dash, or the only placeholder
      gsap.set(q('.v', c), { autoAlpha: 0 });
    });
  }
  function pills(root) {
    var o = {};
    qa('.ledger__state > .pill', root).forEach(function (p) { o[p.getAttribute('data-st')] = p; });
    return o;
  }
  function swapPill(tl, from, to, at) {
    tl.to(from, { autoAlpha: 0, duration: 0.15, ease: IN }, at).to(to, { autoAlpha: 1, duration: 0.25, ease: OUT }, at + 0.08);
  }

  /* =====================================================================
     HERO · the 9-second diagram (≤ 3 steps on phones, only when in view)
     ===================================================================== */
  var hero = q('#hero-dgm');
  var hd = q('.hd', hero);
  var H = function (n) { return q('[data-b="' + n + '"]', hd); };
  var contract = H('contract'), ratecon = H('ratecon'), clockBox = H('clock'), ledger = H('ledger'), stamp = H('stamp'), flag = H('flag');
  var row = function (n) { return q('[data-row="' + n + '"] .cell', ledger); };
  var fiveItems = {};
  qa('[data-five] [data-n]').forEach(function (li) { fiveItems[li.getAttribute('data-n')] = li; });
  var setHeroClock = dockClock(clockBox);
  // Opening frame (V2.4): set the dock clock to 9:12 AM and show it as soon as this script runs, before
  // the font wait below; CSS keeps it hidden until now so its final 12:45 PM state never flashes.
  if (d.documentElement.classList.contains('motion')) { setHeroClock(0); clockBox.style.opacity = '1'; clockBox.style.visibility = 'visible'; }
  var hPills = pills(ledger);
  // The rig at the dock (V2.3): it settles on its suspension as the sequence starts; the
  // driver's Departed tap appears when the dock clock reaches 12:45 PM. Nothing here suggests
  // GPS or automatic arrival: the times come from the driver's two taps.
  var rigTractor = qa('.hero__rig .rig-tractor'), rigVan = qa('.hero__rig .rig-van');
  var tapOut = q('.hero__rig [data-tap="out"]'), dockClockFace = q('.clock', clockBox);
  var fly = d.createElement('div'); fly.className = 'fly'; fly.setAttribute('aria-hidden', 'true'); hero.appendChild(fly);
  var isDesk = function () { return w.matchMedia('(min-width: 1024px)').matches; };
  var mark = function (tl, n, at) { tl.call(function () { fiveItems[n].style.setProperty('--on', '1'); }, null, at); };

  function chip(fromEl, toEl, text) {
    var sR = hero.getBoundingClientRect(), a = fromEl.getBoundingClientRect(), b = toEl.getBoundingClientRect();
    var c = d.createElement('span'); c.className = 'chip'; c.textContent = text; fly.appendChild(c);
    var cw = c.offsetWidth, ch = c.offsetHeight;
    return { el: c, ax: a.left - sR.left + a.width - cw - 6, ay: a.top - sR.top + (a.height - ch) / 2, bx: b.right - sR.left - cw, by: b.top - sR.top + (b.height - ch) / 2 };
  }
  function flyChip(tl, c, at) {
    tl.set(c.el, { x: c.ax, y: c.ay }, 0)
      .to(c.el, { opacity: 1, duration: 0.15, ease: OUT }, at)
      .to(c.el, { x: c.bx, y: c.by, duration: 0.6, ease: INOUT }, at + 0.08)
      .to(c.el, { opacity: 0, duration: 0.16, ease: IN }, at + 0.64);
  }

  function heroInitial(desk) {
    fly.innerHTML = '';
    Object.keys(fiveItems).forEach(function (n) { fiveItems[n].style.setProperty('--on', '0'); });
    var tiltC = desk ? { rotationY: 6, rotation: -1.6 } : { rotation: -1.2 };
    var tiltR = desk ? { rotationY: 6, rotation: 1.2 } : { rotation: 1.2 };
    gsap.set([contract, ratecon], { transformPerspective: 1400, transformOrigin: desk ? '100% 50%' : '50% 50%' });
    // The documents and the clock are there from the opening frame on every screen (V2.4), so a still
    // shows where the numbers come from; only the reading marks, the stamp and the ledger's figures
    // arrive, each as its source is read.
    var hidden = { autoAlpha: 1, y: 0, z: 0, filter: 'none' };
    gsap.set(contract, Object.assign({}, hidden, tiltC));
    gsap.set(ratecon, Object.assign({}, hidden, tiltR));
    gsap.set(qa('.hl', hd), { autoAlpha: 0, scale: 1.3 });
    gsap.set(stamp, { autoAlpha: 0, scale: 0.9 });
    gsap.set(clockBox, { autoAlpha: 1, y: 0 });
    setHeroClock(0);
    resetCells(ledger);
    gsap.set([hPills.invoiced, hPills.short], { autoAlpha: 0 });
    gsap.set(hPills.building, { autoAlpha: 1 });
    gsap.set(flag, { autoAlpha: 0, y: 8 });
    if (desk) { gsap.set(rigTractor, { y: -3 }); gsap.set(rigVan, { y: -1.5 }); gsap.set(tapOut, { autoAlpha: 0 }); }
  }
  function settle(tl, at) {
    tl.to(rigTractor, { y: 0, duration: 1.1, ease: 'power2.out' }, at)
      .to(rigVan, { y: 0, duration: 0.9, ease: 'power2.out' }, at + 0.1);
  }
  // A document being read lifts slightly towards you, then settles back once its figures are in the record.
  var readUp = { y: -8, z: 30, duration: 0.5, ease: OUT };
  var readDown = { y: 0, z: 0, duration: 0.6, ease: INOUT };

  function heroDesk() {
    heroInitial(true);
    // measure the final layout for the fly-chips (documents are in place, only transparent)
    var cTerms = chip(q('[data-hl="rate"]', contract), row('terms'), '2 h free, $65/h');
    var cLh = chip(q('[data-hl="lh"]', ratecon), row('lh'), '$1,850.00');
    var cFsc = chip(q('[data-hl="fsc"]', ratecon), row('fsc'), '$375.00');
    var tl = gsap.timeline({ paused: true });
    // Beat 0 · the rig is already at the dock; it settles on its suspension (0 – 1.2 s)
    settle(tl, 0);
    // Beat 1 · the contract arrives; its terms lock on and you confirm them (0.2 – 2.3 s)
    tl.to(contract, readUp, 0.2).to(contract, readDown, 2.0)
      .to(qa('.hl', contract), { autoAlpha: 1, scale: 1, duration: 0.4, stagger: 0.12, ease: OUT }, 0.85)
      .to(stamp, { autoAlpha: 1, scale: 1, duration: 0.4, ease: OUT }, 1.3);
    flyChip(tl, cTerms, 1.5);
    fill(tl, row('terms'), 2.05);
    // Beat 2 · the rate con gives linehaul and fuel; the load is contracted (1.9 – 3.8 s)
    tl.to(ratecon, readUp, 1.9).to(ratecon, readDown, 3.5)
      .to(qa('.hl', ratecon), { autoAlpha: 1, scale: 1, duration: 0.4, stagger: 0.1, ease: OUT }, 2.5);
    flyChip(tl, cLh, 2.75);
    flyChip(tl, cFsc, 2.9);
    fill(tl, row('lh'), 3.3); fill(tl, row('fsc'), 3.42);
    mark(tl, 'contracted', 3.5);
    // Beat 3 · the dock clock: free time runs out, then detention by the minute (3.7 – 6.7 s)
    tl.to(dockClockFace, { scale: 1.07, duration: 0.3, ease: OUT, transformOrigin: '50% 50%' }, 4.0)
      .to(dockClockFace, { scale: 1, duration: 0.45, ease: INOUT }, 4.3);
    sweep(tl, setHeroClock, 4.15, 1.05, 1.4);
    tl.to(tapOut, { autoAlpha: 1, duration: 0.4, ease: OUT }, 6.6);
    fill(tl, row('det'), 6.65);
    mark(tl, 'earned', 6.7);
    // Beat 4 · the record becomes the invoice (6.9 – 7.4 s)
    fill(tl, row('total'), 6.95);
    swapPill(tl, hPills.building, hPills.invoiced, 7.0);
    mark(tl, 'invoiced', 7.1);
    // Beat 5 · the payment is matched; the short pay is flagged (7.5 – 8.8 s), then rest
    fill(tl, row('paid'), 7.55);
    mark(tl, 'paid', 7.7);
    tl.to(flag, { autoAlpha: 1, y: 0, duration: 0.5, ease: OUT }, 8.0);
    swapPill(tl, hPills.invoiced, hPills.short, 8.0);
    mark(tl, 'outstanding', 8.2);
    tl.to({}, { duration: 0.1 }, 8.7);
    return tl;
  }
  function heroPhone() {
    heroInitial(false);
    var heroSection = hero.closest('.hero'); if (heroSection) heroSection.classList.add('rig-phone');
    var tl = gsap.timeline({ paused: true });
    // Phones, about 3 s in all. Each ledger figure fills the moment its source is read, so no
    // money field waits empty while something else animates.
    // Step 1 · the contract's terms are read and confirmed → Contract terms (0 – 0.45 s)
    tl.to(qa('.hl', contract), { autoAlpha: 1, scale: 1, duration: 0.25, stagger: 0.06, ease: OUT }, 0)
      .to(stamp, { autoAlpha: 1, scale: 1, duration: 0.25, ease: OUT }, 0.2);
    fill(tl, row('terms'), 0.3, 0.2);
    // the rate con's linehaul and fuel → their rows, and the load is contracted (0.4 – 0.85 s)
    tl.to(qa('.hl', ratecon), { autoAlpha: 1, scale: 1, duration: 0.25, stagger: 0.06, ease: OUT }, 0.4);
    fill(tl, row('lh'), 0.55, 0.2); fill(tl, row('fsc'), 0.65, 0.2);
    mark(tl, 'contracted', 0.8);
    // Step 2 · the dock clock: free time runs out, then detention by the minute (0.9 – 2.3 s)
    sweep(tl, setHeroClock, 0.9, 0.5, 0.9);
    fill(tl, row('det'), 2.3, 0.2);
    mark(tl, 'earned', 2.32);
    // Step 3 · invoice, payment, short pay (2.45 – 3.1 s)
    fill(tl, row('total'), 2.45, 0.2);
    swapPill(tl, hPills.building, hPills.invoiced, 2.45);
    mark(tl, 'invoiced', 2.5);
    fill(tl, row('paid'), 2.65, 0.2);
    mark(tl, 'paid', 2.7);
    tl.to(flag, { autoAlpha: 1, y: 0, duration: 0.35, ease: OUT }, 2.8);
    swapPill(tl, hPills.invoiced, hPills.short, 2.8);
    mark(tl, 'outstanding', 2.85);
    return tl;
  }

  var heroTl = null, heroStarted = false, heroAway = false, heroDesktop = isDesk();
  var player = CG2.player(q('[data-player]', hero), {
    pause: function () { if (heroTl) heroTl.pause(); },
    play: function () { if (heroTl) heroTl.play(); },
    replay: function () { startHero(true); }
  });
  function startHero(play) {
    if (heroTl) heroTl.kill();
    gsap.set(qa('.v, .ph', ledger).concat([flag, stamp, clockBox, contract, ratecon, tapOut, dockClockFace], qa('.hl', hd)), { clearProps: 'all' });
    gsap.set(rigTractor.concat(rigVan), { clearProps: 'transform' });
    heroTl = heroDesktop ? heroDesk() : heroPhone();
    heroTl.timeScale(1);
    heroTl.eventCallback('onComplete', function () { player.finish(); });
    player.reset();
    if (play) { heroStarted = true; heroTl.play(0); }
  }
  // Phones: the record must never be read empty. If the visitor scrolls fast, so the ledger reaches
  // the middle of the screen before the sequence is done, it plays out at 4× speed; if the diagram
  // was jumped over or scrolled past (anchor link, fling, reload lower down), it rests complete.
  // Pause, pressed by the visitor, is always honoured.
  function phoneGuard() {
    var raf = 0;
    function check() {
      raf = 0;
      if (!heroTl || stilled || heroDesktop) return off();
      if (heroTl.progress() >= 1) return off();
      if (player.paused) return;
      var r = ledger.getBoundingClientRect(), vh = w.innerHeight, top = hd.getBoundingClientRect().top;
      if (r.bottom < 0 || top < -0.6 * hd.offsetHeight) { heroStarted = true; heroTl.progress(1); return off(); }
      // The ledger is already on screen: the figures arrive faster, so none sits empty in view.
      var k = r.top < vh * 0.5 ? 6 : r.top < vh * 0.8 ? 3 : 1;
      if (k > 1) { if (!heroStarted) { heroStarted = true; heroTl.play(0); } if (heroTl.timeScale() < k) heroTl.timeScale(k); }
    }
    function on() { if (!raf) raf = requestAnimationFrame(check); }
    function off() { w.removeEventListener('scroll', on); if (raf) cancelAnimationFrame(raf); raf = 0; }
    w.addEventListener('scroll', on, { passive: true });
    heroTl.eventCallback('onUpdate', on);   // also while it plays (a jump fires only one scroll event)
    check();
  }
  // Fonts first, so the fly-chips measure the final layout; never wait more than 1.2 s.
  var fontsReady = d.fonts && d.fonts.ready ? d.fonts.ready : Promise.resolve();
  Promise.race([fontsReady, new Promise(function (r) { setTimeout(r, 1200); })]).then(function () {
    if (stilled) return;
    startHero(false);
    if (!heroDesktop) {
      phoneGuard();
      // Phones: the rig sits at the top of the hero, so it settles on load, once (about 1 s).
      gsap.fromTo(rigTractor, { y: -3 }, { y: 0, duration: 1.1, ease: 'power2.out', delay: 0.15 });
      gsap.fromTo(rigVan, { y: -1.5 }, { y: 0, duration: 0.9, ease: 'power2.out', delay: 0.25 });
    }
    CG2.onView(hd, {
      // Phones: start as soon as the documents are on screen (the old 75 % gate started the
      // sequence only when the ledger was half-way up the screen, so it was seen empty).
      ratio: heroDesktop ? 0.5 : 0.2,
      leaveRatio: 0,   // phones: leaving the screen entirely completes it (see phoneGuard for fast scrolls)
      enter: function () {
        if (!heroStarted) { heroStarted = true; if (!player.paused) heroTl.play(0); return; }
        if (heroAway && !player.paused && heroTl.progress() < 1) heroTl.play();
        heroAway = false;
      },
      leave: function () {
        if (!heroTl || heroTl.progress() >= 1 || !heroStarted || player.paused) return;
        if (heroDesktop) { heroTl.pause(); heroAway = true; }
        else { heroTl.progress(1); }   // phones: never left half-built
      }
    });
  });

  /* =====================================================================
     STORY · desktop: one sticky stage scrubbed by scroll; phones: stacked
     ===================================================================== */
  var story = q('#story');
  var chaps = qa('.chap', story);
  var railLinks = qa('[data-rail]', story);
  var railFill = q('.rail__fill', story);
  var mm = gsap.matchMedia();

  mm.add('(min-width: 1024px)', function () {
    var stage = q('#stage'), work = q('.stage__work', stage), rec = q('.stage__record', stage);
    var clone = function (sel) { var n = q(sel, story).cloneNode(true); qa('[id]', n).forEach(function (e) { e.removeAttribute('id'); }); return n; };
    var L = {
      scatter: clone('[data-fig="scatter"] .scatter'),
      contract: clone('[data-fig="contract"] .doc'),
      ratecon: clone('[data-fig="ratecon"] .doc'),
      taps: clone('[data-fig="taps"] .taps'),
      dock: clone('[data-fig="clock"] .dock'),
      invoice: clone('[data-fig="invoice"] .invoice'),
      remit: clone('[data-fig="payment"] .remit'),
      ledger: clone('[data-fig="payment"] .ledger')
    };
    ['scatter', 'contract', 'ratecon', 'taps', 'dock', 'invoice', 'remit'].forEach(function (k) { work.appendChild(L[k]); });
    rec.appendChild(L.ledger);
    qa('img', stage).forEach(function (i) { i.loading = 'eager'; });
    // Short desktop windows: scale the 700 px stage so it always fits under the nav.
    // Scale by the stage's real content height (the ledger can run past the nominal 700 px).
    var fit = function () { var nav = q('.nav').offsetHeight; var h = Math.max(700, stage.scrollHeight); stage.style.setProperty('--k', Math.min(1, (w.innerHeight - nav - 16) / h).toFixed(3)); };
    fit(); w.addEventListener('resize', fit); if (d.fonts && d.fonts.ready) d.fonts.ready.then(fit);

    var setStageClock = dockClock(L.dock);
    var sp = pills(L.ledger);
    var cell = function (sel) { return q(sel + ' .cell', L.ledger); };
    var five = function (n) { return cell('[data-n="' + n + '"]'); };
    var frags = qa('.frag', L.scatter);
    var docsIn = { autoAlpha: 0, y: 26, filter: 'blur(8px)' };

    // Start state
    gsap.set(frags, { autoAlpha: 0, y: 30, filter: 'blur(6px)' });
    gsap.set([L.contract, L.ratecon, L.invoice], docsIn);
    gsap.set(qa('.hl', L.contract).concat(qa('.hl', L.ratecon)), { autoAlpha: 0, scale: 1.25 });
    gsap.set(q('.stamp', L.contract), { autoAlpha: 0, scale: 0.9 });
    gsap.set(qa('.tap', L.taps), { autoAlpha: 0, y: 22 });
    gsap.set(qa('.dwell span', L.taps), { scaleX: 0, transformOrigin: '0 50%' });
    gsap.set(L.dock, { autoAlpha: 0, y: 16 });
    setStageClock(0);
    gsap.set(qa('.attach li', L.invoice), { autoAlpha: 0, y: 6 });
    gsap.set(L.remit, { autoAlpha: 0, y: 28 });
    gsap.set(q('.flag', L.remit), { autoAlpha: 0, y: 6 });
    gsap.set(L.ledger, { autoAlpha: 0, y: 26 });
    resetCells(L.ledger);
    qa('.ledger__five .cell', L.ledger).forEach(function (c) {   // five numbers start as "not tracked"
      gsap.set(qa('.ph', c), { autoAlpha: 0 }); gsap.set(q('.nt', c), { autoAlpha: 1 });
    });
    gsap.set(q('.nt', five('paid')), { autoAlpha: 0 }); gsap.set(q('.v', five('paid')), { autoAlpha: 1 });
    gsap.set([sp.building, sp.invoiced, sp.short], { autoAlpha: 0 });
    gsap.set(sp.seen, { autoAlpha: 1 });

    // Master timeline: one unit per chapter (0 Today · 1 Seen · 2 Contract · 3 Rate con ·
    // 4 Taps · 5 Detention · 6 Invoice · 7 Payment). Scroll position maps onto it.
    var t = gsap.timeline({ paused: true, defaults: { ease: OUT } });
    // 0 · four places
    t.to(frags, { autoAlpha: 1, y: 0, filter: 'blur(0px)', duration: 0.3, stagger: 0.08 }, 0.02);
    // 1 · only Paid is known: the payment is the one piece that reaches a record
    var fd = q('.f-d', L.scatter);
    var link = d.createElement('i'); link.className = 'st-link'; work.appendChild(link);
    var recTop = rec.offsetTop - work.offsetTop, gapY = 56;
    var dx = work.clientWidth * 0.76 - fd.offsetWidth / 2 - fd.offsetLeft, dy = recTop - gapY - fd.offsetHeight - fd.offsetTop;
    gsap.set(link, { left: work.clientWidth * 0.76, top: recTop - gapY, height: gapY, scaleY: 0, transformOrigin: '50% 0' });
    t.to(frags.filter(function (f) { return f !== fd; }), { autoAlpha: 0, y: -16, duration: 0.18, stagger: 0.03, ease: IN }, 1.0)
      .to(fd, { x: dx, y: dy, rotation: 0, duration: 0.3, ease: INOUT }, 1.04)
      .to(L.ledger, { autoAlpha: 1, y: 0, duration: 0.3 }, 1.1)
      .to(link, { scaleY: 1, duration: 0.14, ease: OUT }, 1.36);
    // 2 · the contract sets the terms
    t.to([fd, link], { autoAlpha: 0, duration: 0.12, ease: IN }, 2.0);
    swapPill(t, sp.seen, sp.building, 2.02);
    ['contracted', 'earned', 'invoiced', 'outstanding'].forEach(function (n) {
      var c = five(n);
      t.to(q('.nt', c), { autoAlpha: 0, duration: 0.08, ease: IN }, 2.04).to(q('.ph:not(.nt)', c), { autoAlpha: 1, duration: 0.1 }, 2.1);
    });
    t.to(L.contract, { autoAlpha: 1, y: 0, filter: 'blur(0px)', duration: 0.3 }, 2.12)
      .to(qa('.hl', L.contract), { autoAlpha: 1, scale: 1, duration: 0.12, stagger: 0.06 }, 2.3)
      .to(q('.stamp', L.contract), { autoAlpha: 1, scale: 1, duration: 0.14, ease: OUT }, 2.5);
    fill(t, cell('[data-row="terms"]'), 2.56, 0.1);
    // 3 · the rate con gives the load
    t.to(L.ratecon, { autoAlpha: 1, y: 0, filter: 'blur(0px)', duration: 0.3 }, 3.04)
      .to(qa('.hl', L.ratecon), { autoAlpha: 1, scale: 1, duration: 0.12, stagger: 0.06 }, 3.26);
    fill(t, cell('[data-row="lh"]'), 3.4, 0.1); fill(t, cell('[data-row="fsc"]'), 3.46, 0.1);
    fill(t, five('contracted'), 3.54, 0.1);
    // 4 · taps
    t.to([L.contract, L.ratecon], { autoAlpha: 0, y: -14, duration: 0.14, ease: IN }, 4.0)
      .to(qa('.tap', L.taps), { autoAlpha: 1, y: 0, duration: 0.26, stagger: 0.07 }, 4.15)
      .to(qa('.dwell span', L.taps)[0], { scaleX: 1, duration: 0.14, ease: INOUT }, 4.28)
      .to(qa('.dwell span', L.taps)[1], { scaleX: 1, duration: 0.11, ease: INOUT }, 4.42);
    fill(t, cell('[data-row="dock"]'), 4.5, 0.1);
    // 5 · the dock clock, scrubbed by scroll
    t.to(L.taps, { autoAlpha: 0, y: -14, duration: 0.1, ease: IN }, 5.0)
      .to(L.dock, { autoAlpha: 1, y: 0, duration: 0.12 }, 5.1);
    sweep(t, setStageClock, 5.14, 0.3, 0.4);
    fill(t, cell('[data-row="det"]'), 5.86, 0.06);
    fill(t, five('earned'), 5.9, 0.06);
    // 6 · the invoice, with the evidence attached
    t.to(L.dock, { autoAlpha: 0, y: -14, duration: 0.1, ease: IN }, 6.0)
      .to(L.invoice, { autoAlpha: 1, y: 0, filter: 'blur(0px)', duration: 0.3 }, 6.1)
      .to(qa('.attach li', L.invoice), { autoAlpha: 1, y: 0, duration: 0.12, stagger: 0.04 }, 6.28);
    swapPill(t, sp.building, sp.invoiced, 6.3);
    fill(t, five('invoiced'), 6.34, 0.1);
    // 7 · the payment is matched; the short pay is flagged (no bounce on a loss)
    t.to(L.invoice, { y: -30, scale: 0.94, autoAlpha: 0.62, duration: 0.25, ease: INOUT }, 7.0)
      .to(L.remit, { autoAlpha: 1, y: 0, duration: 0.25 }, 7.1)
      .to(q('.flag', L.remit), { autoAlpha: 1, y: 0, duration: 0.14 }, 7.3);
    swapPill(t, sp.invoiced, sp.short, 7.32);
    fill(t, five('outstanding'), 7.36, 0.1);
    t.to({}, { duration: 0.01 }, 7.99);

    // Scroll → timeline time. A chapter's change happens while its heading reaches the
    // reading line, then holds while it is read. The detention chapter is long: the clock
    // sweeps across most of it.
    var tops = [], hs = [];
    function measure() { chaps.forEach(function (c, i) { var r = c.getBoundingClientRect(); tops[i] = r.top + w.scrollY; hs[i] = r.height; }); }
    function target() {
      var y = w.scrollY + w.innerHeight * 0.62, i = -1;
      for (var k = 0; k < chaps.length; k++) if (y >= tops[k]) i = k;
      if (i < 0) return 0;
      var p = (y - tops[i]) / hs[i];
      var local = chaps[i].classList.contains('chap--long') ? p / 0.8 : p * 1.7;
      return i + Math.max(0, Math.min(0.999, local));
    }
    function rail(T) {
      var idx = Math.floor(T);
      railLinks.forEach(function (a) {
        var r = +a.getAttribute('data-rail');
        a.classList.toggle('is-active', r === idx);
        a.classList.toggle('is-done', r < idx);
        if (r === idx) a.setAttribute('aria-current', 'step'); else a.removeAttribute('aria-current');
      });
      if (railFill) railFill.style.transform = 'scaleY(' + Math.max(0, Math.min(1, (T - 2) / 5)).toFixed(3) + ')';
    }
    // Scene changes (exit, then enter). When scrolling stops inside one, the stage settles on the
    // nearer side, so two scenes never rest on top of each other. The clock sweep is not a change:
    // it stays scrubbed minute by minute.
    var CHANGES = [[1.0, 1.5], [2.0, 2.42], [3.04, 3.4], [4.0, 4.62], [5.0, 5.22], [6.0, 6.46], [7.0, 7.46]];
    function settle(T) {
      for (var k = 0; k < CHANGES.length; k++) {
        var a = CHANGES[k][0], b = CHANGES[k][1];
        if (T > a && T < b) return (T - a < b - T) ? a : b;
      }
      return T;
    }
    var idle;
    function update() {
      var T = target(), far = Math.abs(T - t.time()) > 1.2;
      gsap.to(t, { time: T, duration: far ? 0.25 : 0.6, ease: 'power3.out', overwrite: true });
      rail(T);
      clearTimeout(idle);
      idle = setTimeout(function () {
        var S = settle(target());
        if (S !== target()) gsap.to(t, { time: S, duration: 0.3, ease: 'power2.out', overwrite: true });
      }, 160);
    }
    measure();
    ST.addEventListener('refresh', measure);
    var trig = ST.create({ trigger: story, start: 'top bottom', end: 'bottom top', onUpdate: update, onRefresh: function () { measure(); update(); } });
    update();
    return function () {
      clearTimeout(idle); ST.removeEventListener('refresh', measure); w.removeEventListener('resize', fit);
      trig.kill(); t.kill();
      work.innerHTML = ''; rec.innerHTML = '';
      railLinks.forEach(function (a) { a.classList.remove('is-active', 'is-done'); a.removeAttribute('aria-current'); });
    };
  });

  // Phones and tablets: stacked chapters, each figure with one simple enter, played in view.
  mm.add('(max-width: 1023px)', function () {
    var figs = qa('.chap__fig', story);
    figs.forEach(function (f) {
      var kind = f.getAttribute('data-fig');
      f.setAttribute('data-enter', /scatter|contract|ratecon|invoice/.test(kind) ? 'doc' : '');
    });
    CG2.enter(figs);
    var dockFig = q('[data-fig="clock"] .dock', story);
    var setPhoneClock = dockClock(dockFig);
    // The copy beside the clock already states $100.75, so the count is short (1.6 s) and starts as
    // soon as most of the dial is on screen. Already scrolled past (reload, anchor, fling)? It rests at the end.
    var past = dockFig.getBoundingClientRect().bottom < 0;
    var ctl = gsap.timeline({ paused: true });
    sweep(ctl, setPhoneClock, 0.1, 0.6, 1.0);
    if (past) ctl.progress(1); else setPhoneClock(0);
    var io = CG2.onView(dockFig, { ratio: 0.15, enter: function () { if (ctl.progress() === 0) ctl.play(); }, leave: function () { if (ctl.progress() > 0) ctl.progress(1); } });
    // Passed over without being seen (fling, jump), then reached scrolling back up: it rests at the end.
    var onPast = function () { if (ctl.progress() === 0 && dockFig.getBoundingClientRect().bottom < 0) { ctl.progress(1); w.removeEventListener('scroll', onPast); } };
    w.addEventListener('scroll', onPast, { passive: true });
    var dw = qa('[data-fig="taps"] .dwell span', story);
    var dwPast = q('[data-fig="taps"] .dwell', story).getBoundingClientRect().bottom < 0;
    if (!dwPast) gsap.set(dw, { scaleX: 0, transformOrigin: '0 50%' });
    var io2 = CG2.onView(q('[data-fig="taps"] .dwell', story), { ratio: 0.5, once: true, enter: function () { gsap.to(dw, { scaleX: 1, duration: 0.4, stagger: 0.25, ease: INOUT }); } });
    return function () {
      io.disconnect(); io2.disconnect(); w.removeEventListener('scroll', onPast); ctl.kill(); setPhoneClock(FREE + DET);
      gsap.set(dw, { clearProps: 'all' });
      figs.forEach(function (f) { f.removeAttribute('data-enter'); f.classList.remove('is-in'); });
    };
  });

  /* =====================================================================
     CLOSE · the short-paid load resolves, once, when it is in view (CSS does the motion)
     ===================================================================== */
  var closeFig = q('[data-close]');
  var closeIO = null;
  if (closeFig) {
    closeFig.classList.add('is-pre');
    closeIO = CG2.onView(closeFig, { ratio: 0.6, once: true, enter: function () { closeFig.classList.remove('is-pre'); } });
  }

  /* =====================================================================
     Reduced motion switched on mid-visit: every final state, at once, for the rest of the visit
     ===================================================================== */
  var stilled = false;
  function still() {
    if (stilled) return; stilled = true;
    if (heroTl) heroTl.progress(1).pause();
    fly.innerHTML = '';
    Object.keys(fiveItems).forEach(function (n) { fiveItems[n].style.setProperty('--on', '1'); });
    var pl = q('[data-player]', hero); if (pl) pl.hidden = true;
    mm.revert();
    if (closeIO) closeIO.disconnect();
    if (closeFig) closeFig.classList.remove('is-pre');
  }
  var mqR = w.matchMedia('(prefers-reduced-motion: reduce)');
  var onR = function (e) { if (e.matches) still(); };
  if (mqR.addEventListener) mqR.addEventListener('change', onR); else if (mqR.addListener) mqR.addListener(onR);

  w.addEventListener('load', function () { ST.refresh(); });
  ready();
})(window, document);
