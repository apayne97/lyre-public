#!/usr/bin/env python3
"""Dev server: disables caching (edits always show up on reload) and adds a
tiny JSON API for saving custom chord progressions to songs-data.txt, so
"Add your own" in the Progressions page persists across reloads/machines
instead of living only in an in-page JS object. Saving is an upsert keyed
on Title+Artist (case-insensitive) — re-saving the same song edits it in
place instead of piling up duplicates."""
import gzip
import http.server
import json
import os
import re
import subprocess
import sys
import time

PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 8934
DATA_FILE = os.path.join(os.path.dirname(os.path.abspath(__file__)), "songs-data.txt")
SEP = "\n---\n"
REPO_DIR = os.path.dirname(DATA_FILE)
VERSION_TTL = 5  # seconds; the badge polls every 60 s, this just absorbs bursts
_version_cache = (0.0, None)


def _git(*args):
    return subprocess.run(["git", *args], cwd=REPO_DIR, capture_output=True,
                          text=True, timeout=3, check=True).stdout


def read_version():
    """Which commit this checkout is on, and whether the working tree has
    local changes (which block `git pull --ff-only`). Read-only; never raises."""
    global _version_cache
    now = time.monotonic()
    if _version_cache[1] is not None and now - _version_cache[0] < VERSION_TTL:
        return _version_cache[1]
    try:
        commit, date, subject = _git("log", "-1", "--format=%H%n%cI%n%s").split("\n", 2)
        branch = _git("rev-parse", "--abbrev-ref", "HEAD").strip()
        files = [l[3:] for l in _git("status", "--porcelain").splitlines()]
        info = {"commit": commit, "short": commit[:7], "date": date,
                "subject": subject.strip(), "branch": branch,
                "dirty": bool(files), "dirty_files": files}
    except (OSError, subprocess.SubprocessError, ValueError) as e:
        info = {"error": "git unavailable: %s" % e.__class__.__name__}
    _version_cache = (now, info)
    return info


# Set LYRE_READONLY=1 (the edoras dev service does) to refuse song saves and
# deletes: the tracked songs-data.txt in the checkout must stay clean or
# `git pull --ff-only` stops working.
READONLY = os.environ.get("LYRE_READONLY", "") not in ("", "0")
READONLY_MSG = "This server is read-only: connect Google Drive or a local file to save songs."


def read_blocks():
    if not os.path.exists(DATA_FILE):
        return []
    with open(DATA_FILE, "r") as f:
        raw = f.read()
    return [t.strip() for t in raw.split(SEP) if t.strip()]


def write_blocks(blocks):
    with open(DATA_FILE, "w") as f:
        f.write((SEP.join(blocks) + "\n") if blocks else "")


def settings_device(text):
    """ADR 0037: for a "Settings:" block, its device name lower-cased ("" = the shared block); else None."""
    for line in text.split("\n"):
        if line.strip():
            m = re.match(r"^Settings:\s*(.*)$", line.strip(), re.I)
            return m.group(1).strip().lower() if m else None
    return None


def apply_settings_changes(blocks, changes):
    """Mirror of applySettingsChanges in settings.js. Each change is {device, from, text}; text ""
    removes the block. The shared block is added first, device blocks after the last settings block."""
    blocks = list(blocks)
    for ch in changes:
        dev = ch.get("device")
        frm = ch.get("from", dev)
        text = (ch.get("text") or "").strip()
        want = (frm or "").lower()
        idx = next((i for i, b in enumerate(blocks) if settings_device(b) == want), None)
        if idx is not None:
            if text:
                blocks[idx] = text
            else:
                del blocks[idx]
        elif text:
            if dev is None:
                blocks.insert(0, text)
            else:
                last = max((i for i, b in enumerate(blocks) if settings_device(b) is not None), default=-1)
                if last == -1:
                    blocks.append(text)
                else:
                    blocks.insert(last + 1, text)
    return blocks


def parse_header(text):
    dev = settings_device(text)
    if dev is not None:  # ADR 0037: keyed on its device name, never a song or a set
        return "\x00settings:" + dev, ""
    # ADR 0028: a "Setlist: name" block is keyed on its name, flagged so it never matches a song.
    for line in text.split("\n"):
        if line.strip():
            m = re.match(r"^Setlist:\s*(.*)$", line.strip(), re.I)
            if m:
                return "\x00setlist:" + m.group(1).strip(), ""
            break
    title, artist = None, None
    for line in text.split("\n"):
        line = line.strip()
        if line == "":
            if title is not None:
                break
            continue
        m = re.match(r"^Title:\s*(.+)$", line, re.I)
        if m:
            title = m.group(1).strip()
            continue
        m = re.match(r"^Artist:\s*(.+)$", line, re.I)
        if m:
            artist = m.group(1).strip()
    return title, (artist or "")


def same_song(a_title, a_artist, b_title, b_artist):
    return a_title is not None and b_title is not None \
        and a_title.lower() == b_title.lower() \
        and a_artist.lower() == b_artist.lower()


