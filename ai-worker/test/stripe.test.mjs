// Local test for the Stripe webhook: node --conditions=browser test/stripe.test.mjs
// Fakes Stripe's signature, Google's token endpoint and Firestore, so no real keys are used.
import { generateKeyPair, exportPKCS8 } from "jose";
import assert from "node:assert/strict";

const SECRET = "whsec_test_secret";
const { privateKey } = await generateKeyPair("RS256", { extractable: true });
const SA = JSON.stringify({ client_email: "webhook@vibe-jolt.iam.gserviceaccount.com", private_key_id: "k1", private_key: await exportPKCS8(privateKey) });

// in-memory Firestore users collection
const users = {
  alice: { displayName: "Alice" },
  bob: { isPremium: true, subscriptionEnd: new Date(Date.now() + 10 * 864e5).toISOString() }
};
const calls = [];
const fv = v => v.booleanValue ?? v.stringValue ?? v.timestampValue ?? v.integerValue;
globalThis.fetch = async (input, init = {}) => {
  const url = new URL(typeof input === "string" ? input : input.url), method = init.method || "GET";
  if (url.host === "oauth2.googleapis.com") {
    assert.equal(new URLSearchParams(init.body).get("grant_type"), "urn:ietf:params:oauth:grant-type:jwt-bearer");
    return new Response(JSON.stringify({ access_token: "sa-token", expires_in: 3600 }));
  }
  if (url.host === "firestore.googleapis.com") {
    assert.equal(init.headers.Authorization, "Bearer sa-token");
    calls.push({ method, path: url.pathname });
    if (url.pathname.endsWith(":runQuery")) {
      const want = JSON.parse(init.body).structuredQuery.where.fieldFilter.value.stringValue;
      const uid = Object.keys(users).find(k => users[k].stripeCustomerId === want);
      return new Response(JSON.stringify(uid ? [{ document: { name: `projects/vibe-jolt/databases/(default)/documents/users/${uid}` } }] : [{ readTime: "x" }]));
    }
    const uid = decodeURIComponent(url.pathname.split("/").pop());
    if (!users[uid]) return new Response("{}", { status: 404 });
    if (method === "GET") return new Response(JSON.stringify({ fields: Object.fromEntries(Object.entries(users[uid]).map(([k, v]) =>
      [k, typeof v === "boolean" ? { booleanValue: v } : /^\d{4}-/.test(v) ? { timestampValue: v } : { stringValue: v }])) }));
    if (method === "PATCH") {
      assert.equal(url.searchParams.get("currentDocument.exists"), "true");
      for (const [k, v] of Object.entries(JSON.parse(init.body).fields)) users[uid][k] = fv(v);
      return new Response("{}");
    }
  }
  throw new Error("unexpected fetch " + url);
};

const { default: worker } = await import("../src/index.js");
const { verifyStripeSignature, planOf } = await import("../src/stripe.js");
const kv = new Map();
const env = { FIREBASE_PROJECT_ID: "vibe-jolt", STRIPE_WEBHOOK_SECRET: SECRET, FIREBASE_SERVICE_ACCOUNT: SA, ALLOWED_ORIGINS: "",
  USAGE: { get: async k => kv.get(k) ?? null, put: async (k, v) => kv.set(k, v) } };

async function sign(payload, t = Math.floor(Date.now() / 1000), secret = SECRET) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = [...new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(`${t}.${payload}`)))].map(b => b.toString(16).padStart(2, "0")).join("");
  return `t=${t},v1=${sig}`;
}
let n = 0;
async function send(type, object, { sig, e = env } = {}) {
  const payload = JSON.stringify({ id: "evt_" + (++n), type, data: { object } });
  const req = new Request("https://w.test/stripe/webhook", { method: "POST", body: payload, headers: { "Stripe-Signature": sig ?? await sign(payload) } });
  const res = await worker.fetch(req, e, { waitUntil() {} });
  return { status: res.status, body: await res.json(), payload };
}
const days = iso => (Date.parse(iso) - Date.now()) / 864e5;

