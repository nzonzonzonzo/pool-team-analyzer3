#!/usr/bin/env python3
"""
Sign in to the new league site and save a sample of its pages.

    pip install requests beautifulsoup4
    python explore.py

Uses LEAGUE_USER and LEAGUE_PASSWORD if set, otherwise prompts.
Only sends GET requests after signing in. Output goes to recon/.
"""
import getpass
import json
import os
import re
import sys
import time
from collections import Counter, deque
from pathlib import Path
from urllib.parse import urldefrag, urljoin, urlparse

import requests
from bs4 import BeautifulSoup

BASE = "https://leagues.amsterdambilliards.com"
SIGN_IN = f"{BASE}/players/sign_in"
HOME = f"{BASE}/players/home"
OUT = Path("recon")

MAX_PAGES = 60
PER_PATTERN = 3  # e.g. only three of /teams/<id>
SKIP = re.compile(r"sign_out|sign_in|password|confirmation|/edit|/new\b|delete|destroy|/assets/|/directors")


def login():
    session = requests.Session()
    session.headers["User-Agent"] = "pool-stats-scraper"

    page = session.get(SIGN_IN, timeout=30)
    page.raise_for_status()
    soup = BeautifulSoup(page.text, "html.parser")

    password_field = soup.select_one("form input[type=password]")
    if not password_field:
        sys.exit("No login form found.")
    form = password_field.find_parent("form")

    # Keep hidden values, including Rails' CSRF token
    data = {i["name"]: i.get("value", "")
            for i in form.select("input[type=hidden][name]")}

    user_field = form.select_one("input[type=email][name], input[type=text][name]")
    if not user_field:
        sys.exit("No username field found.")

    data[user_field["name"]] = os.environ.get("LEAGUE_USER") or input("Username or email: ")
    data[password_field["name"]] = os.environ.get("LEAGUE_PASSWORD") or getpass.getpass()

    result = session.post(urljoin(SIGN_IN, form.get("action", SIGN_IN)),
                          data=data, headers={"Referer": SIGN_IN}, timeout=30)

    reply = BeautifulSoup(result.text, "html.parser")
    if not result.ok or "/players/sign_in" in result.url:
        for tag in reply(["script", "style"]):
            tag.decompose()
        print("Ended at:", result.url)
        print(" ".join(reply.get_text(" ").split())[:600])
        sys.exit(f"Login failed (status {result.status_code}).")

    print("Signed in.")
    return session


def explore(session):
    OUT.mkdir(exist_ok=True)
    queue, seen, patterns, index = deque([HOME]), {HOME}, Counter(), []

    while queue and len(index) < MAX_PAGES:
        url = queue.popleft()
        response = session.get(url, timeout=30)
        content_type = response.headers.get("content-type", "")
        if "html" in content_type:
            ext = "html"
        elif "json" in content_type:
            ext = "json"
        else:
            continue

        slug = re.sub(r"[^A-Za-z0-9]+", "_", url[len(BASE):]).strip("_")[:80]
        name = f"{len(index):03d}_{slug}.{ext}"
        text = response.text
        if ext == "html":
            page = BeautifulSoup(text, "html.parser")
            for field in page.select("input"):
                field.attrs.pop("value", None)
            for area in page.select("textarea"):
                area.clear()
            text = str(page)
        (OUT / name).write_text(text, encoding="utf-8")
        index.append({"file": name, "url": url, "status": response.status_code})
        print(response.status_code, url)

        if ext == "html":
            soup = BeautifulSoup(response.text, "html.parser")
            for a in soup.select("a[href]"):
                if a.get("data-method") or a.get("data-turbo-method"):
                    continue  # these links change things
                link = urldefrag(urljoin(response.url, a["href"]))[0]
                if urlparse(link).netloc != urlparse(BASE).netloc:
                    continue
                if link in seen or SKIP.search(link):
                    continue
                seen.add(link)
                pattern = re.sub(r"\d+", "N", link)
                if patterns[pattern] < PER_PATTERN:
                    patterns[pattern] += 1
                    queue.append(link)

        time.sleep(1)  # go easy on the server

    (OUT / "index.json").write_text(json.dumps(index, indent=2))
    print(f"\nSaved {len(index)} pages to {OUT}/")


if __name__ == "__main__":
    explore(login())
    