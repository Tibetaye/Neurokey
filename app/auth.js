/* Neurokey grown-up sign-in gate (Supabase Auth, email + password).
   Fails closed: the app stays covered until a valid session exists.
   Note: this is a client-side gate. It keeps casual visitors out, but the app files themselves are public. */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var gate = $('gate'), msg = $('gMsg'), form = $('gForm'), btn = $('gSubmit');
  var cfg = window.NEUROKEY_CONFIG || {};
  var configured = typeof cfg.SUPABASE_URL === 'string' && typeof cfg.SUPABASE_ANON_KEY === 'string' &&
    /^https:\/\//.test(cfg.SUPABASE_URL) && !/YOUR_/.test(cfg.SUPABASE_URL + cfg.SUPABASE_ANON_KEY) &&
    window.supabase && typeof window.supabase.createClient === 'function';
  var mode = 'in'; /* in | up | rec */
  var client = null, busy = false;
  var redirect = location.origin + location.pathname;

  function say(t, bad) { msg.textContent = t || ''; msg.style.color = bad ? '#d33' : 'inherit'; }
  function setBusy(b) { busy = b; btn.disabled = b; }
  function lock() {
    gate.hidden = false;
    document.documentElement.style.overflow = 'hidden';
    $('gPass').value = '';
    if ($('loginBtn')) $('loginBtn').hidden = true;
  }
  function unlock() {
    gate.hidden = true;
    document.documentElement.style.overflow = '';
    $('gPass').value = '';
    var b = $('loginBtn');
    if (b) { b.hidden = false; b.textContent = '🚪 Sign out'; b.onclick = signOut; }
    try { client.auth.getSession().then(function (r) { var u = r.data && r.data.session && r.data.session.user; if (window.NK_onAuth) window.NK_onAuth(client, u || null); }); } catch (e) {}
  }
  function setMode(m) {
    mode = m;
    var up = m === 'up', rec = m === 'rec';
    $('gTabIn').setAttribute('aria-pressed', m === 'in');
    $('gTabUp').setAttribute('aria-pressed', up);
    $('gEmailRow').hidden = rec;
    $('gConsentRow').hidden = !up;
    $('gForgot').hidden = m !== 'in';
    $('gPassLabel').textContent = rec ? 'New password' : 'Password';
    $('gPass').autocomplete = m === 'in' ? 'current-password' : 'new-password';
    btn.textContent = rec ? 'Save new password' : up ? 'Create grown-up account' : 'Sign in';
    say('');
  }
  function friendly(err) {
    var t = (err && err.message || '').toLowerCase();
    if (t.indexOf('invalid login') >= 0) return 'Email or password is not right.';
    if (t.indexOf('not confirmed') >= 0) return 'Please confirm your email first. Check your inbox.';
    if (t.indexOf('rate') >= 0 || t.indexOf('too many') >= 0) return 'Too many tries. Please wait a few minutes.';
    if (t.indexOf('password') >= 0) return 'Please choose a longer or stronger password (at least 8 characters).';
    return 'Something went wrong. Please try again.';
  }
  async function signOut() {
    try { await client.auth.signOut(); } catch (e) {}
    if (window.NK_onAuth) window.NK_onAuth(client, null);
    lock(); setMode('in'); say('You are signed out.');
  }
  async function submit(ev) {
    ev.preventDefault();
    if (!client || busy) return;
    var email = $('gEmail').value.trim(), pass = $('gPass').value;
    if (mode !== 'rec' && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return say('Please enter a valid email.', true);
    if (pass.length < 8) return say('Password needs at least 8 characters.', true);
    if (mode === 'up' && !$('gConsent').checked) return say('Please tick the box to confirm you are a grown-up.', true);
    setBusy(true); say('One moment…');
    try {
      if (mode === 'in') {
        var r = await client.auth.signInWithPassword({ email: email, password: pass });
        if (r.error) say(friendly(r.error), true); else { say(''); unlock(); }
      } else if (mode === 'up') {
        var s = await client.auth.signUp({ email: email, password: pass, options: { emailRedirectTo: redirect } });
        if (s.error) say(friendly(s.error), true);
        else if (s.data && s.data.session) { say(''); unlock(); }
        else { say('Almost done! Check your email and click the link to confirm, then sign in.'); setMode('in'); say('Almost done! Check your email and click the link to confirm, then sign in.'); }
      } else {
        var u = await client.auth.updateUser({ password: pass });
        if (u.error) say(friendly(u.error), true); else { say(''); unlock(); setMode('in'); }
      }
    } catch (e) { say('Cannot reach the sign-in service. Check your internet and try again.', true); }
    setBusy(false);
  }
  async function forgot() {
    var email = $('gEmail').value.trim();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return say('Type your email above first.', true);
    setBusy(true);
    try { await client.auth.resetPasswordForEmail(email, { redirectTo: redirect }); } catch (e) {}
    setBusy(false);
    say('If that email has an account, a reset link is on its way.');
  }

  lock();
  setMode('in');
  form.addEventListener('submit', submit);
  $('gTabIn').onclick = function () { setMode('in'); };
  $('gTabUp').onclick = function () { setMode('up'); };
  $('gForgot').onclick = forgot;

  if (!configured) {
    btn.disabled = true; $('gEmail').disabled = true; $('gPass').disabled = true;
    $('gTabIn').disabled = true; $('gTabUp').disabled = true;
    say('Setup needed: the app owner must add the Supabase details in config.js. The app stays locked until then.', true);
    return;
  }
  client = window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
  });
  client.auth.onAuthStateChange(function (ev, session) {
    if (ev === 'PASSWORD_RECOVERY') { lock(); setMode('rec'); say('Choose a new password.'); return; }
    if (ev === 'SIGNED_OUT') { lock(); }
    else if (session && mode !== 'rec') { unlock(); }
  });
  client.auth.getSession().then(function (r) {
    if (r && r.data && r.data.session && mode !== 'rec') unlock();
  }).catch(function () {});
})();
