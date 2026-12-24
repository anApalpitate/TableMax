"""Read a completed local runner failure. No reruns, history writes or evidence reuse."""

import argparse
import json
import re
import sqlite3
import sys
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


def run_key(value):
    if UUID.fullmatch(value):
        return value
    path = local(Path(value))
    key = path.parent.name
    if path != run_dir(key) / "results.json":
        raise ValueError("Use a runner UUID or its exact results.json")
    return key


def item_dir(path, folder):
    # A numeric leaf alone would also match another run's logs.
    parent = Path(path).parent
    if not parent.name.isdigit() or parent.absolute().parent != folder:
        return None
    return local(parent)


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
        directory = item_dir(path, run_dir(report["run"]["id"])) if path else None
        if directory and Path(path).name == "execution.json":
            binding = read(directory / "execution.json").get("binding", {})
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
    if report.get("run", {}).get("id") != other_id:
        return None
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


def log_lines(path):
    # Retain early loader errors and late assertions, without reading a huge log
    # into memory. Skip the partial line at the start of a separate tail.
    limit = 65536
    with path.open("rb") as log:
        head = log.read(limit)
        size = log.seek(0, 2)
        if size <= 2 * limit:
            log.seek(len(head))
            return (head + log.read(limit)).decode("utf-8", "replace").splitlines()
        log.seek(-limit, 2)
        tail = log.read(limit).partition(b"\n")[2]
        data = head.rpartition(b"\n")[0] + b"\n...\n" + tail
        return data.decode("utf-8", "replace").splitlines()


def tap_excerpt(lines, index):
    block = []
    for line in lines[index+1:index+50]:
        if line.strip() == "..." or re.match(r"^(?:not )?ok \d+", line):
            break
        block.append(line.strip())
    hints = [lines[index].strip()]
    for i, line in enumerate(block):
        if line.startswith("error:"):
            if line.endswith(("|", "|-")):
                hints.extend(block[i+1:i+3])
            else:
                hints.append(line)
            break
    frame = next((s for s in block if not s.startswith("location:") and
                  re.search(r"\.[cm]?[jt]sx?:\d+:\d+", s)), None)
    fallback = next((s for s in block if s.startswith("location:")), None)
    if frame or fallback:
        hints.append(frame or fallback)
    return hints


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
        directory = item_dir(details["logs"][0], folder)
        if not directory:
            return None, []
        prefix = directory.name + "/"
    else:
        return None, []
    for stream in ("stderr", "stdout"):
        name = prefix + stream + ".log"
        path = local(folder / name)
        if not path.is_file():
            continue
        lines = log_lines(path)
        for i, line in enumerate(lines):
            if re.match(r"^\s*not ok \d+(?:\s|$)", line):
                return name, tap_excerpt(lines, i)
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
    if not report["run"].get("finished"):
        raise ValueError("Run is not finished")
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


def brief(records, budget):
    lines = ["Read-only. Review after correcting the cause. No tests rerun."]
    for record in records:
        run = record["run"]
        pending = record.get("unexecuted")
        count = len(pending) if isinstance(pending, list) else "unknown"
        lines.append(f"{run['id']} {run['state']} failures={run['failures']}/{run['failure_limit']} unexecuted={count}")
        for failure in record["failures"]:
            lines.append(f"REVIEW {failure['reviewAfterCorrection']} ({failure['log'] or 'no log excerpt'})")
            lines.extend(line.strip() for line in failure["excerpt"])
            for neighbor, diff in failure["differences"].items():
                if diff:
                    files = diff["source"]
                    source = ", ".join(files[:3]) if isinstance(files, list) else "unknown"
                    if isinstance(files, list) and len(files) > 3:
                        source += f" (+{len(files)-3})"
                    lines.append(f"{neighbor} {failure[neighbor]} source delta: {source or 'none'}; "
                                 f"parameters={diff['parameters']} fixture={diff['fixture']} environment={diff['environment']}")
        lines.append(record["report"])
    text = "\n".join(lines) + "\n"
    data = text.encode("utf-8")
    if len(data) <= budget:
        return text
    note = "\nTRUNCATED: omit --brief for full JSON and report paths.\n"
    return data[:budget-len(note)].decode("utf-8", "ignore") + note


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("runs", nargs="+", help="Run UUID or its exact local results.json")
    parser.add_argument("--brief", action="store_true", help="Bounded summary instead of JSON")
    parser.add_argument("--max-bytes", type=int, help="UTF-8 budget for --brief (default 4096)")
    options = parser.parse_args()
    if options.max_bytes is not None and (not options.brief or not 512 <= options.max_bytes <= 1048576):
        parser.error("--max-bytes requires --brief and a budget of 512..1048576")
    try:
        records = [inspect(run_key(key)) for key in options.runs]
        if options.brief:
            sys.stdout.buffer.write(brief(records, options.max_bytes or 4096).encode("utf-8"))
        else:
            print(json.dumps(records, ensure_ascii=False, indent=2))
    except (ValueError, OSError, KeyError, TypeError, sqlite3.Error) as error:
        parser.error(str(error))
