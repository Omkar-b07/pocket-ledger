"""Render the extension icons (icons/icon{16,32,48,128}.png) with no dependencies.

Usage: python tools/make-icons.py
The design is a rounded green square with a white rising line chart.
"""
import math
import os
import struct
import zlib

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "icons")
SIZES = [16, 32, 48, 128]
SS = 4  # supersampling factor per axis

TOP = (16, 185, 129)     # #10b981
BOTTOM = (4, 120, 87)    # #047857
WHITE = (255, 255, 255)
LINE = [(0.20, 0.70), (0.40, 0.50), (0.55, 0.62), (0.80, 0.34)]


def in_round_rect(x, y, r):
    cx = min(max(x, r), 1 - r)
    cy = min(max(y, r), 1 - r)
    return (x - cx) ** 2 + (y - cy) ** 2 <= r * r


def seg_dist(px, py, a, b):
    ax, ay = a
    bx, by = b
    dx, dy = bx - ax, by - ay
    t = max(0.0, min(1.0, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)))
    return math.hypot(px - (ax + t * dx), py - (ay + t * dy))


def render(size):
    stroke = 0.085 if size >= 48 else 0.11
    dot_r = 0.075 if size >= 48 else 0.09
    rows = []
    for j in range(size):
        row = bytearray()
        for i in range(size):
            acc = [0.0, 0.0, 0.0, 0.0]
            for sj in range(SS):
                for si in range(SS):
                    x = (i + (si + 0.5) / SS) / size
                    y = (j + (sj + 0.5) / SS) / size
                    if not in_round_rect(x, y, 0.22):
                        continue
                    t = y
                    col = tuple(TOP[k] * (1 - t) + BOTTOM[k] * t for k in range(3))
                    d = min(seg_dist(x, y, LINE[k], LINE[k + 1]) for k in range(len(LINE) - 1))
                    ex, ey = LINE[-1]
                    if d <= stroke / 2 or math.hypot(x - ex, y - ey) <= dot_r:
                        col = WHITE
                    acc[0] += col[0]
                    acc[1] += col[1]
                    acc[2] += col[2]
                    acc[3] += 255
            n = SS * SS
            a = acc[3] / n
            if a > 0:
                row += bytes([round(acc[0] / (acc[3] / 255)), round(acc[1] / (acc[3] / 255)), round(acc[2] / (acc[3] / 255)), round(a)])
            else:
                row += bytes([0, 0, 0, 0])
        rows.append(bytes(row))
    return rows


def write_png(path, size, rows):
    raw = b"".join(b"\x00" + r for r in rows)

    def chunk(tag, data):
        return struct.pack(">I", len(data)) + tag + data + struct.pack(">I", zlib.crc32(tag + data) & 0xFFFFFFFF)

    png = b"\x89PNG\r\n\x1a\n"
    png += chunk(b"IHDR", struct.pack(">IIBBBBB", size, size, 8, 6, 0, 0, 0))
    png += chunk(b"IDAT", zlib.compress(raw, 9))
    png += chunk(b"IEND", b"")
    with open(path, "wb") as f:
        f.write(png)


if __name__ == "__main__":
    os.makedirs(ROOT, exist_ok=True)
    for s in SIZES:
        write_png(os.path.join(ROOT, f"icon{s}.png"), s, render(s))
        print(f"icons/icon{s}.png")
