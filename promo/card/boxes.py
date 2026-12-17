# Виставляє точний формат 54×54 мм (MediaBox/BleedBox) і лінію обрізу 50×50 (TrimBox).
# python3 boxes.py in.pdf out.pdf [--from-top]
import sys, pypdf
from pypdf.generic import RectangleObject
MM = 72 / 25.4
DOC, BLEED = 54 * MM, 2 * MM
src, dst = sys.argv[1], sys.argv[2]
r = pypdf.PdfReader(src); w = pypdf.PdfWriter()
for p in r.pages:
    mb = p.mediabox
    x0 = float(mb.left)
    # Chromium кладе контент від верхнього лівого кута, тож лишній запас знизу і справа
    y0 = float(mb.top) - DOC
    box = RectangleObject([x0, y0, x0 + DOC, y0 + DOC])
    p.mediabox = box; p.cropbox = box; p.bleedbox = box
    p.trimbox = RectangleObject([x0 + BLEED, y0 + BLEED, x0 + DOC - BLEED, y0 + DOC - BLEED])
    w.add_page(p)
w.write(dst)
