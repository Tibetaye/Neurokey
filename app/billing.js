/* Neurokey billing: reads the signed-in grown-up's plan and opens Lemon Squeezy checkout.
   Plan comes from the server (subscriptions table), never from the browser. */
(function () {
  'use strict';
  var cfg = window.NEUROKEY_CONFIG || {};
  var urls = { fm: cfg.CHECKOUT_MONTHLY, fy: cfg.CHECKOUT_YEARLY };
  var ok = function (u) { return typeof u === 'string' && /^https:\/\//.test(u) && !/YOUR_/.test(u); };
  var B = window.NK_BILLING = { on: ok(urls.fm) && ok(urls.fy), sub: null, user: null, client: null };


  /* ---- Paywall: with billing on, the app is locked until a trial or plan is active ---- */
  var pw = null, pollT = null, polls = 0;
  function buildPaywall() {
    if (pw) return pw;
    var st = document.createElement('style');
    st.textContent = '#paywall{position:fixed;inset:0;z-index:45;overflow:auto;padding:24px 16px;background:radial-gradient(900px 420px at 50% -100px,color-mix(in srgb,var(--char) 30%,transparent),transparent),var(--bg)}' +
      '#paywall .in{max-width:460px;margin:0 auto;text-align:center}#paywall .pc{background:var(--card);border:2px solid var(--line);border-radius:22px;padding:16px;margin:12px 0;text-align:left}' +
      '#paywall .pc b{font-size:19px}#paywall .pr{font:800 24px "Baloo 2",sans-serif}#paywall .go3{width:100%;margin-top:10px;padding:14px;border-radius:999px;border:0;background:linear-gradient(135deg,var(--char),var(--plot));color:#fff;font:800 19px "Baloo 2",sans-serif;cursor:pointer}' +
      '#paywall .tag{display:inline-block;background:#ffd34d;color:#4a3000;border-radius:999px;padding:2px 10px;font-size:13px;font-weight:800;margin-left:6px}';
    document.head.appendChild(st);
    pw = document.createElement('div'); pw.id = 'paywall'; pw.hidden = true; pw.setAttribute('role', 'dialog'); pw.setAttribute('aria-modal', 'true');
    pw.innerHTML = '<div class="in"><img src="icons/icon-192.png" alt="Neurokey" width="88" height="88" style="border-radius:22px;box-shadow:0 6px 24px rgba(0,0,0,.4)">' +
      '<h1 class="hd" style="font-size:30px;margin:8px 0">Start your free week</h1>' +
      '<p class="small">For grown-ups. Try Neurokey free for 7 days. You will not be charged until the trial ends, and you can cancel any time before then.</p>' +
      '<div class="pc"><b>Family yearly</b><span class="tag">Best value</span><div class="pr">£39.99 / year</div><div class="small">7 days free, then £39.99 a year. Saves about 33%.</div><button class="go3" data-pw="fy">Start 7-day free trial</button></div>' +
      '<div class="pc"><b>Family monthly</b><div class="pr">£4.99 / month</div><div class="small">7 days free, then £4.99 a month.</div><button class="go3" data-pw="fm">Start 7-day free trial</button></div>' +
      '<p class="small">All pictures, modes and AI Lab. Up to 4 child profiles. Payment is taken on a secure page run by our payment provider; Neurokey never sees your card. Cancel any time from Plans.</p>' +
      '<p class="small" id="pwMsg" aria-live="polite"></p>' +
      '<p><button class="pill" id="pwCheck">I have already subscribed. Check again</button> <button class="pill" id="pwOut">Sign out</button></p>' +
      '<p class="small"><a href="privacy.html" target="_blank" rel="noopener">Privacy notice</a></p></div>';
    document.body.appendChild(pw);
    pw.addEventListener('click', function (e) {
      var b = e.target.closest('[data-pw]'); if (b) { B.checkout(b.getAttribute('data-pw')); return; }
      if (e.target.id === 'pwCheck') { document.getElementById('pwMsg').textContent = 'Checking…'; B.refresh().then(function () { if (!pw.hidden) document.getElementById('pwMsg').textContent = 'No active trial or plan found yet. It can take a minute after checkout.'; }); }
      if (e.target.id === 'pwOut') { var l = document.getElementById('loginBtn'); if (l) l.click(); }
    });
    return pw;
  }
  function paywall(on) {
    if (!B.on) return;
    buildPaywall(); pw.hidden = !on;
    document.documentElement.style.overflow = on ? 'hidden' : '';
    clearInterval(pollT);
    if (on) { polls = 0; pollT = setInterval(function () { if (++polls > 24 || pw.hidden) return clearInterval(pollT); B.refresh(); }, 5000); }
  }

  /* ---- Status banner under the header ---- */
  function banner() {
    var el = document.getElementById('planBanner');
    if (!B.user) { if (el) el.hidden = true; return; }
    if (!el) {
      el = document.createElement('div'); el.id = 'planBanner';
      el.style.cssText = 'margin:0 auto;max-width:900px;padding:6px 14px;text-align:center;font-size:14px;font-weight:700;background:#ffe9a0;color:#4a3000;border-radius:0 0 14px 14px';
      var h = document.querySelector('header'); h.parentNode.insertBefore(el, h.nextSibling);
    }
    var t;
    if (!B.on) t = '🎁 Free early access. Paid plans are not open yet.';
    else if (B.sub && B.sub.status === 'on_trial') {
      var d = Math.max(0, Math.ceil((new Date(B.sub.renews_at) - Date.now()) / 864e5));
      t = '🎁 Free trial: ' + d + (d === 1 ? ' day' : ' days') + ' left';
    } else if (B.sub && B.sub.status === 'active') t = '⭐ Family plan active';
    else if (B.sub && B.sub.status === 'cancelled') t = '⭐ Plan cancelled. Access continues until it ends.';
    else { el.hidden = true; return; }
    el.textContent = t; el.hidden = false;
  }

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
    var r; try { r = await B.client.from('subscriptions').select('*').eq('user_id', B.user.id).maybeSingle(); } catch (e) { r = { error: e }; }
    var ck = 'nk_sub_' + B.user.id, p;
    if (r && r.error) { /* offline or server error: trust the last good answer for up to 3 days */
      try { var c = JSON.parse(localStorage.getItem(ck) || 'null'); if (c && Date.now() - c.ts < 3 * 864e5) { p = c.plan; B.sub = c.sub; } } catch (e) {}
      if (!p) p = 'free';
    } else {
      B.sub = r && r.data || null; p = B.sub && B.sub.plan || 'free';
    }
    if (B.sub && B.sub.ends_at && B.sub.status !== 'active' && B.sub.status !== 'on_trial' &&
        new Date(B.sub.ends_at) < new Date()) p = 'free';
    if (!(r && r.error)) { try { localStorage.setItem(ck, JSON.stringify({ plan: p, sub: B.sub, ts: Date.now() })); } catch (e) {} }
    plan = p; try { store.set('nk_plan', p); } catch (e) {}
    banner(); paywall(B.on && p === 'free'); var pm = document.getElementById('pwMsg'); if (pm && p !== 'free') pm.textContent = '';
    if (typeof showPlans === 'function' && !document.getElementById('plans').hidden) showPlans();
  };

  /* auth.js calls this after sign-in and on page load with a session */
  window.NK_onAuth = function (client, user) {
    B.client = client; B.user = user;
    if (user && !B.on) { banner(); return; }
    if (user) { paywall(true); var m = document.getElementById('pwMsg'); if (m) m.textContent = 'Checking your plan…'; B.refresh(); } else { plan = 'free'; paywall(false); banner(); }
  };
})();
