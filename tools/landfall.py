#!/usr/bin/env python3
"""Takes the next piece of work from Landfall and sends the result back.

Needs only Python 3.9 or later. Two settings come from the environment:
  LANDFALL_URL   the address of the API, for example http://localhost:8000
  LANDFALL_KEY   a helper key, made on the site's Settings page

  python3 tools/landfall.py next work.json                 take the next piece of work and save it to a file
  python3 tools/landfall.py send RUN_ID results.json       check and save what was found
  python3 tools/landfall.py fail RUN_ID "What went wrong"  hand the work back unfinished
"""
import json
import os
import sys
import urllib.error
import urllib.request
from pathlib import Path
from urllib.parse import urlparse


def stop(text: str) -> "None":
    print(text, file=sys.stderr)
    raise SystemExit(1)


class NoMoves(urllib.request.HTTPRedirectHandler):
    """The key goes to one address only, so a redirect is an error."""

    def redirect_request(self, *_):
        return None


def call(path: str, body: dict) -> dict:
    url, key = os.environ.get("LANDFALL_URL", "").rstrip("/"), os.environ.get("LANDFALL_KEY", "")
    if not url or not key:
        stop("Set LANDFALL_URL and LANDFALL_KEY first. The Settings page of the site gives you both.")
    at = urlparse(url)
    if at.scheme != "https" and at.hostname not in ("localhost", "127.0.0.1"):
        stop("LANDFALL_URL has to start with https://, or the key would travel in the open.")
    ask = urllib.request.Request(url + path, json.dumps(body).encode(), {
        "Authorization": f"Bearer {key}", "Content-Type": "application/json", "User-Agent": "landfall-helper"})
    try:
        with urllib.request.build_opener(NoMoves).open(ask, timeout=60) as r:
            return json.load(r)
    except urllib.error.HTTPError as e:
        try:
            said = json.load(e)["error"]
            lines = [f"{k}: {v}" for k, v in (said.get("fields") or {}).items()]
            stop("\n".join([f"Refused ({e.code} {said['code']}): {said['message']}", *lines]))
        except (ValueError, KeyError, TypeError):
            stop(f"The server answered {e.code} and nothing readable.")
    except urllib.error.URLError as e:
        stop(f"Could not reach {url}: {e.reason}. If this is a cloud session, its environment has to allow that address.")
    raise AssertionError


def main(argv: list) -> None:
    if len(argv) == 2 and argv[0] == "next":
        work = call("/helper/next", {})
        if not work["run"]:
            print(f"Nothing to do. {work['why_nothing']}")
            return
        Path(argv[1]).write_text(json.dumps(work, indent=2, ensure_ascii=False), encoding="utf-8")
        run = work["run"]
        print(f"Stage: {run['stage']}\nRun: {run['id']}\nSaved to {argv[1]}. Now follow playbooks/{run['stage']}.md")
    elif len(argv) == 3 and argv[0] == "send":
        try:
            body = json.loads(Path(argv[2]).read_text(encoding="utf-8"))
        except (OSError, ValueError) as e:
            stop(f"Cannot read {argv[2]}: {e}")
        saved = call(f"/helper/runs/{argv[1]}/results", body)
        print(f"Saved. New findings: {saved['findings']}. New openings: {saved['openings']}. Already known: {saved['skipped']}.")
    elif len(argv) == 3 and argv[0] == "fail":
        call(f"/helper/runs/{argv[1]}/results", {"failed": True, "summary": argv[2]})
        print("Handed back. The site shows the reason.")
    else:
        stop(__doc__ or "")


if __name__ == "__main__":
    main(sys.argv[1:])