// 1. signatures: bad, stale and missing are rejected; nothing is written
assert.equal((await send("checkout.session.completed", { client_reference_id: "alice" }, { sig: "t=1,v1=abc" })).status, 400);
assert.equal((await send("checkout.session.completed", { client_reference_id: "alice" }, { sig: await sign("{}", Math.floor(Date.now() / 1000) - 3600) })).status, 400);
assert.equal(await verifyStripeSignature("x", await sign("x", undefined, "wrong"), SECRET), false);
assert.equal(calls.length, 0);
// 2. not configured -> 503
assert.equal((await send("checkout.session.completed", {}, { e: { ...env, STRIPE_WEBHOOK_SECRET: "" } })).status, 503);

// 3. monthly subscription checkout turns Premium on and links the customer
let r = await send("checkout.session.completed", { mode: "subscription", payment_status: "paid", client_reference_id: "alice", customer: "cus_A", subscription: "sub_A", amount_total: 499 });
assert.equal(r.status, 200);
assert.equal(users.alice.isPremium, true); assert.equal(users.alice.subscriptionTier, "monthly");
assert.equal(users.alice.stripeCustomerId, "cus_A"); assert.equal(users.alice.autoRenew, true);
assert.ok(days(users.alice.subscriptionEnd) > 31 && days(users.alice.subscriptionEnd) < 33);

// 4. the same event delivered twice is applied once
const before = calls.length;
const again = new Request("https://w.test/stripe/webhook", { method: "POST", body: r.payload, headers: { "Stripe-Signature": await sign(r.payload) } });
assert.equal((await (await worker.fetch(again, env, {})).json()).note, "already processed");
assert.equal(calls.length, before);

// 5. renewal: invoice.paid moves the end date to the new period
const end = Math.floor(Date.now() / 1000) + 60 * 864e2;
await send("invoice.paid", { customer: "cus_A", lines: { data: [{ period: { start: end - 30 * 86400, end }, price: { recurring: { interval: "month" } } }] } });
assert.ok(Math.abs(days(users.alice.subscriptionEnd) - 61) < 0.01);

// 6. unpaid (async) checkout does nothing yet; unknown customers are skipped
r = await send("checkout.session.completed", { mode: "payment", payment_status: "unpaid", client_reference_id: "carol" });
assert.equal(r.body.note, "waiting for payment");
r = await send("invoice.paid", { customer: "cus_nobody", lines: { data: [{ period: { start: 1, end } }] } });
assert.equal(r.body.note, "customer not linked yet");

// 7. one-off yearly payment stacks on top of Premium time already left
await send("checkout.session.completed", { mode: "payment", payment_status: "paid", client_reference_id: "bob", customer: "cus_B", amount_total: 3999 });
assert.equal(users.bob.subscriptionTier, "yearly"); assert.equal(users.bob.autoRenew, false);
assert.ok(days(users.bob.subscriptionEnd) > 376 && days(users.bob.subscriptionEnd) < 378);

// 8. unknown user id is not created
r = await send("checkout.session.completed", { mode: "subscription", payment_status: "paid", client_reference_id: "ghost", amount_total: 499 });
assert.equal(r.body.note, "unknown user"); assert.equal(users.ghost, undefined);

// 9. cancellation that ends early cuts Premium at that moment; one at period end just stops renewal
const now = Math.floor(Date.now() / 1000);
await send("customer.subscription.deleted", { customer: "cus_A", ended_at: now });
assert.equal(users.alice.autoRenew, false); assert.ok(Math.abs(days(users.alice.subscriptionEnd)) < 0.01);

// 10. plan detection by payment link id beats the amount
assert.equal(planOf({ payment_link: "plink_Y", amount_total: 100 }, { STRIPE_YEARLY_LINK: "plink_Y" }), "yearly");
assert.equal(planOf({ amount_total: 499 }, {}), "monthly");

// 11. other events are acknowledged and ignored
assert.equal((await send("charge.refunded", {})).body.note, "ignored charge.refunded");
console.log("all stripe webhook tests passed");
