"""Who may change things. Anyone on the network can look; edits need a login.

Accounts are Koillection's (the same login movie-shelf uses): a username and
password are checked against the live Koillection server once, then a signed
cookie remembers that device. Passwords are never stored here.
"""
from __future__ import annotations

import os
import secrets
import threading
import time
from datetime import timedelta

import requests
from flask import jsonify, request, session

import db
import koi_mirror
from koillection_client import KoillectionClient, KoillectionError

KEY_PATH = os.path.join(db.DATA_DIR, "secret_key")   # delete it (and restart) to log every device out
OPEN_POSTS = {"/api/login", "/api/logout"}
MAX_FAILS, WINDOW = 8, 300                            # wrong passwords allowed per 5 minutes

_fails: list[float] = []
_lock = threading.Lock()


def _secret() -> str:
    try:
        with open(KEY_PATH) as f:
            key = f.read().strip()
        if key:
            return key
    except FileNotFoundError:
        pass
    os.makedirs(db.DATA_DIR, exist_ok=True)
    key = secrets.token_hex(32)
    fd = os.open(KEY_PATH, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
    with os.fdopen(fd, "w") as f:
        f.write(key)
    return key


def user() -> str | None:
    return session.get("user")


def init(app) -> None:
    app.secret_key = _secret()
    app.config.update(
        SESSION_COOKIE_NAME="pantry_session", SESSION_COOKIE_HTTPONLY=True,
        SESSION_COOKIE_SAMESITE="Lax",                # other sites can't make edits with it
        PERMANENT_SESSION_LIFETIME=timedelta(days=365),
    )

    @app.before_request
    def _require_login():
        if request.method in ("GET", "HEAD", "OPTIONS") or request.path in OPEN_POSTS or user():
            return None
        return jsonify({"error": "Log in to make changes", "login": True}), 401

    @app.post("/api/login")
    def _login():
        b = request.get_json(silent=True) or {}
        name, password = str(b.get("username") or "").strip(), str(b.get("password") or "")
        if not name or not password:
            return jsonify({"error": "Enter your username and password"}), 400
        with _lock:
            now = time.time()
            _fails[:] = [t for t in _fails if now - t < WINDOW]
            if len(_fails) >= MAX_FAILS:
                return jsonify({"error": "Too many wrong passwords. Try again in a few minutes."}), 429
        cfg = koi_mirror.load_config()
        if not cfg:
            return jsonify({"error": "Koillection isn't set up on this server, so logins can't be checked"}), 503
        try:
            KoillectionClient(cfg["url"], name, password).authenticate()
        except KoillectionError as e:
            if "(401)" not in str(e):
                print(f"[login] {e}")
                return jsonify({"error": "Koillection couldn't check that login right now"}), 502
            with _lock:
                _fails.append(time.time())
            return jsonify({"error": "Wrong Koillection username or password"}), 403
        except requests.RequestException as e:
            print(f"[login] {e}")
            return jsonify({"error": "Couldn't reach Koillection to check that login"}), 502
        session.permanent = True
        session["user"] = name
        return jsonify({"user": name})

    @app.post("/api/logout")
    def _logout():
        session.clear()
        return jsonify({"ok": True})
