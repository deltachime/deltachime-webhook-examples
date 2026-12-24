import crypto from "node:crypto";
import http from "node:http";

const PORT = Number(process.env.PORT || 8787);
const WEBHOOK_SECRET = process.env.DELTACHIME_WEBHOOK_SECRET || "";
const MAX_BODY_BYTES = 256 * 1024; // 256 KB safety limit

/**
 * Constant-time HMAC-SHA256 verification matching DeltaChime's X-DeltaChime-Signature header.
 * Format: "sha256=<64-char-hex-digest>"
 */
export function verifyDeltaChimeSignature(rawBody, signatureHeader, secret) {
  if (!secret) return true; // Secret verification optional only if unset
  if (typeof signatureHeader !== "string" || !signatureHeader.startsWith("sha256=")) {
    return false;
  }
  const expected = `sha256=${crypto.createHmac("sha256", secret).update(rawBody).digest("hex")}`;
  const actualBuf = Buffer.from(signatureHeader, "utf8");
  const expectedBuf = Buffer.from(expected, "utf8");
  if (actualBuf.length !== expectedBuf.length) {
    return false;
  }
  return crypto.timingSafeEqual(actualBuf, expectedBuf);
}

function readRawBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on("data", (chunk) => {
      total += chunk.length;
      if (total > MAX_BODY_BYTES) {
        reject(new Error("Payload too large"));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => resolve(Buffer.concat(chunks)));
    req.on("error", reject);
  });
}

const server = http.createServer(async (req, res) => {
  if (req.method === "GET" && req.url === "/health") {
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ ok: true }));
    return;
  }

  if (req.method !== "POST" || req.url !== "/webhooks/deltachime") {
    res.writeHead(404, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ error: "Not found" }));
    return;
  }

  try {
    const rawBody = await readRawBody(req);
    const sig = req.headers["x-deltachime-signature"];
    const eventType = req.headers["x-deltachime-event"] || "unknown";

    if (!verifyDeltaChimeSignature(rawBody, sig, WEBHOOK_SECRET)) {
      res.writeHead(401, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ error: "Invalid X-DeltaChime-Signature" }));
      return;
    }

    const payload = JSON.parse(rawBody.toString("utf8"));
    console.log(
      `[DeltaChime] Verified event=${eventType} monitor="${payload.monitor}" importance=${payload.importance} value=${payload.extractedValue ?? "n/a"}`
    );
    console.log(`  Summary: ${payload.summary}`);
    console.log(`  URL:     ${payload.url}`);

    // TODO: Plug in your own workflow (update database, trigger CI, open Jira/Linear issue, etc.)
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ received: true, event: payload.event }));
  } catch (err) {
    res.writeHead(400, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ error: err instanceof Error ? err.message : "Bad request" }));
  }
});

server.listen(PORT, "127.0.0.1", () => {
  console.log(`DeltaChime webhook receiver listening on http://127.0.0.1:${PORT}/webhooks/deltachime`);
  console.log(`Signature verification: ${WEBHOOK_SECRET ? "ENABLED" : "DISABLED (set DELTACHIME_WEBHOOK_SECRET)"}`);
});
