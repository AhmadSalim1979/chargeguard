/* ChargeGuard V2 · /contact · accessible errors for #qiyadon-contact-form (fix round F2).
   An additional script: the form markup and its own submit script are untouched (byte-for-byte).
   - Native constraint validation still decides validity; this script only replaces the browser's
     temporary bubble with a persistent error under each field (aria-invalid + aria-describedby),
     and moves focus to the first field with an error.
   - After a valid submit, focus moves to the status message, because the page's own script disables
     the focused submit button (which would otherwise drop focus to <body>).
   No JS: the form behaves exactly as before. */
(function (d) {
  'use strict';
  function init() {
    var form = d.getElementById('qiyadon-contact-form');
    var status = d.getElementById('contact-form-status');
    if (!form || !status) return;

    var fields = [
      { id: 'cf-name', empty: 'Enter your name.' },
      { id: 'cf-email', empty: 'Enter your email address.', bad: 'Enter an email address like name@company.com.' },
      { id: 'cf-message', empty: 'Write a message so we know how to help.' }
    ].map(function (f) {
      f.input = d.getElementById(f.id);
      if (!f.input) return null;
      var err = d.createElement('p');
      err.className = 'cf-error';
      err.id = f.id + '-error';
      err.hidden = true;
      f.input.insertAdjacentElement('afterend', err);
      var by = f.input.getAttribute('aria-describedby');
      f.input.setAttribute('aria-describedby', (by ? by + ' ' : '') + err.id);
      f.err = err;
      return f;
    }).filter(Boolean);

    // Whitespace alone passes "required" but sends an empty value; treat it as empty.
    function message(f) {
      var el = f.input;
      el.setCustomValidity('');
      if (el.value.trim() === '' && el.value !== '') el.setCustomValidity(f.empty);
      if (el.validity.valid) return '';
      if (el.validity.valueMissing || el.validity.customError) return f.empty;
      return f.bad || f.empty;
    }
    function show(f, text) {
      f.err.textContent = text;
      f.err.hidden = !text;
      if (text) f.input.setAttribute('aria-invalid', 'true'); else f.input.removeAttribute('aria-invalid');
    }

    var attempted = false;
    // Capture phase on the form: runs before the browser shows its bubble, for each invalid field.
    form.addEventListener('invalid', function (e) {
      var f = fields.filter(function (x) { return x.input === e.target; })[0];
      if (!f) return;
      e.preventDefault();
      attempted = true;
      show(f, message(f));
    }, true);

    // Runs before the browser's own validation (click on submit, or Enter in a field).
    function check() {
      var first = null;
      fields.forEach(function (f) {
        var m = message(f);
        show(f, m);
        if (m && !first) first = f;
      });
      if (first) {
        attempted = true;
        // after the browser's validation pass has run
        setTimeout(function () { first.input.focus(); }, 0);
      }
    }
    var send = form.querySelector('button[type="submit"]');
    if (send) send.addEventListener('click', check);
    form.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && e.target && e.target.tagName === 'INPUT') check();
    });

    // Once an error is showing, each field updates as the visitor fixes it.
    fields.forEach(function (f) {
      f.input.addEventListener('input', function () { if (attempted) show(f, message(f)); else message(f); });
      f.input.addEventListener('blur', function () { if (attempted) show(f, message(f)); });
    });

    // A valid submit: the page's own script disables the button, so give focus to the status message.
    status.setAttribute('tabindex', '-1');
    form.addEventListener('submit', function () {
      fields.forEach(function (f) { show(f, ''); });
      attempted = false;
      setTimeout(function () { status.focus(); }, 0);
    });
  }
  if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', init); else init();
})(document);
