// StudyFlow — Stripe webhook: the only place Premium is switched on.
//
// Stripe calls POST /stripe/webhook after a payment. We check Stripe's signature,
// then write Premium to users/{uid} with a Google service account. The browser
// never writes isPremium itself, so nobody can give themselves Premium.
//
// Events handled
//   checkout.session.completed / checkout.session.async_payment_succeeded
//       first payment: links the Stripe customer to the user (client_reference_id = uid) and starts Premium
//   invoice.paid
//       renewals: moves subscriptionEnd to the end of the newly paid period
//   customer.subscription.deleted
//       cancellation took effect: stops renewal and, if it ended early, ends Premium then
//
// Secrets (npx wrangler secret put …):
//   STRIPE_WEBHOOK_SECRET      whsec_… from the webhook endpoint in Stripe
//   FIREBASE_SERVICE_ACCOUNT   the whole JSON key file of a service account with "Cloud Datastore User"
// Optional vars: STRIPE_MONTHLY_LINK / STRIPE_YEARLY_LINK (plink_… ids) to tell the plans apart exactly.

import { SignJWT, importPKCS8 } from "jose";

const DAY = 864e5, GRACE = DAY;  // one day of slack so a renewal that's a few hours late doesn't drop Premium
const PERIOD = { monthly: 31 * DAY, yearly: 366 * DAY };

/* ── Stripe signature ── */
const enc = new TextEncoder();
const hex = buf => [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, "0")).join("");
function safeEqual(a, b) { if (a.length !== b.length) return false; let x = 0; for (let i = 0; i < a.length; i++) x |= a.charCodeAt(i) ^ b.charCodeAt(i); return x === 0; }

export async function verifyStripeSignature(payload, header, secret, toleranceSec = 300, nowSec = Math.floor(Date.now() / 1000)) {
  if (!header || !secret) return false;
  const parts = header.split(",").map(p => p.trim().split("="));
  const t = +(parts.find(([k]) => k === "t")?.[1]);
  const sigs = parts.filter(([k]) => k === "v1").map(([, v]) => v);
  if (!t || !sigs.length || Math.abs(nowSec - t) > toleranceSec) return false;
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const expected = hex(await crypto.subtle.sign("HMAC", key, enc.encode(`${t}.${payload}`)));
  return sigs.some(s => safeEqual(s, expected));
}

/* ── Firestore with a service account ── */
let cached = null;
export function resetTokenCache() { cached = null; }
async function googleToken(env) {
  if (cached && cached.exp > Date.now() + 60e3) return cached.token;
  const sa = typeof env.FIREBASE_SERVICE_ACCOUNT === "string" ? JSON.parse(env.FIREBASE_SERVICE_ACCOUNT) : env.FIREBASE_SERVICE_ACCOUNT;
  const key = await importPKCS8(sa.private_key, "RS256");
  const assertion = await new SignJWT({ scope: "https://www.googleapis.com/auth/datastore" })
    .setProtectedHeader({ alg: "RS256", kid: sa.private_key_id }).setIssuer(sa.client_email).setSubject(sa.client_email)
    .setAudience("https://oauth2.googleapis.com/token").setIssuedAt().setExpirationTime("1h").sign(key);
  const r = await fetch("https://oauth2.googleapis.com/token", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion }) });
  if (!r.ok) throw new Error(`Google token ${r.status}: ${(await r.text()).slice(0, 200)}`);
  const j = await r.json(); cached = { token: j.access_token, exp: Date.now() + (j.expires_in || 3600) * 1000 };
  return cached.token;
}
const base = env => `https://firestore.googleapis.com/v1/projects/${env.FIREBASE_PROJECT_ID}/databases/(default)/documents`;
const toValue = v => v instanceof Date ? { timestampValue: v.toISOString() } : typeof v === "boolean" ? { booleanValue: v }
  : typeof v === "number" ? { integerValue: String(Math.round(v)) } : v === null ? { nullValue: null } : { stringValue: String(v) };

async function getUser(env, uid) {
  const r = await fetch(`${base(env)}/users/${encodeURIComponent(uid)}`, { headers: { Authorization: `Bearer ${await googleToken(env)}` } });
  if (r.status === 404) return null;
  if (!r.ok) throw new Error(`Firestore get ${r.status}`);
  return (await r.json()).fields || {};
}
async function patchUser(env, uid, data) {
  const q = new URLSearchParams(); Object.keys(data).forEach(k => q.append("updateMask.fieldPaths", k));
  q.append("currentDocument.exists", "true");  // never create a profile for an unknown id
  const r = await fetch(`${base(env)}/users/${encodeURIComponent(uid)}?${q}`, {
    method: "PATCH", headers: { Authorization: `Bearer ${await googleToken(env)}`, "Content-Type": "application/json" },
    body: JSON.stringify({ fields: Object.fromEntries(Object.entries(data).map(([k, v]) => [k, toValue(v)])) }) });
  if (r.status === 404) return false;   // no such user
  if (!r.ok) throw new Error(`Firestore patch ${r.status}: ${(await r.text()).slice(0, 200)}`);
  return true;
}
async function uidForCustomer(env, customer) {
  if (!customer) return null;
  const r = await fetch(`${base(env)}:runQuery`, { method: "POST", headers: { Authorization: `Bearer ${await googleToken(env)}`, "Content-Type": "application/json" },
    body: JSON.stringify({ structuredQuery: { from: [{ collectionId: "users" }], limit: 1,
      where: { fieldFilter: { field: { fieldPath: "stripeCustomerId" }, op: "EQUAL", value: { stringValue: customer } } } } }) });
  if (!r.ok) throw new Error(`Firestore query ${r.status}`);
  const name = (await r.json()).find(x => x.document)?.document.name;
  return name ? decodeURIComponent(name.split("/").pop()) : null;
}

