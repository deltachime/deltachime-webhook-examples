import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const targetUrl = process.argv[2] || "http://127.0.0.1:8787/webhooks/deltachime";
const secret = process.env.DELTACHIME_WEBHOOK_SECRET || "";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const samplePath = path.join(__dirname, "..", "examples", "n8n-and-make", "sample-payload.json");
const payload = JSON.parse(fs.readFileSync(samplePath, "utf8"));
payload.timestamp = new Date().toISOString();

const body = JSON.stringify(payload);
const headers = {
  "Content-Type": "application/json",
  "User-Agent": "DeltaChime-Webhook/0.4",
  "X-DeltaChime-Event": "monitor.changed",
};

if (secret) {
  const digest = crypto.createHmac("sha256", secret).update(body).digest("hex");
  headers["X-DeltaChime-Signature"] = `sha256=${digest}`;
}

const res = await fetch(targetUrl, {
  method: "POST",
  headers,
  body,
});

const text = await res.text();
console.log(`POST ${targetUrl} -> HTTP ${res.status}`);
console.log(text);
process.exit(res.ok ? 0 : 1);
