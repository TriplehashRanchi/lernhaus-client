#!/usr/bin/env python3
"""Wraps REAL app screenshots (taken on an iPhone from TestFlight) into App Store screenshots:
brand-blue background, a caption on top, the phone screen with rounded corners below.
Output is 1179x2556 (an accepted size for the 6.1"/6.3" iPhone slot).

Usage: python3 make_screenshots.py <folder with raw screenshots> <output folder> [caption 1] [caption 2] ...
Raw screenshots are used in file-name order. Captions default to the list below."""
import sys, os
from PIL import Image, ImageDraw, ImageFont

W, H = 1179, 2556
TOP, BOTTOM = (1, 43, 151), (1, 15, 58)      # #012b97 -> #010f3a (brand)
GOLD = (255, 200, 60)
DEFAULT = ["Learn Vedic sciences, anytime", "Structured video courses", "Quizzes and certificates",
           "Chat with your teacher", "Join live workshops", "Track your progress"]
FONT = next((p for p in ["/System/Library/Fonts/Helvetica.ttc", "/System/Library/Fonts/SFNS.ttf",
                         "/Library/Fonts/Arial.ttf"] if os.path.exists(p)), None)

def font(size):
    return ImageFont.truetype(FONT, size) if FONT else ImageFont.load_default()

def wrap(draw, text, f, width):
    lines, cur = [], ""
    for w in text.split():
        t = (cur + " " + w).strip()
        if draw.textlength(t, font=f) <= width: cur = t
        else: lines.append(cur); cur = w
    return lines + [cur]

def make(src, caption, dst):
    bg = Image.new("RGB", (W, H), TOP)
    px = ImageDraw.Draw(bg)
    for y in range(H):                                   # vertical gradient
        t = y / H
        px.line([(0, y), (W, y)], fill=tuple(int(TOP[i] + (BOTTOM[i] - TOP[i]) * t) for i in range(3)))
    f = font(88)
    lines = wrap(px, caption, f, W - 160)
    y = 150
    for ln in lines:
        px.text(((W - px.textlength(ln, font=f)) / 2, y), ln, font=f, fill="white"); y += 110
    px.rectangle([(W // 2 - 70, y + 20), (W // 2 + 70, y + 30)], fill=GOLD)
    shot = Image.open(src).convert("RGB")
    tw = 960; th = int(shot.height * tw / shot.width)
    shot = shot.resize((tw, th), Image.LANCZOS)
    top = y + 110
    mask = Image.new("L", (tw, th), 0)
    ImageDraw.Draw(mask).rounded_rectangle([0, 0, tw, th], radius=70, fill=255)
    x = (W - tw) // 2
    ImageDraw.Draw(bg).rounded_rectangle([x - 10, top - 10, x + tw + 10, top + th + 10], radius=80, fill=(255, 255, 255))
    bg.paste(shot, (x, top), mask)                       # runs off the bottom edge on purpose
    bg.save(dst, "PNG")

if __name__ == "__main__":
    if len(sys.argv) < 3: sys.exit(__doc__)
    src_dir, out_dir, caps = sys.argv[1], sys.argv[2], (sys.argv[3:] or DEFAULT)
    os.makedirs(out_dir, exist_ok=True)
    files = sorted(f for f in os.listdir(src_dir) if f.lower().endswith((".png", ".jpg", ".jpeg")))
    for i, name in enumerate(files[:10]):
        out = os.path.join(out_dir, f"{i + 1:02d}.png")
        make(os.path.join(src_dir, name), caps[i % len(caps)], out); print(out)
