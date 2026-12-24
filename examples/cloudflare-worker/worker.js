/**
 * Cloudflare Worker receiver for DeltaChime signed webhooks.
 *
 * Configure secrets with:
 *   wrangler secret put DELTACHIME_WEBHOOK_SECRET
 *   wrangler secret put ESCALATION_WEBHOOK_URL   # optional (Slack/Discord/PagerDuty)
 */

async function verifySignature(rawBody, signatureHeader, secret) {
  if (!secret) return true;
  if (!signatureHeader || !signatureHeader.startsWith("sha256=")) return false;

  const providedHex = signatureHeader.slice("sha256=".length);
  if (!/^[0-9a-f]{64}$/i.test(providedHex)) return false;

  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["verify"]
  );

  const sigBytes = new Uint8Array(
    providedHex.match(/.{1,2}/g).map((byte) => parseInt(byte, 16))
  );
  return crypto.subtle.verify("HMAC", key, sigBytes, encoder.encode(rawBody));
}

export default {
  async fetch(request, env, ctx) {
    if (request.method !== "POST") {
      return new Response("Method Not Allowed", { status: 405 });
    }

    const rawBody = await request.text();
    const signature = request.headers.get("X-DeltaChime-Signature");

    const valid = await verifySignature(rawBody, signature, env.DELTACHIME_WEBHOOK_SECRET);
    if (!valid) {
      return Response.json({ error: "Invalid signature" }, { status: 401 });
    }

    const alert = JSON.parse(rawBody);

    // Example: escalate only high-priority alerts asynchronously without blocking the 200 OK
    if (alert.importance === "high" && env.ESCALATION_WEBHOOK_URL) {
      ctx.waitUntil(
        fetch(env.ESCALATION_WEBHOOK_URL, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            content: `**[HIGH] ${alert.monitor}** (${alert.region}): ${alert.summary}\n${alert.url}`,
          }),
        })
      );
    }

    return Response.json({ received: true, event: alert.event });
  },
};
