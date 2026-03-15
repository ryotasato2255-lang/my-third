#!/usr/bin/env python3
"""Simple PNG icon generator for the Chrome extension."""

import struct
import zlib
import os

def create_png(width, height, pixels):
    """Create a minimal PNG file from raw RGBA pixel data."""
    def chunk(name, data):
        c = name + data
        return struct.pack('>I', len(data)) + c + struct.pack('>I', zlib.crc32(c) & 0xffffffff)

    # IHDR
    ihdr = struct.pack('>IIBBBBB', width, height, 8, 2, 0, 0, 0)

    # IDAT - raw image data with filter byte
    raw = b''
    for y in range(height):
        raw += b'\x00'  # filter type None
        for x in range(width):
            r, g, b = pixels[y][x]
            raw += bytes([r, g, b])

    compressed = zlib.compress(raw)

    png = b'\x89PNG\r\n\x1a\n'
    png += chunk(b'IHDR', ihdr)
    png += chunk(b'IDAT', compressed)
    png += chunk(b'IEND', b'')
    return png

def draw_icon(size):
    """Draw a simple YouTube-style icon with JA/EN labels."""
    pixels = [[(15, 15, 15)] * size for _ in range(size)]

    # Red background with rounded corners effect
    margin = max(1, size // 16)
    for y in range(margin, size - margin):
        for x in range(margin, size - margin):
            pixels[y][x] = (204, 0, 0)  # YouTube red

    # White play triangle
    center_x = size // 2
    center_y = size // 2
    tri_size = size // 4

    for y in range(center_y - tri_size, center_y + tri_size):
        dy = y - (center_y - tri_size)
        total = 2 * tri_size
        width_at_y = int(tri_size * dy / total * 1.5)
        for x in range(center_x - tri_size // 2, center_x - tri_size // 2 + width_at_y):
            if 0 <= y < size and 0 <= x < size:
                pixels[y][x] = (255, 255, 255)

    # Bottom badges (JA in red, EN in blue) for larger icons
    if size >= 48:
        badge_h = max(4, size // 8)
        badge_y = size - margin - badge_h - 1
        badge_w = size // 4

        # JA badge
        ja_x = margin + 1
        for y in range(badge_y, badge_y + badge_h):
            for x in range(ja_x, ja_x + badge_w):
                if 0 <= y < size and 0 <= x < size:
                    pixels[y][x] = (229, 57, 53)

        # EN badge
        en_x = ja_x + badge_w + 2
        for y in range(badge_y, badge_y + badge_h):
            for x in range(en_x, en_x + badge_w):
                if 0 <= y < size and 0 <= x < size:
                    pixels[y][x] = (30, 136, 229)

    return pixels

icons_dir = os.path.join(os.path.dirname(__file__), 'icons')
os.makedirs(icons_dir, exist_ok=True)

for size in [16, 48, 128]:
    pixels = draw_icon(size)
    png_data = create_png(size, size, pixels)
    path = os.path.join(icons_dir, f'icon{size}.png')
    with open(path, 'wb') as f:
        f.write(png_data)
    print(f'Created: {path} ({size}x{size})')

print('Done!')
