"""Criterion's dependency-free deck loader, scheduler, CLI, and static build."""
import argparse
import csv
import html
import hashlib
import json
import re
from pathlib import Path
from time import time

ROOT = Path(__file__).resolve().parent
MINUTE = 60_000
DAY = 24 * 60 * MINUTE
STEPS = [1, 3, 7, 14, 30, 60]
GROUPS = ["Mood", "Anxiety", "OCD & Trauma", "Psychosis", "Eating", "Neurodevelopment"]
KINDS = ["Threshold", "Recall", "Contrast", "Case"]
PATTERN = re.compile(r"[a-z0-9][a-z0-9-]{2,80}")

def load_deck(path=ROOT / "data/cards.tsv"):
    with path.open(encoding="utf-8-sig", newline="") as f:
        rows = list(csv.DictReader(f, delimiter="\t"))
    ids = set()
    for row in rows:
        if set(row) != {"id", "topic", "group", "cue", "answer", "detail", "kind"} or any(not v or not v.strip() for v in row.values()):
            raise ValueError(f"Malformed card: {row}")
        if not PATTERN.fullmatch(row["id"]) or row["id"] in ids:
            raise ValueError(f"Invalid or duplicate card ID: {row['id']}")
        if row["group"] not in GROUPS or row["kind"] not in KINDS:
            raise ValueError(f"Unknown group or kind: {row['id']}")
        ids.add(row["id"])
    if not rows:
        raise ValueError("The deck is empty")
    return rows

def rate(record, grade, now):
    """Return the new record; timestamps use Unix milliseconds."""
    step = int(record.get("step", 0))
    if not 0 <= step <= len(STEPS):
        raise ValueError("Invalid review step")
    if grade == "again":
        step, delay = 0, 10 * MINUTE
    elif grade == "hard":
        step, delay = max(0, step - 1), DAY
    elif grade == "good":
        delay = STEPS[min(step, len(STEPS) - 1)] * DAY
        step = min(step + 1, len(STEPS))
    else:
        raise ValueError("Unknown grade")
    return {"step": step, "due": now + delay, "reviews": int(record.get("reviews", 0)) + 1, "last": grade}

def queue(cards, records, now, group="All", mode="review"):
    selected = [c for c in cards if (group == "All" or c["group"] == group) and (mode != "cases" or c["kind"] == "Case")]
    if mode in ("all", "cases"):
        return selected
    due = sorted((c for c in selected if c["id"] in records and records[c["id"]]["due"] <= now), key=lambda c: records[c["id"]]["due"])
    return due + [c for c in selected if c["id"] not in records]

def build(output):
    cards = load_deck()
    sources = json.loads((ROOT / "data/sources.json").read_text(encoding="utf-8"))
    for label, url in sources:
        if not label or not url.startswith("https://"):
            raise ValueError("A source must have a label and HTTPS link")
    config = json.dumps({"cards": cards, "sources": sources, "groups": GROUPS, "steps": STEPS, "minute": MINUTE, "day": DAY}, ensure_ascii=False).replace("<", "\\u003c")
    page = (ROOT / "web/index.html").read_text(encoding="utf-8")
    replacements = {"__CSS__": (ROOT / "web/style.css").read_text(encoding="utf-8"), "__CONFIG__": config,
                    "__ENGINE__": (ROOT / "web/engine.js").read_text(encoding="utf-8"), "__APP__": (ROOT / "web/app.js").read_text(encoding="utf-8")}
    for key, value in replacements.items():
        if page.count(key) != 1:
            raise ValueError(f"Missing or repeated template marker: {html.escape(key)}")
        page = page.replace(key, value)
    output.mkdir(parents=True, exist_ok=True)
    (output / "index.html").write_text(page, encoding="utf-8")
    assets = ("manifest.webmanifest", "icon.svg", "icon-192.png", "icon-512.png")
    rev = hashlib.sha256(page.encode())
    for f in assets:
        data = (ROOT / "web" / f).read_bytes()
        (output / f).write_bytes(data)
        rev.update(data)
    worker = (ROOT / "web/sw.js").read_text(encoding="utf-8")
    rev.update(worker.encode())
    (output / "sw.js").write_text(worker.replace("__REVISION__", rev.hexdigest()[:12]), encoding="utf-8")
    print(f"Built {len(cards)} cards in {output}")

def cli(profile, group, size):
    try:
        records = json.loads(profile.read_text(encoding="utf-8"))
    except FileNotFoundError:
        records = {}
    selected = queue(load_deck(), records, int(time() * 1000), group)[:size]
    if not selected:
        print("Nothing due. Try a different group or come back later.")
    for i, c in enumerate(selected, 1):
        print(f"\n{i}/{len(selected)} | {c['topic']} | {c['kind']}\n{c['cue']}")
        if input("Recall, then Enter to reveal (q to stop): ").strip().lower() == "q":
            break
        print(f"{c['answer']}\n{c['detail']}")
        grade = input("[a]gain, [h]ard, [g]ot it, or [q]uit: ").strip().lower()
        while grade not in ("a", "h", "g", "q"):
            grade = input("Choose a, h, g, or q: ").strip().lower()
        if grade == "q":
            break
        records[c["id"]] = rate(records.get(c["id"], {}), {"a":"again", "h":"hard", "g":"good"}[grade], int(time() * 1000))
        profile.parent.mkdir(parents=True, exist_ok=True)
        temporary = profile.with_suffix(profile.suffix + ".tmp")
        temporary.write_text(json.dumps(records, indent=2), encoding="utf-8")
        temporary.replace(profile)

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    sub = parser.add_subparsers(dest="command", required=True)
    b = sub.add_parser("build"); b.add_argument("--out", type=Path, default=ROOT / "dist")
    c = sub.add_parser("quiz"); c.add_argument("--group", choices=["All", *GROUPS], default="All")
    c.add_argument("--size", choices=range(1, 31), type=int, default=10)
    c.add_argument("--profile", type=Path, default=Path.home() / ".criterion-study" / "progress.json")
    args = parser.parse_args()
    if args.command == "build":
        build(args.out)
    else:
        try:
            cli(args.profile, args.group, args.size)
        except (KeyboardInterrupt, EOFError):
            print("\nStopped. Ratings already entered are saved.")
