#!/usr/bin/env python3
"""Gera icon-192.png e icon-512.png a partir da identidade do Mutirão.

Opcional: o app já funciona só com icon.svg (é ele que o manifest
referencia). Os PNGs só melhoram o banner de instalação no Android.
Requer Pillow: pip install pillow

    python3 scripts/gen-icons.py
"""
from PIL import Image, ImageDraw, ImageFont
import os

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "..", "client", "public")
FONT = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"

for size in (192, 512):
    img = Image.new("RGB", (size, size), "#0E7A5F")
    d = ImageDraw.Draw(img)
    try:
        font = ImageFont.truetype(FONT, int(size * 0.62))
    except OSError:
        font = ImageFont.load_default()
    txt = "M"
    bb = d.textbbox((0, 0), txt, font=font)
    w, h = bb[2] - bb[0], bb[3] - bb[1]
    d.text(((size - w) / 2 - bb[0], (size - h) / 2 - bb[1]), txt, font=font, fill="white")
    d.rectangle([0, size - int(size * 0.12), size, size], fill="#0B3D36")
    img.save(os.path.join(OUT, f"icon-{size}.png"))
    print(f"icon-{size}.png gerado")