_gzip_cache = {}  # (path, mtime_ns, size) -> gzipped bytes; stale keys are dropped on change
GZIP_TYPES = ("text/", "application/javascript", "application/json", "image/svg+xml")


class NoCacheHandler(http.server.SimpleHTTPRequestHandler):
    # HTTP/1.1 keeps one connection for a page's ~15 files instead of one each. Every
    # response must therefore carry a Content-Length (see _empty below).
    protocol_version = "HTTP/1.1"

    def end_headers(self):
        # "no-cache" = always revalidate, so an edit shows on reload, but an unchanged file
        # answers 304 (see _serve_static) instead of being sent again.
        self.send_header("Cache-Control", "no-cache")
        super().end_headers()

    def _empty(self, status):
        self.send_response(status)
        self.send_header("Content-Length", "0")
        self.end_headers()

    def _serve_static(self):
        """Files only: ETag + 304, and gzip for text. Anything else (directories, missing
        files) falls through to SimpleHTTPRequestHandler. Returns True if it answered."""
        path = self.translate_path(self.path)
        if not os.path.isfile(path):
            return False
        st = os.stat(path)
        etag = '"%x-%x"' % (st.st_mtime_ns, st.st_size)
        ctype = self.guess_type(path)
        if self.headers.get("If-None-Match") == etag:
            self.send_response(304)
            self.send_header("ETag", etag)
            self.end_headers()
            return True
        with open(path, "rb") as f:
            body = f.read()
        gz = "gzip" in self.headers.get("Accept-Encoding", "") and ctype.startswith(GZIP_TYPES)
        if gz:
            key = (path, st.st_mtime_ns, st.st_size)
            if key not in _gzip_cache:
                for k in [k for k in _gzip_cache if k[0] == path]:
                    del _gzip_cache[k]
                _gzip_cache[key] = gzip.compress(body, 6)
            body = _gzip_cache[key]
        self.send_response(200)
        self.send_header("Content-Type", ctype)
        self.send_header("ETag", etag)
        self.send_header("Vary", "Accept-Encoding")
        if gz:
            self.send_header("Content-Encoding", "gzip")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)
        return True

    def _json(self, status, obj):
        body = json.dumps(obj).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def _read_json_body(self):
        length = int(self.headers.get("Content-Length", 0))
        return json.loads(self.rfile.read(length).decode("utf-8"))

    def do_GET(self):
        if self.path == "/api/songs":
            self._json(200, read_blocks())
            return
        if self.path.split("?")[0] == "/api/version":
            self._json(200, read_version())
            return
        if not self._serve_static():
            super().do_GET()

    def do_POST(self):
        if READONLY and self.path in ("/api/songs", "/api/settings"):
            self._json(403, {"error": READONLY_MSG})
            return
        if self.path == "/api/settings":  # ADR 0037
            try:
                changes = self._read_json_body()["changes"]
                assert isinstance(changes, list)
            except (json.JSONDecodeError, KeyError, TypeError, ValueError, AssertionError):
                self._json(400, {"error": "Expected JSON body {\"changes\": [...]}"})
                return
            write_blocks(apply_settings_changes(read_blocks(), changes))
            self._json(200, {"ok": True})
            return
        if self.path != "/api/songs":
            self._empty(404)
            return
        try:
            text = self._read_json_body()["text"].strip()
        except (json.JSONDecodeError, KeyError, TypeError, ValueError):
            self._json(400, {"error": "Expected JSON body {\"text\": \"...\"}"})
            return
        if not text:
            self._json(400, {"error": "Empty chart text."})
            return

        new_title, new_artist = parse_header(text)
        blocks = read_blocks()
        replaced = False
        for i, block in enumerate(blocks):
            t, a = parse_header(block)
            if same_song(t, a, new_title, new_artist):
                blocks[i] = text
                replaced = True
                break
        if not replaced:
            blocks.append(text)
        write_blocks(blocks)
        self._json(200, {"ok": True, "replaced": replaced})

    def do_DELETE(self):
        if READONLY and self.path == "/api/songs":
            self._json(403, {"error": READONLY_MSG})
            return
        if self.path != "/api/songs":
            self._empty(404)
            return
        try:
            payload = self._read_json_body()
            del_title = payload["title"].strip()
            del_artist = (payload.get("artist") or "").strip()
            if payload.get("setlist"):  # ADR 0028: a set is keyed on its name
                del_title = "\x00setlist:" + del_title
        except (json.JSONDecodeError, KeyError, TypeError, ValueError):
            self._json(400, {"error": "Expected JSON body {\"title\": \"...\", \"artist\": \"...\"}"})
            return

        blocks = read_blocks()
        kept = []
        removed = False
        for block in blocks:
            t, a = parse_header(block)
            if same_song(t, a, del_title, del_artist):
                removed = True
                continue
            kept.append(block)
        write_blocks(kept)
        self._json(200, {"ok": True, "removed": removed})


if __name__ == "__main__":
    http.server.test(HandlerClass=NoCacheHandler, port=PORT, protocol="HTTP/1.1")
