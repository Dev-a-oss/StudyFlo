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

In `assistant.html`, find this line near the top and paste the address:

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
