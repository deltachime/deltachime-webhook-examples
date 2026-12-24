<div align="center">
  <a href="https://getdeltachime.com/en">
    <img src="assets/logo.png" alt="DeltaChime Logo" width="72" height="72" />
  </a>

  <h1>DeltaChime Webhook Examples</h1>

  <p>
    <strong>Production-ready HMAC-SHA256 webhook receivers, test scripts, and automation recipes for <a href="https://getdeltachime.com/en">DeltaChime</a></strong> — zero-extension cloud webpage change monitoring with two-stage AI anti-noise filtering and 2x Retina visual diff proof.
  </p>

  <p>
    <a href="https://getdeltachime.com/en">Website</a> ·
    <a href="https://getdeltachime.com/en/apps">13+ Push Channels</a> ·
    <a href="https://getdeltachime.com/en/help">Documentation</a> ·
    <a href="https://alternativeto.net/software/deltachime/">AlternativeTo</a>
  </p>
</div>

---

<p align="center">
  <img src="assets/hero.png" alt="DeltaChime Cloud Webpage Monitoring" width="100%" />
</p>

## Why DeltaChime?

- **Zero browser extensions, zero local tabs** — Monitor public, JavaScript-heavy SPAs, and login-gated pages 24/7 in isolated cloud browsers across 12 global zones (down to 5-second warm-pool checks).
- **Two-stage deterministic + AI anti-noise engine** — Exact math/unit parsing for prices, percentages, and countdown timers paired with contextual LLM diffing to silence cookie banners, timestamps, and rotating ads.
- **2x Retina visual diff proof** — Interactive before/after comparison slider + clean text diff on every alert.
- **13+ native alert channels & signed webhooks** — Slack, Discord, Microsoft Teams, Google Chat, Email (SPF/DKIM), Telegram, iPhone Lock-Screen (Bark), Android & iOS (ntfy), OS Desktop Push, and **HMAC-SHA256 signed JSON webhooks** for custom backends, Zapier, Make, and n8n.
- **Free tier forever** — 3 monitors free forever, no credit card required ([Start free at getdeltachime.com](https://getdeltachime.com/en)).

<p align="center">
  <img src="assets/diff.png" alt="Interactive 2x Retina Before and After Diff Proof" width="49%" />
  <img src="assets/channels.png" alt="13+ Notification Channel Live Workbench" width="49%" />
</p>

---

## Included Receivers & Tools

| Example | Runtime | Dependencies | What it demonstrates |
| :--- | :--- | :--- | :--- |
| [`examples/node-http/server.mjs`](examples/node-http/server.mjs) | Node.js 18+ | **Zero** (`node:http`, `node:crypto`) | Constant-time `HMAC-SHA256` signature check + structured event handling |
| [`examples/python-fastapi/app.py`](examples/python-fastapi/app.py) | Python 3.10+ | FastAPI + Uvicorn | `hmac.compare_digest` verification + typed Pydantic alert model |
| [`examples/cloudflare-worker/worker.js`](examples/cloudflare-worker/worker.js) | Cloudflare Workers | **Zero** (Web Crypto API) | Serverless edge receiver with `crypto.subtle` HMAC verification + Discord/Slack forwarding |
| [`scripts/send-test-webhook.mjs`](scripts/send-test-webhook.mjs) | Node.js 18+ | **Zero** | Local CLI tool that signs and sends a realistic `monitor.changed` event to your localhost server |
| [`examples/n8n-and-make/sample-payload.json`](examples/n8n-and-make/sample-payload.json) | Any | None | Sample JSON payload for Zapier, Make, n8n, and unit tests |

---

## Webhook Delivery Specification

When a monitor detects a verified change, DeltaChime sends an HTTP `POST` request to your webhook endpoint:

### Request Headers

| Header | Example | Description |
| :--- | :--- | :--- |
| `Content-Type` | `application/json` | UTF-8 JSON body |
| `User-Agent` | `DeltaChime-Webhook/0.4` | Delivery agent identifier |
| `X-DeltaChime-Event` | `monitor.changed` | Event type |
| `X-DeltaChime-Signature` | `sha256=9f86d081884c...` | Present when a Webhook Secret is set. Computed as `sha256=` + lowercase hex `HMAC-SHA256(rawBody, secret)`. Automatically stripped on cross-origin redirects. |

### JSON Event Payload

```json
{
  "event": "monitor.changed",
  "timestamp": "2026-12-24T14:58:43.712Z",
  "monitor": "Competitor Enterprise Pricing",
  "url": "https://example.com/pricing",
  "region": "us-east",
  "importance": "high",
  "summary": "Pro tier dropped from $49/mo to $39/mo (-20%).",
  "extractedValue": "$39/mo",
  "diffSnippet": "- Pro Plan: $49/month\n+ Pro Plan: $39/month",
  "text": "[DeltaChime · HIGH] Competitor Enterprise Pricing: Pro tier dropped from $49/mo to $39/mo (-20%)."
}
```

### Native Auto-Detected Webhook Formats

You do **not** need middleware to connect DeltaChime to popular chat apps. Paste any of these URLs directly into your DeltaChime channel settings and DeltaChime automatically renders native rich cards:

- **Slack** (`hooks.slack.com/...`) → Native Block Kit card + action button
- **Discord** (`discord.com/api/webhooks/...`) → Rich Embed + syntax-highlighted `diff` block
- **Microsoft Teams** (`webhook.office.com/...` / `logic.azure.com/...`) → MessageCard with priority accent
- **Google Chat** (`chat.googleapis.com/...`) → Cards V2 interactive card
- **ntfy** (`ntfy.sh/<topic>`) → Instant iOS/Android push with priority headers
- **Bark** (`api.day.app/<key>`) → iOS Time-Sensitive lock-screen alert
- **Custom HTTPS Endpoint** → Standard signed JSON payload documented above (works seamlessly with Zapier, Make, n8n, or your own API)

---

## Quick Start (Test Locally in 30 Seconds)

### 1. Start the zero-dependency Node.js receiver

```bash
export DELTACHIME_WEBHOOK_SECRET="whsec_local_test_secret"
node examples/node-http/server.mjs
```

### 2. Send a signed test alert in another terminal

```bash
export DELTACHIME_WEBHOOK_SECRET="whsec_local_test_secret"
node scripts/send-test-webhook.mjs http://127.0.0.1:8787/webhooks/deltachime
```

Try sending a tampered signature to verify rejection (`HTTP 401`):

```bash
DELTACHIME_WEBHOOK_SECRET="wrong_secret" node scripts/send-test-webhook.mjs http://127.0.0.1:8787/webhooks/deltachime
```

---

## Security Best Practices

1. **Always verify against the raw request body bytes** — never re-serialize parsed JSON before computing HMAC-SHA256.
2. **Use constant-time comparison** (`crypto.timingSafeEqual` in Node.js, `hmac.compare_digest` in Python, `crypto.subtle.verify` on Edge).
3. **Respond quickly (`HTTP 200` within 10s)** — offload slow downstream jobs (database writes, Slack fan-out, ticket creation) to a background queue.
4. **Enforce HTTPS in production** — DeltaChime validates public DNS targets before delivery to prevent SSRF and strips `X-DeltaChime-Signature` across cross-origin redirects.

---

## License

MIT — see [LICENSE](LICENSE). Built by the [DeltaChime](https://getdeltachime.com/en) team.
