# StudyFlow AI key server

A small Cloudflare Worker that holds your AI API key, so the key never appears in
the website. The AI Assistant page sends the signed-in student's Firebase token;
the Worker checks it, enforces the daily limit, and streams the answer back.

- **Groq** (default): free tier, fast, Llama 3.3 70B
- **Claude** (optional): Anthropic's model, paid per use, switch with one setting
- Only signed-in StudyFlow users can use it (Firebase ID token check)
- Daily limit: 20 messages for free accounts, 300 for Premium (change in `wrangler.toml`)
- Cloudflare's free plan covers it — no credit card needed

## 1. Revoke the old key first

The old Groq key was written inside `assistant.html` and is in the GitHub history, so
anyone can use it. Go to **console.groq.com → API Keys**, delete it, and create a new one.

## 2. Set up (about 10 minutes)

You need Node.js installed. In a terminal:

```bash
cd ai-worker
npm install
npx wrangler login                      # opens the browser; make a free Cloudflare account if you don't have one
npx wrangler kv namespace create USAGE  # prints an id
```

Open `wrangler.toml` and paste that id where it says `PASTE_YOUR_KV_NAMESPACE_ID_HERE`.

Add your new Groq key as a secret (it's typed into the terminal, not saved in any file):

```bash
npx wrangler secret put GROQ_API_KEY
npx wrangler deploy
```

`deploy` prints your Worker's address, for example
`https://studyflow-ai.your-name.workers.dev`.

## 3. Connect the website

In `ai-config.js` (in the site's root folder), paste the address. The AI Assistant and
"Make cards with AI" in Flashcards both use it:

```js
window.STUDYFLOW_AI_ENDPOINT = "https://studyflow-ai.your-name.workers.dev";
```

Deploy the site (`firebase deploy --only hosting`) and open the AI Assistant. The header
should say **Ready to help** and show how many messages are left today.

If you test locally with VS Code Live Server, the address must be `http://127.0.0.1:5500`
or `http://localhost:5500` (already allowed). Add other addresses to `ALLOWED_ORIGINS`
in `wrangler.toml`.

## Switching to Claude

1. Get an API key at **console.anthropic.com** (paid per use).
2. `npx wrangler secret put ANTHROPIC_API_KEY`
3. In `wrangler.toml` set `AI_PROVIDER = "claude"`, then `npx wrangler deploy`.

It uses `claude-opus-5-5` by default (change `CLAUDE_MODEL` to use another model) with the
safety fallback turned on. Switch back any time with `AI_PROVIDER = "groq"`.

## Test

```bash
npm test
```

Runs the Worker against fake Groq, Claude and Google services — no real keys or costs.

## Notes

- Limits reset at midnight UTC. A message that fails before any answer arrives doesn't count.
- Premium is read from the student's own `users/{uid}` document (`isPremium` and
  `subscriptionEnd`), using their own sign-in — the Worker needs no Firebase admin key.
- Chats are saved in the student's browser only (Recent chats), not on the server.
- The Assistant also sends `style` (`explain` or `guide`), `level` (`middle`, `high`, `uni`) and, only when the
  student turns on **Use my StudyFlow**, a short `context` summary of their exams, plan and decks (max 2,500 characters).
  Attached PDFs and text files are read in the browser and sent as part of the message; nothing is uploaded or stored.
  After updating the Worker code, run `npx wrangler deploy` again so these settings take effect.

## Premium payments (Stripe webhook)

Premium is switched on **only** by this Worker, after Stripe confirms a payment. The
website never writes `isPremium` itself, so nobody can give themselves Premium from the
browser console.

How it works:

1. The Premium page sends people to your Stripe Payment Link with `client_reference_id`
   set to their StudyFlow user id.
2. After they pay, Stripe calls `POST /stripe/webhook` on this Worker. The Worker checks
   Stripe's signature, then writes `isPremium`, `subscriptionTier`, `subscriptionEnd`,
   `autoRenew` and `stripeCustomerId` to `users/{uid}` using a Google service account.
3. Renewals (`invoice.paid`) move `subscriptionEnd` forward. A cancellation
   (`customer.subscription.deleted`) stops renewal, and ends Premium straight away if it
   was cut short, for example after a refund.
4. `success.html` just waits for that update to appear and shows a welcome.

### Set it up (about 15 minutes)

**a. A service account so the Worker can write to Firestore**

1. Google Cloud Console → IAM & Admin → Service Accounts, in project `vibe-jolt`.
2. Create one (e.g. `stripe-webhook`) with the role **Cloud Datastore User**.
3. Keys → Add key → JSON. A file downloads. Then:

```bash
npx wrangler secret put FIREBASE_SERVICE_ACCOUNT < path/to/the-downloaded-key.json
```

Delete the downloaded file afterwards. Never commit it.

**b. The webhook in Stripe**

1. Stripe Dashboard → Developers → Webhooks → Add endpoint:
   `https://studyflow-ai.your-name.workers.dev/stripe/webhook`
2. Events: `checkout.session.completed`, `checkout.session.async_payment_succeeded`,
   `invoice.paid`, `customer.subscription.deleted`.
3. Copy the signing secret (`whsec_…`):

```bash
npx wrangler secret put STRIPE_WEBHOOK_SECRET
npx wrangler deploy
```

**c. The Payment Links**

For both links (monthly and yearly), set **After payment → Don't show confirmation page →
Redirect to** `https://vibe-jolt.web.app/success.html`. Optional: put the two link ids
(`plink_…`) in `wrangler.toml` as `STRIPE_MONTHLY_LINK` and `STRIPE_YEARLY_LINK` so the
plan is read from the link instead of guessed from the amount.

Do this in **test mode** first. Pay with card `4242 4242 4242 4242` and check that the
Premium page shows your plan. Then switch the links in `premium.html` to your live ones
and repeat steps b–c in live mode, which has its own webhook secret.

**d. Lock Premium in your Firestore rules**

Add this to the `users/{uid}` rule in the Firebase console, so a signed-in user can
still edit their own profile but can't touch the fields the webhook owns:

```
match /users/{uid} {
  function premiumFields() {
    return ['isPremium', 'subscriptionEnd', 'subscriptionTier', 'premiumActivatedAt',
            'premiumSource', 'autoRenew', 'stripeCustomerId', 'stripeSubscriptionId'];
  }
  allow create: if request.auth.uid == uid
    && !request.resource.data.keys().hasAny(premiumFields());
  allow update: if request.auth.uid == uid
    && !request.resource.data.diff(resource.data).affectedKeys().hasAny(premiumFields());
  // keep your existing read / delete rules
}
```

The service account isn't affected by these rules, so the webhook can still write.

### Test

```bash
npm test     # runs the AI tests and the Stripe webhook tests, all with fakes
```
