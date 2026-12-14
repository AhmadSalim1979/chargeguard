/*
MOOSA_CMO_UTM_SIGNUP_PASSTHROUGH_ACTIVE_20260904 (V2.6 staging, 2026-12-14)
Forwards the visitor's own utm_source/utm_medium/utm_campaign/utm_content/
utm_term query params (whatever they actually arrived with -- never a
fabricated value) onto every outbound "Start a free trial" signup link,
so app.chargeguard.net's signup flow can attribute a signup back to the
real marketing touch that drove it.

V2.6: the params are kept for the rest of the browser tab's session
(sessionStorage), so a visitor who lands from an ad, reads Pricing and
then starts a trial is still attributed. The internal QA marker cg_qa=1
is forwarded the same way, so a QA journey that starts on chargeguard.net
reaches signup flagged is_internal_qa and stays out of commercial counts.
Direct/organic visitors with nothing stored are unaffected (no-op).
*/
(function () {
  var KEY = 'cg_attribution_v1';
  var keys = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term', 'cg_qa'];
  var params = new URLSearchParams(window.location.search);
  var found = {};
  var any = false;
  keys.forEach(function (k) {
    var v = params.get(k);
    if (k === 'cg_qa' && v !== '1') return;
    if (v && v.length < 256) { found[k] = v; any = true; }
  });
  try {
    if (any) {
      window.sessionStorage.setItem(KEY, JSON.stringify(found));
    } else {
      var saved = window.sessionStorage.getItem(KEY);
      if (saved) { found = JSON.parse(saved) || {}; any = Object.keys(found).length > 0; }
    }
  } catch (e) { /* storage blocked: fall back to this page's own params */ }
  if (!any) return;

  document.querySelectorAll('a[href^="https://app.chargeguard.net/signup"]').forEach(function (a) {
    try {
      var url = new URL(a.href);
      keys.forEach(function (k) { if (found[k]) url.searchParams.set(k, found[k]); });
      a.href = url.toString();
    } catch (e) { /* leave link untouched on any parse failure */ }
  });
})();
