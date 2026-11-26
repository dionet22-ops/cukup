"""Generate original PWA icons (solid PNGs, stdlib only): python scripts/make_icons.py"""

import struct
import zlib
from pathlib import Path

OUT = Path(__file__).resolve().parent.parent / "frontend" / "public" / "icons"
BG = (10, 10, 12)  # island black
FG = (232, 68, 42)  # brand coral


def png(size: int, safe: float) -> bytes:
    """Black square with a coral disc; `safe` is the disc diameter as a fraction of size."""
    r2 = (size * safe / 2) ** 2
    c = (size - 1) / 2
    rows = bytearray()
    for y in range(size):
        rows.append(0)
        for x in range(size):
            inside = (x - c) ** 2 + (y - c) ** 2 <= r2
            rows.extend(FG if inside else BG)

    def chunk(tag: bytes, data: bytes) -> bytes:
        body = tag + data
        return struct.pack(">I", len(data)) + body + struct.pack(">I", zlib.crc32(body))

    header = struct.pack(">IIBBBBB", size, size, 8, 2, 0, 0, 0)
    return b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", header) + chunk(b"IDAT", zlib.compress(bytes(rows), 9)) + chunk(b"IEND", b"")


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    (OUT / "icon-192.png").write_bytes(png(192, 0.6))
    (OUT / "icon-512.png").write_bytes(png(512, 0.6))
    (OUT / "icon-maskable-512.png").write_bytes(png(512, 0.5))


if __name__ == "__main__":
    main()
