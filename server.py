import json
import os
from http import HTTPStatus
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen


HOST = "127.0.0.1"
PORT = 8000
ROOT = Path(__file__).resolve().parent
OPENAI_API_KEY = os.environ.get("OPENAI_API_KEY", "").strip()
OPENAI_MODEL = os.environ.get("OPENAI_MODEL", "gpt-5-mini").strip() or "gpt-5-mini"


class MathQuestHandler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT), **kwargs)

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def do_GET(self):
        if self.path == "/api/oracle-status":
            self._send_json(
                HTTPStatus.OK,
                {
                    "available": bool(OPENAI_API_KEY),
                    "model": OPENAI_MODEL if OPENAI_API_KEY else None,
                    "reason": (
                        "Oracle CPU を利用できます。"
                        if OPENAI_API_KEY
                        else "OPENAI_API_KEY が未設定です。通常 CPU で続行します。"
                    ),
                },
            )
            return

        if self.path in {"/", "/index.html"}:
            self.path = "/index.html"

        return super().do_GET()

    def do_POST(self):
        if self.path != "/api/oracle-turn":
            self._send_json(HTTPStatus.NOT_FOUND, {"error": "not_found"})
            return

        if not OPENAI_API_KEY:
            self._send_json(
                HTTPStatus.SERVICE_UNAVAILABLE,
                {"error": "oracle_unavailable", "reason": "OPENAI_API_KEY is not configured."},
            )
            return

        try:
            length = int(self.headers.get("Content-Length", "0"))
            raw_body = self.rfile.read(length)
            payload = json.loads(raw_body.decode("utf-8") or "{}")
        except (ValueError, json.JSONDecodeError):
            self._send_json(HTTPStatus.BAD_REQUEST, {"error": "invalid_json"})
            return

        try:
            decision = ask_oracle(payload)
        except (HTTPError, URLError, TimeoutError) as exc:
            self._send_json(
                HTTPStatus.BAD_GATEWAY,
                {"error": "oracle_request_failed", "reason": str(exc)},
            )
            return
        except Exception as exc:  # pragma: no cover - fallback path
            self._send_json(
                HTTPStatus.INTERNAL_SERVER_ERROR,
                {"error": "oracle_internal_error", "reason": str(exc)},
            )
            return

        self._send_json(HTTPStatus.OK, decision)

    def _send_json(self, status_code, payload):
        body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status_code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)


def ask_oracle(snapshot):
    allowed_purchase_ids = {item.get("id") for item in snapshot.get("allowed_purchases", [])}
    allowed_focus_ids = {item.get("id") for item in snapshot.get("candidate_targets", [])}
    valid_stances = set(snapshot.get("valid_stances", []))

    instructions = (
        "You are the Oracle CPU for a real-time territory strategy game about mathematical formulas. "
        "Return only a compact JSON object. "
        "Use keys purchaseId, focusCellId, stance, summary. "
        "purchaseId must be null or one of the provided allowed purchases. "
        "focusCellId must be null or one of the provided candidate targets. "
        "stance must be one of the provided valid stances. "
        "Choose at most one purchase. "
        "Keep summary under 18 Japanese characters."
    )

    base_payload = {
        "model": OPENAI_MODEL,
        "instructions": instructions,
        "input": [
            {
                "role": "user",
                "content": [
                    {
                        "type": "input_text",
                        "text": json.dumps(snapshot, ensure_ascii=False),
                    }
                ],
            }
        ],
        "max_output_tokens": 220,
    }
    response_payload = dict(base_payload)
    response_payload["text"] = {"format": {"type": "json_object"}}

    try:
        payload = post_openai(response_payload)
    except HTTPError as exc:
        if exc.code != 400:
            raise
        payload = post_openai(base_payload)

    text = extract_output_text(payload)
    parsed = parse_json_fragment(text)

    decision = {
        "purchaseId": parsed.get("purchaseId"),
        "focusCellId": parsed.get("focusCellId"),
        "stance": parsed.get("stance"),
        "summary": parsed.get("summary", ""),
    }

    if decision["purchaseId"] not in allowed_purchase_ids:
        decision["purchaseId"] = None
    if decision["focusCellId"] not in allowed_focus_ids:
        decision["focusCellId"] = None
    if decision["stance"] not in valid_stances:
        decision["stance"] = None
    if not isinstance(decision["summary"], str):
        decision["summary"] = ""

    return decision


def post_openai(payload):
    request = Request(
        "https://api.openai.com/v1/responses",
        data=json.dumps(payload).encode("utf-8"),
        headers={
            "Authorization": f"Bearer {OPENAI_API_KEY}",
            "Content-Type": "application/json",
        },
        method="POST",
    )

    with urlopen(request, timeout=20) as response:
        return json.loads(response.read().decode("utf-8"))


def extract_output_text(payload):
    if isinstance(payload.get("output_text"), str) and payload["output_text"].strip():
        return payload["output_text"].strip()

    fragments = []
    for item in payload.get("output", []):
        if item.get("type") != "message":
            continue
        for content in item.get("content", []):
            content_type = content.get("type")
            if content_type in {"output_text", "text"}:
                fragments.append(content.get("text", ""))

    return "".join(fragments).strip()


def parse_json_fragment(text):
    if not text:
        return {}

    try:
        return json.loads(text)
    except json.JSONDecodeError:
        start = text.find("{")
        end = text.rfind("}")
        if start == -1 or end == -1 or end <= start:
            return {}
        try:
            return json.loads(text[start : end + 1])
        except json.JSONDecodeError:
            return {}


def main():
    print(f"Serving Equation Front on http://{HOST}:{PORT}")
    if OPENAI_API_KEY:
        print(f"Oracle CPU enabled with model: {OPENAI_MODEL}")
    else:
        print("Oracle CPU disabled: OPENAI_API_KEY not set")

    server = ThreadingHTTPServer((HOST, PORT), MathQuestHandler)
    server.serve_forever()


if __name__ == "__main__":
    main()
