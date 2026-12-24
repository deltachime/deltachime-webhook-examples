import hashlib
import hmac
import json
import os
from typing import Optional

from fastapi import FastAPI, Header, HTTPException, Request
from pydantic import BaseModel

WEBHOOK_SECRET = os.getenv("DELTACHIME_WEBHOOK_SECRET", "").strip()

app = FastAPI(title="DeltaChime Webhook Receiver")


class DeltaChimeAlert(BaseModel):
    event: str
    timestamp: str
    monitor: str
    url: str
    region: str
    importance: str
    summary: str
    extractedValue: Optional[str] = None
    diffSnippet: str = ""
    text: str = ""


def verify_signature(raw_body: bytes, signature_header: Optional[str], secret: str) -> bool:
    if not secret:
        return True
    if not signature_header or not signature_header.startswith("sha256="):
        return False
    digest = hmac.new(secret.encode("utf-8"), raw_body, hashlib.sha256).hexdigest()
    expected = f"sha256={digest}"
    return hmac.compare_digest(signature_header, expected)


@app.post("/webhooks/deltachime")
async def handle_deltachime_webhook(
    request: Request,
    x_deltachime_signature: Optional[str] = Header(default=None),
    x_deltachime_event: Optional[str] = Header(default=None),
):
    raw_body = await request.body()
    if not verify_signature(raw_body, x_deltachime_signature, WEBHOOK_SECRET):
        raise HTTPException(status_code=401, detail="Invalid X-DeltaChime-Signature")

    try:
        alert = DeltaChimeAlert(**json.loads(raw_body.decode("utf-8")))
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"Invalid payload: {exc}") from exc

    print(
        f"[DeltaChime] event={x_deltachime_event or alert.event} "
        f"monitor={alert.monitor!r} importance={alert.importance} value={alert.extractedValue}"
    )
    print(f"  summary: {alert.summary}")

    # Example: act only on high-priority changes
    if alert.importance == "high":
        # Trigger downstream automation (Slack escalation, database sync, trading bot, etc.)
        pass

    return {"received": True, "monitor": alert.monitor}
