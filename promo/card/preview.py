# Превʼю з друкованого CMYK PDF: обрізаний формат, лице і зворот поруч; перевірка TAC і QR.
import subprocess, sys, tempfile, os, glob
from PIL import Image, ImageDraw, ImageFilter
import numpy as np
here = os.path.dirname(os.path.abspath(__file__))
pdf = glob.glob(os.path.join(here, 'out', 'DINA_VISUELLE_card_*_CMYK.pdf'))[0]
tmp = tempfile.mkdtemp()
subprocess.run(['gs', '-q', '-dSAFER', '-dBATCH', '-dNOPAUSE', '-sDEVICE=tiff32nc', '-r600', f'-sOutputFile={tmp}/p-%d.tif', pdf], check=True)
ims = []
for i in (1, 2):
    im = Image.open(f'{tmp}/p-{i}.tif'); a = np.asarray(im).astype(int)
    print('page', i, im.size, 'max TAC %', round(a.sum(2).max() / 2.55))
    ims.append(im.convert('RGB'))
try:
    import cv2
    q = cv2.resize(np.asarray(ims[1])[:, :, ::-1], None, fx=.2, fy=.2, interpolation=cv2.INTER_AREA)
    d = cv2.QRCodeDetector()
    print('QR:', d.detectAndDecode(q)[0] or d.detectAndDecode(255 - q)[0] + ' (inverted)')
except ImportError:
    pass
n = ims[0].size[0]; b = round(2 / 59 * n)
tr = [m.crop((b, b, n - b, n - b)).resize((900, 900), Image.LANCZOS) for m in ims]
W, H = 2160, 1300
bg = Image.new('RGB', (W, H), (34, 38, 44))
sh = Image.new('L', (W, H), 0); d = ImageDraw.Draw(sh)
for x in (150, 1110): d.rectangle((x + 20, 230, x + 920, 1150), fill=170)
bg.paste((0, 0, 0), (0, 0), sh.filter(ImageFilter.GaussianBlur(40)))
for k, x in enumerate((150, 1110)): bg.paste(tr[k], (x, 200))
bg.save(os.path.join(here, 'out', 'preview-front-back.jpg'), quality=92)
