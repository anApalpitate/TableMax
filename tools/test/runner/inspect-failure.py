"""Read a completed local runner failure. No reruns, history writes or evidence reuse."""

import argparse
import json
import re
import sqlite3
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
BASE = ROOT / "artifacts/maintenance"
HISTORY = BASE / "test-history"
UUID = re.compile(r"[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}")
NAME = re.compile(r"[a-z0-9][a-z0-9-]{0,90}")


def local(path):
    resolved = path.resolve()
    if not resolved.is_relative_to(BASE) or resolved != path.absolute():
        raise ValueError("Evidence must be local and unlinked")
    return resolved


def read(path):
    if local(path).is_file():
        return json.loads(path.read_bytes())
    return {}


def run_dir(key):
    if not UUID.fullmatch(key):
        raise ValueError("Expected an exact lowercase run UUID")
    return HISTORY / "runs" / key


def neighbors(case, run):
    # Node's writable history constructor initializes tables and WAL. Never use
    # it for triage. Decline live/inconsistent snapshots instead of locking.
    path = local(HISTORY / "history.sqlite")
    wal = local(HISTORY / "history.sqlite-wal")
    if not path.exists() or wal.exists():
        return {"history": "unavailable or active"}
    before = path.stat().st_mtime_ns
    db = sqlite3.connect(path.as_uri() + "?mode=ro&immutable=1", uri=True)
    try:
        result = {}
        for key, op, order in [("priorPass", "<", "DESC"), ("laterPass", ">", "ASC")]:
            row = db.execute(
                "SELECT run_id FROM attempts WHERE case_id=? AND status='passed' "
                f"AND finished {op} ? ORDER BY finished {order} LIMIT 1",
                (case, run["started"] if op == "<" else run["finished"]),
            ).fetchone()
            result[key] = row[0] if row else None
    finally:
        db.close()
    if wal.exists() or before != path.stat().st_mtime_ns:
        return {"history": "changed"}
    return result


def inputs(report, case):
    args = case["details"].get("args")
    binding = {}
    source = None
    fixture = None
    if report.get("version") == 2:
        entry = next((s for s in report["selections"] if s["id"] == case["name"]), {})
        path = entry.get("evidencePath")
        if path and re.fullmatch(r"\d+", Path(path).parent.name):
            binding = read(run_dir(report["run"]["id"]) / Path(path).parent.name / "execution.json").get("binding", {})
            source = {f["path"]: f["sha256"] for f in binding.get("files", [])} or None
    # Only the known Power Grid report schema binds these v1 UI inputs.
    if args and case["file"].endswith("/verify-power-grid-ui.mjs"):
        opts = dict(arg.split("=", 1) for arg in args if arg.startswith("--") and "=" in arg)
        task = opts.get("--task", "").removeprefix("tmp/")
        evidence = opts.get("--evidence", "")
        if NAME.fullmatch(task) and NAME.fullmatch(evidence):
            data = read(BASE / task / "power-grid" / evidence / "results.json")
            fixture = data.get("fixtureSha256")
            source = data.get("inputs") or source
    parameters = None if args is None else [
        a for a in args if not a.startswith(("--evidence=", "--task="))
    ]
    return {"source": source, "fixture": fixture, "args": args, "parameters": parameters,
            "environment": binding.get("environment")}


def compare(case, current, other_id):
    report = read(run_dir(other_id) / "results.json")
    peer = next((c for c in report.get("cases", []) if c["id"] == case["id"] and c["status"] == "passed"), None)
    if not peer:
        return None
    other = inputs(report, peer)
    result = {}
    for key, value in current.items():
        if value is None or other[key] is None:
            result[key] = "unknown"
        elif key == "source":
            result[key] = sorted(k for k in value.keys() | other[key].keys() if value.get(k) != other[key].get(k))
        else:
            result[key] = "same" if value == other[key] else "changed"
    return result


def excerpt(folder, report, case):
    details = case["details"]
    if details.get("errors"):
        error = details["errors"][0]
        return "results.json", (error.get("stack") or error.get("message") or "").splitlines()[:2]
    if details.get("error"):
        return "results.json", [details["error"]]
    if case["name"] in report.get("order", []):
        prefix = str(report["order"].index(case["name"])) + "-"
    elif isinstance(details.get("logs"), list) and details["logs"]:
        index = Path(details["logs"][0]).parent.name
        if not index.isdigit():
            return None, []
        prefix = index + "/"
    else:
        return None, []
    for stream in ("stderr", "stdout"):
        name = prefix + stream + ".log"
        path = local(folder / name)
        if not path.is_file():
            continue
        with path.open("rb") as log:
            lines = log.read(65536).decode("utf-8", "replace").splitlines()
        for i, line in enumerate(lines):
            if line.startswith("{"):
                try:
                    failures = json.loads(line).get("failures")
                    if isinstance(failures, list) and failures:
                        return name, [str(failures[0].get("error", ""))]
                except (ValueError, AttributeError):
                    continue
            if re.search(r"\w*Error\b|Timeout \d+ms|^Error:", line):
                hints = [s.strip() for s in lines[i+1:i+50] if re.search(
                    r"intercepts pointer|waiting for getBy|^[-+]   |^    at .*\.m?js:\d+", s)]
                return name, [line, *list(dict.fromkeys(hints))[:6]]
    return None, []


def inspect(key):
    folder = run_dir(key)
    report = read(folder / "results.json")
    if report.get("run", {}).get("id") != key:
        raise ValueError("Missing or mismatched results.json")
    result = {"run": report["run"], "unexecuted": report.get("unexecuted"),
              "report": str(folder.relative_to(ROOT) / "results.json"), "failures": []}
    for case in report["cases"]:
        if case["status"] != "failed":
            continue
        source, lines = excerpt(folder, report, case)
        history = neighbors(case["id"], report["run"])
        observed = inputs(report, case)
        peers = {k: compare(case, observed, v) for k, v in history.items()
                 if k.endswith("Pass") and v}
        # A candidate is an existing unit of work, not a command or a new budget.
        candidate = case["name"] if case["kind"] == "verification" else case["file"]
        result["failures"].append({
            "file": case["file"], "case": case["name"], "log": source,
            "reviewAfterCorrection": candidate,
            "excerpt": [line[:240] if not re.search(
                r"token|bearer|password|cookie|secret|credential|authorization", line, re.I)
                        else "[redacted]" for line in lines],
            "fixture": observed["fixture"], **history, "differences": peers,
        })
    return result


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("runs", nargs="+")
    options = parser.parse_args()
    print(json.dumps([inspect(key) for key in options.runs], ensure_ascii=False, indent=2))
