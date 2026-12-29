"""Zero-dependency PNG generator for Poohp PWA icons (180, 192, 512)."""
import os
import struct
import zlib

OUT_DIR = os.path.join(os.path.dirname(os.path.dirname(__file__)), "public")


def write_png(path: str, width: int, height: int, rgba: bytearray) -> None:
    def chunk(tag: bytes, data: bytes) -> bytes:
        crc = zlib.crc32(tag + data) & 0xFFFFFFFF
        return struct.pack(">I", len(data)) + tag + data + struct.pack(">I", crc)

    raw = bytearray()
    stride = width * 4
    for y in range(height):
        raw.append(0)
        raw.extend(rgba[y * stride : (y + 1) * stride])

    ihdr = struct.pack(">IIBBBBB", width, height, 8, 6, 0, 0, 0)
    png = (
        b"\x89PNG\r\n\x1a\n"
        + chunk(b"IHDR", ihdr)
        + chunk(b"IDAT", zlib.compress(bytes(raw), 9))
        + chunk(b"IEND", b"")
    )
    with open(path, "wb") as f:
        f.write(png)


def render_icon(size: int) -> bytearray:
    buf = bytearray(size * size * 4)
    bg = (0x1D, 0x23, 0x2C, 255)
    terracotta = (0xD9, 0x4F, 0x2A, 255)
    cerulean = (0x2C, 0x7E, 0xC9, 255)
    ochre = (0xF0, 0xB4, 0x29, 255)
    cream = (0xFF, 0xF8, 0xEB, 255)

    for y in range(size):
        ny = y / size
        for x in range(size):
            nx = x / size
            col = bg
            # Stepped ceramic blocks motif
            if 0.16 <= nx <= 0.84 and 0.64 <= ny <= 0.84:
                col = terracotta
            elif 0.28 <= nx <= 0.84 and 0.44 <= ny <= 0.64:
                col = cerulean
            elif 0.44 <= nx <= 0.84 and 0.24 <= ny <= 0.44:
                col = ochre
            # Warm cream kiln-lantern glow dot at top-right step
            dx = nx - 0.64
            dy = ny - 0.17
            if dx * dx + dy * dy <= 0.065 * 0.065:
                col = cream

            idx = (y * size + x) * 4
            buf[idx : idx + 4] = bytes(col)
    return buf


def main() -> None:
    os.makedirs(OUT_DIR, exist_ok=True)
    for name, sz in [
        ("apple-touch-icon.png", 180),
        ("icon-192.png", 192),
        ("icon-512.png", 512),
    ]:
        write_png(os.path.join(OUT_DIR, name), sz, sz, render_icon(sz))
        print(f"Wrote public/{name} ({sz}x{sz})")


if __name__ == "__main__":
    main()
