/* Neurokey billing: reads the signed-in grown-up's plan and opens Lemon Squeezy checkout.
   Plan comes from the server (subscriptions table), never from the browser. */
(function () {
  'use strict';
  var cfg = window.NEUROKEY_CONFIG || {};
  var urls = { fm: cfg.CHECKOUT_MONTHLY, fy: cfg.CHECKOUT_YEARLY };
  var ok = function (u) { return typeof u === 'string' && /^https:\/\//.test(u) && !/YOUR_/.test(u); };
  var B = window.NK_BILLING = { on: ok(urls.fm) && ok(urls.fy), sub: null, user: null, client: null };

  B.checkout = function (p) {
    if (!B.user || !ok(urls[p])) return;
    var u = urls[p] + (urls[p].indexOf('?') < 0 ? '?' : '&') +
      'checkout[email]=' + encodeURIComponent(B.user.email) +
      '&checkout[custom][user_id]=' + encodeURIComponent(B.user.id);
    location.href = u;
  };
  B.manage = function () { if (B.sub && B.sub.portal_url) location.href = B.sub.portal_url; };

  B.refresh = async function () {
    if (!B.client || !B.user) return;
    var r = await B.client.from('subscriptions').select('*').eq('user_id', B.user.id).maybeSingle();
    B.sub = r && r.data || null;
    var p = B.sub && B.sub.plan || 'free';
    if (B.sub && B.sub.ends_at && B.sub.status !== 'active' && B.sub.status !== 'on_trial' &&
        new Date(B.sub.ends_at) < new Date()) p = 'free';
    plan = p; try { store.set('nk_plan', p); } catch (e) {}
    if (typeof showPlans === 'function' && !document.getElementById('plans').hidden) showPlans();
  };

  /* auth.js calls this after sign-in and on page load with a session */
  window.NK_onAuth = function (client, user) {
    B.client = client; B.user = user;
    if (user) B.refresh(); else { plan = 'free'; }
  };
})();
