"""The fake ParcelCo rate API (provided, read-only).

A real HTTP server on a local port picked when it is first used, so the carrier
client makes real HTTP calls over real TCP connections. The mode decides how it
behaves:

- healthy: answers 200 with a rate in about 20 ms.
- slow: a busy day; answers 200 after 450 ms.
- hanging: accepts the connection, reads the request and never answers (the fake
  drops the connection after 2 s so the tests finish; the real carrier hung for
  minutes).
- failing: answers 503 Service Unavailable at once.
- unreachable: the carrier's address stops completing TCP connections (a
  listening socket whose accept queue is full: the connect hangs).

The rate is 6.25 + 2.75 per kg + 0.50 x the first digit of the ZIP code.
"""
import re
import socket
import threading
import time
from decimal import Decimal

MODES = ("healthy", "slow", "hanging", "failing", "unreachable")

_lock = threading.Lock()
_state = {"mode": "healthy", "requests": 0, "server": None, "unreachable": None, "fillers": []}


def rate(zip_code, weight_kg):
    """The carrier's rate for a parcel."""
    return Decimal("6.25") + Decimal("2.75") * weight_kg + Decimal("0.50") * int(zip_code[0])


def mode():
    return _state["mode"]


def set_mode(new_mode):
    if new_mode not in MODES:
        raise ValueError(new_mode)
    _state["mode"] = new_mode
    print(f"[carrier] mode is now {new_mode}", flush=True)


def request_count():
    """How many rate requests the carrier has received so far."""
    with _lock:
        return _state["requests"]


def rate_address(zip_code, weight_kg):
    """(host, port, path) of a rate request. In unreachable mode the port never accepts connections."""
    _start()
    sock = _state["unreachable"] if _state["mode"] == "unreachable" else _state["server"]
    return "127.0.0.1", sock.getsockname()[1], f"/rates?zip={zip_code}&weightKg={weight_kg}"


def _start():
    with _lock:
        if _state["server"] is not None:
            return
        server = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
        server.bind(("127.0.0.1", 0))
        server.listen(50)
        # A listening socket that never accepts, with its accept queue filled up: Linux
        # then drops new connection attempts, so a connect waits until it times out.
        unreachable = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
        unreachable.bind(("127.0.0.1", 0))
        unreachable.listen(0)
        for _ in range(4):
            filler = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
            filler.setblocking(False)
            try:
                filler.connect(unreachable.getsockname())
            except BlockingIOError:
                pass
            _state["fillers"].append(filler)
        _state["server"] = server
        _state["unreachable"] = unreachable
        threading.Thread(target=_accept_loop, args=(server,), daemon=True, name="fake-carrier").start()
        print(f"[carrier] fake carrier listening on 127.0.0.1:{server.getsockname()[1]}", flush=True)


def _accept_loop(server):
    while True:
        try:
            conn, _ = server.accept()
        except OSError:
            return
        threading.Thread(target=_handle, args=(conn,), daemon=True).start()


def _handle(conn):
    with conn:
        try:
            conn.settimeout(5)
            head = b""
            while b"\r\n\r\n" not in head:
                chunk = conn.recv(4096)
                if not chunk or len(head) > 16384:
                    return
                head += chunk
            request_line = head.split(b"\r\n", 1)[0].decode("latin-1")
            with _lock:
                _state["requests"] += 1
            now = _state["mode"]
            print(f"[carrier] {request_line} -> mode {now}", flush=True)
            if now == "healthy":
                time.sleep(0.02)
                _respond(conn, 200, _rate_body(request_line))
            elif now == "slow":
                time.sleep(0.45)
                _respond(conn, 200, _rate_body(request_line))
            elif now == "failing":
                _respond(conn, 503, '{"error":"Service Unavailable"}')
            else:  # hanging (or unreachable, for a client that kept an old address)
                time.sleep(2)
        except OSError:
            pass  # the client gave up and closed the connection


def _rate_body(request_line):
    zip_match = re.search(r"zip=(\d{5})", request_line)
    weight_match = re.search(r"weightKg=(\d+)", request_line)
    if not zip_match or not weight_match:
        return '{"error":"zip and weightKg are required"}'
    amount = rate(zip_match.group(1), int(weight_match.group(1)))
    return f'{{"carrier":"ParcelCo","currency":"USD","amount":{amount}}}'


def _respond(conn, status, body):
    data = body.encode()
    reason = "OK" if status == 200 else "Service Unavailable"
    head = (
        f"HTTP/1.1 {status} {reason}\r\nContent-Type: application/json\r\n"
        f"Content-Length: {len(data)}\r\nConnection: close\r\n\r\n"
    )
    conn.sendall(head.encode() + data)
