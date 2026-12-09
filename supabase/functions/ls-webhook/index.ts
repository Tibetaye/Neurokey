// Lemon Squeezy webhook -> public.subscriptions. Deploy with "Verify JWT" OFF.
// Secrets needed: LS_SIGNING_SECRET, LS_VARIANT_YEARLY (variant id of the yearly plan).
// SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are provided automatically.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const hex = (b: ArrayBuffer) => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, "0")).join("");

async function validSig(raw: string, sig: string, secret: string) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const mac = hex(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(raw)));
  if (mac.length !== sig.length) return false;
  let d = 0; for (let i = 0; i < mac.length; i++) d |= mac.charCodeAt(i) ^ sig.charCodeAt(i);
  return d === 0;
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("ok");
  const secret = Deno.env.get("LS_SIGNING_SECRET");
  if (!secret) return new Response("not configured", { status: 500 });
  const raw = await req.text();
  if (!(await validSig(raw, req.headers.get("x-signature") ?? "", secret)))
    return new Response("bad signature", { status: 401 });

  const body = JSON.parse(raw);
  const ev: string = body?.meta?.event_name ?? "";
  if (!ev.startsWith("subscription_")) return new Response("ignored");
  const userId: string | undefined = body?.meta?.custom_data?.user_id;
  if (!userId) return new Response("no user", { status: 200 });

  const a = body.data.attributes;
  const ends = a.ends_at ? new Date(a.ends_at) : null;
  const live = ["active", "on_trial"].includes(a.status) ||
    (a.status === "cancelled" && ends && ends > new Date());
  const yearly = String(a.variant_id) === Deno.env.get("LS_VARIANT_YEARLY");

  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const { error } = await db.from("subscriptions").upsert({
    user_id: userId,
    plan: live ? (yearly ? "fy" : "fm") : "free",
    status: a.status,
    ls_subscription_id: String(body.data.id),
    renews_at: a.renews_at,
    ends_at: a.ends_at,
    portal_url: a.urls?.customer_portal ?? null,
    updated_at: new Date().toISOString(),
  });
  return new Response(error ? "db error" : "ok", { status: error ? 500 : 200 });
});