/* ── which plan was bought ── */
export function planOf(session, env) {
  if (session.payment_link && session.payment_link === env.STRIPE_YEARLY_LINK) return "yearly";
  if (session.payment_link && session.payment_link === env.STRIPE_MONTHLY_LINK) return "monthly";
  return (session.amount_total || 0) >= (+env.STRIPE_YEARLY_MIN_AMOUNT || 2500) ? "yearly" : "monthly";
}

/* ── event handlers ── */
async function onCheckout(env, s) {
  if (s.payment_status !== "paid" && s.payment_status !== "no_payment_required") return "waiting for payment";
  const uid = s.client_reference_id; if (!uid) return "no client_reference_id";
  const plan = planOf(s, env), now = Date.now();
  let start = now;
  if (s.mode === "payment") {                       // one-off payments add time on top of any Premium left
    const f = await getUser(env, uid); if (!f) return "unknown user";
    const end = Date.parse(f.subscriptionEnd?.timestampValue || "") || 0;
    if (f.isPremium?.booleanValue && end > now) start = end;
  }
  const data = { isPremium: true, subscriptionTier: plan, subscriptionEnd: new Date(start + PERIOD[plan] + GRACE),
    premiumActivatedAt: new Date(now), premiumSource: "stripe", autoRenew: s.mode === "subscription", updatedAt: new Date(now) };
  if (s.customer) data.stripeCustomerId = s.customer;
  if (s.subscription) data.stripeSubscriptionId = s.subscription;
  return (await patchUser(env, uid, data)) ? `premium ${plan} for ${uid}` : "unknown user";
}
async function onInvoicePaid(env, inv) {
  const uid = await uidForCustomer(env, inv.customer);
  if (!uid) return "customer not linked yet";      // first payment: checkout.session.completed links it
  const lines = inv.lines?.data || [];
  const end = Math.max(0, ...lines.map(l => l.period?.end || 0)) * 1000;
  const start = Math.min(...lines.map(l => l.period?.start || Infinity)) * 1000;
  if (!end) return "no period";
  const interval = lines[0]?.price?.recurring?.interval || lines[0]?.plan?.interval;
  const plan = interval === "year" || (end - start) > 200 * DAY ? "yearly" : "monthly";
  await patchUser(env, uid, { isPremium: true, subscriptionTier: plan, subscriptionEnd: new Date(end + GRACE), autoRenew: true, updatedAt: new Date() });
  return `renewed ${plan} for ${uid}`;
}
async function onSubscriptionDeleted(env, sub) {
  const uid = await uidForCustomer(env, sub.customer); if (!uid) return "customer not linked";
  const data = { autoRenew: false, updatedAt: new Date() };
  const endedAt = (sub.ended_at || sub.canceled_at || 0) * 1000;
  const f = await getUser(env, uid);
  const end = Date.parse(f?.subscriptionEnd?.timestampValue || "") || 0;
  if (endedAt && end > endedAt + GRACE) data.subscriptionEnd = new Date(endedAt);  // ended early (e.g. refunded)
  await patchUser(env, uid, data);
  return `subscription ended for ${uid}`;
}

export async function handleStripe(req, env) {
  const ok = (msg, status = 200) => new Response(JSON.stringify({ received: status < 300, note: msg }), { status, headers: { "Content-Type": "application/json" } });
  if (!env.STRIPE_WEBHOOK_SECRET || !env.FIREBASE_SERVICE_ACCOUNT) return ok("webhook not configured", 503);
  const payload = await req.text();
  if (!(await verifyStripeSignature(payload, req.headers.get("Stripe-Signature"), env.STRIPE_WEBHOOK_SECRET))) return ok("bad signature", 400);
  let event; try { event = JSON.parse(payload); } catch { return ok("bad json", 400); }

  // Stripe retries and can deliver twice: skip events we've already applied
  const seenKey = `stripe:evt:${event.id}`;
  if (env.USAGE && event.id && await env.USAGE.get(seenKey)) return ok("already processed");
  const o = event.data?.object || {};
  let note;
  try {
    switch (event.type) {
      case "checkout.session.completed":
      case "checkout.session.async_payment_succeeded": note = await onCheckout(env, o); break;
      case "invoice.paid": note = await onInvoicePaid(env, o); break;
      case "customer.subscription.deleted": note = await onSubscriptionDeleted(env, o); break;
      default: note = "ignored " + event.type;
    }
  } catch (e) {
    console.error("stripe webhook:", event.type, e?.message || e);
    return ok("temporary error, Stripe will retry", 500);
  }
  if (env.USAGE && event.id) await env.USAGE.put(seenKey, "1", { expirationTtl: 60 * 60 * 24 * 7 });
  console.log("stripe webhook:", event.type, note);
  return ok(note);
}
