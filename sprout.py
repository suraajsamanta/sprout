"""Local Sprout viewer. Start with serve, then use run -- command args or pipe Codex JSONL to feed."""
import json, os, secrets, shlex, socket, subprocess, sys, threading, time, webbrowser, re
from pathlib import Path
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from collections import deque

base = Path(__file__).resolve().parent
folder = Path("/tmp") / ("sprout-" + str(os.getuid()))
folder.mkdir(mode=0o700, exist_ok=True)
if (
    folder.is_symlink()
    or folder.stat().st_uid != os.getuid()
    or folder.stat().st_mode & 0o077
):
    sys.exit("Sprout needs a private socket directory.")
address = str(folder / "activity.sock")
rows = deque(maxlen=1000)
lock = threading.Lock()
count = 0
done = False
root = "/sprout-" + secrets.token_urlsafe(20) + "/"


def add(event):
    global count
    with lock:
        rows.append(event)
        count += 1


def send(e):
    with socket.socket(socket.AF_UNIX) as s:
        s.settimeout(2)
        s.connect(address)
        s.sendall(json.dumps(e).encode())


def listen(sock):
    while True:
        conn, _ = sock.accept()
        with conn:
            try:
                conn.settimeout(1)
                data = conn.makefile("rb").read(65536)
                obj = json.loads(data)
                if isinstance(obj, dict) and isinstance(obj.get("item"), dict):
                    add(obj)
            except (OSError, ValueError):
                pass


def redact(cmd):
    cmd = re.sub(
        r"(?i)((?:token|password|secret|api[-_]?key|authorization|bearer)\b[=:\s]+)(?:bearer\s+)?\S+",
        r"\1[hidden]",
        cmd,
    )
    return re.sub(r"://[^/\s]+@", "://[hidden]@", cmd)[:500]


def feed(target):
    global done
    for line in sys.stdin:
        try:
            e = json.loads(line)
        except ValueError:
            continue
        if not isinstance(e, dict):
            continue
        a = e.get("item") or {}
        if not isinstance(a, dict):
            continue
        if a.get("type") == "agent_message":
            print(a.get("text", ""), flush=True)
        if a.get("type") not in (
            "command_execution",
            "file_change",
            "web_search",
            "mcp_tool_call",
            "todo_list",
        ) and e.get("type") not in ("turn.completed", "turn.failed"):
            continue
        item = {
            k: a[k] for k in ("type", "status", "exit_code", "server", "tool") if k in a
        }
        if a.get("type") == "todo_list" and isinstance(a.get("items"), list):
            item["items"] = [
                dict(text=redact(v["text"])[:140], completed=v.get("completed") is True)
                for v in a["items"][:100]
                if isinstance(v, dict) and isinstance(v.get("text"), str)
            ]
        if a.get("command"):
            item["command"] = redact(str(a["command"]))
        if a.get("query"):
            item["query"] = redact(str(a["query"]))
        if a.get("changes"):
            item["changes"] = [
                {"path": str(v.get("path", ""))[:200]}
                for v in a["changes"][:15]
                if isinstance(v, dict)
            ]
        target(dict(type=e.get("type"), item=item, at=time.time()))
    done = True


class Viewer(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def do_GET(self):
        if self.headers.get("Host") != host:
            return self.send_error(403)
        if self.path in (root, root + "SproutRoom.html"):
            body = (
                base / ("Repo.html" if self.path == root else "SproutRoom.html")
            ).read_bytes()
            mime = "text/html; charset=utf-8"
        elif (
            self.path.startswith(root + "events?from=")
            and self.path.split("=")[-1].isdigit()
        ):
            with lock:
                start = max(0, int(self.path.split("=")[-1]) - count + len(rows))
                body = json.dumps(
                    dict(rows=list(rows)[start:], done=done, cursor=count)
                ).encode()
            mime = "application/json"
        else:
            return self.send_error(404)
        self.send_response(200)
        self.send_header("Content-Type", mime)
        self.send_header("Cache-Control", "no-store")
        self.send_header("Referrer-Policy", "no-referrer")
        self.end_headers()
        self.wfile.write(body)


def run(args):
    if args[:1] == ["--"]:
        args = args[1:]
    if not args:
        sys.exit("Expected a command after run --")
    start = time.time()
    cmd = (
        redact(shlex.join(args))
        if os.environ.get("SPROUT_PRIVATE") != "1"
        else Path(args[0]).name
    )
    item = dict(type="command_execution", command=cmd)
    try:
        send(dict(type="item.started", item=item, at=start))
    except OSError:
        sys.exit("Start sprout.py serve first. Command was not run.")
    try:
        code = subprocess.call(args)
    except KeyboardInterrupt:
        code = 130
    except OSError as e:
        print(e, file=sys.stderr)
        code = 127
    if code < 0:
        code = 128 - code
    item.update(exit_code=code, status="failed" if code else "completed")
    try:
        send(
            dict(
                type="item.completed", item=item, ms=round((time.time() - start) * 1000)
            )
        )
    except OSError:
        pass
    sys.exit(code)


if __name__ == "__main__":
    op = sys.argv[1] if len(sys.argv) > 1 else "pipe"
    if op == "notify":
        cmd = redact(sys.stdin.read(1024))
        code = int(sys.argv[2]) if len(sys.argv) > 2 else None
        item = dict(type="command_execution", command=cmd, exit_code=code)
        send(
            dict(
                type="item.started" if code is None else "item.completed",
                item=item,
                at=time.time(),
            )
        )
        sys.exit()
    if op == "run":
        run(sys.argv[2:])
    if op == "feed":
        feed(send)
        sys.exit()
    if op not in ("pipe", "serve", "--no-open"):
        sys.exit("Use serve, run -- COMMAND, feed or pipe")
    if op == "serve":
        sock = socket.socket(socket.AF_UNIX)
        if os.path.exists(address):
            try:
                with socket.socket(socket.AF_UNIX) as probe:
                    probe.connect(address)
            except ConnectionRefusedError:
                os.unlink(address)
            else:
                sys.exit("Sprout is already running.")
        sock.bind(address)
        sock.listen(32)
        threading.Thread(target=listen, args=(sock,), daemon=True).start()
    else:
        threading.Thread(target=feed, args=(add,), daemon=True).start()
    server = ThreadingHTTPServer(("127.0.0.1", 0), Viewer)
    host = "127.0.0.1:" + str(server.server_port)
    url = "http://" + host + root
    print(url, flush=True)
    if "--no-open" not in sys.argv:
        webbrowser.open(url)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()
        if op == "serve":
            os.unlink(address)
