# Turn on sign-up (Supabase)

Until this is done the live app shows "Setup needed" and stays locked. That is deliberate.

## 1. Create the project
1. Go to https://supabase.com, sign in, **New project**. Pick a region close to your users (for UK families, London).
2. Wait a minute for it to start.

## 2. Set up email sign-in
1. **Authentication → Providers → Email**: keep it enabled. Keep **Confirm email** ON.
2. **Authentication → Sign In / Providers → Email → minimum password length**: set 8 or more. Turn on leaked-password protection if your plan offers it.
3. **Authentication → URL Configuration**:
   - Site URL: `https://tibetaye.github.io/Neurokey/`
   - Redirect URLs: add the same address.
4. Optional but wise: enable CAPTCHA (**Authentication → Attack Protection**) to stop bots.

## 3. Copy two values into `app/config.js`
**Project Settings → API** (or **API Keys**):
- **Project URL**, like `https://abcd1234.supabase.co`
- the **anon / publishable** key

Paste them into `app/config.js`, commit and push. GitHub Pages redeploys in about a minute.

> **Never** put the `service_role` or secret key in this repo. This repository is public, so anyone could read it.

## 4. Test it
1. Open the site, choose **Create account**, tick the box, and sign up with your own email.
2. Click the link in the confirmation email. You should return to the app.
3. Sign out (🚪 button) and sign in again. Try **Forgot password?** too.

## Limits to know about
- This is a client-side gate. It keeps casual visitors out, but the app files are public in the repository. Anyone who reads the code could view the app. A stronger design serves the content only after a server check.
- Email sending: Supabase's built-in email is rate-limited and for testing. For real use set up your own email provider (SMTP) under **Authentication → SMTP**.
- Complete `app/privacy.html` (it is a draft) and have it checked before real families sign up.

---
## Subscriptions (Lemon Squeezy)
1. Supabase > SQL Editor: run `supabase/schema.sql` (creates `subscriptions`, readable only by its owner).
2. Lemon Squeezy: create a store, then two subscription products (Family monthly £4.99, Family yearly £39.99, 7-day trial). Copy each product's checkout link into `app/config.js` (`CHECKOUT_MONTHLY`, `CHECKOUT_YEARLY`). Set each product's confirmation redirect to the site URL.
3. Supabase > Edge Functions: deploy `supabase/functions/ls-webhook/index.ts` with **Verify JWT off**. Secrets: `LS_SIGNING_SECRET` (any long random string you invent) and `LS_VARIANT_YEARLY` (the yearly variant id).
4. Lemon Squeezy > Settings > Webhooks: URL `https://<project-ref>.supabase.co/functions/v1/ls-webhook`, same signing secret, events: all `subscription_*`.
5. Test in Lemon Squeezy test mode with a test card before going live.

### Trial-then-pay (how the lock works)
- When `CHECKOUT_MONTHLY` and `CHECKOUT_YEARLY` in `app/config.js` are real links, a signed-in grown-up with no active trial or plan sees a full-screen "Start your free week" page and cannot use the app.
- In Lemon Squeezy set a **7-day free trial** on both products (card required up front) and the confirmation redirect to the site URL.
- Until those two links are filled in, billing is OFF and the app stays open (beta mode).
- The plan is read from the `subscriptions` table (written only by the webhook). If the phone is offline the last good answer is trusted for 3 days.
- Honest limit: this lock is in public browser code, so a technical person could bypass it. Real enforcement needs server-side checks on any paid AI features.
