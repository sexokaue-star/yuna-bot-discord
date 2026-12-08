# Gera os emojis animados da Yuna (GIF 128x128, fundo transparente).
# A base é o rosto da Yuna (avatar do bot) em círculo, com um selo
# animado no canto que dá o sentido de cada emoji.
# Uso: python3 scripts/gerar-emojis.py
import math
import os
from PIL import Image, ImageDraw, ImageFont, ImageOps

BASE = os.path.dirname(__file__)
OUT = os.path.join(BASE, '..', 'assets', 'emojis')
os.makedirs(OUT, exist_ok=True)
S = 128
C = S // 2

try:
    FONT_Z = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 26)
except OSError:
    FONT_Z = ImageFont.load_default()


def load_face():
    # Recorte focado no rosto da Yuna (cabelo + rosto), em círculo.
    im = Image.open(os.path.join(OUT, 'yuna-face.png')).convert('RGBA')
    im = im.crop((48, 15, 208, 175)).resize((112, 112), Image.LANCZOS)
    mask = Image.new('L', (112, 112), 0)
    ImageDraw.Draw(mask).ellipse([0, 0, 111, 111], fill=255)
    out = Image.new('RGBA', (112, 112), (0, 0, 0, 0))
    out.paste(im, (0, 0), mask)
    return out


FACE = load_face()
FACE_CINZA = ImageOps.grayscale(FACE).convert('RGBA')
alpha = FACE_CINZA.split()[3].point(lambda a: int(a * 0.75))
FACE_CINZA.putalpha(alpha)


def new_frame():
    img = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    return img, ImageDraw.Draw(img)


def save(name, frames, duration=90):
    path = os.path.join(OUT, name + '.gif')
    frames[0].save(path, save_all=True, append_images=frames[1:],
                   duration=duration, loop=0, transparency=0,
                   disposal=2, optimize=True)
    print(name, len(frames), 'frames ->', os.path.getsize(path), 'bytes')


def paste_face(img, face=FACE, dx=0, dy=0):
    x = (S - face.width) // 2 + dx
    y = (S - face.height) // 2 + dy
    img.paste(face, (x, y), face)


def badge(img, draw_fn, bx=96, by=96, r=24):
    d = ImageDraw.Draw(img)
    d.ellipse([bx - r, by - r, bx + r, by + r], fill=(255, 255, 255, 255),
              outline=(120, 120, 140, 255), width=3)
    draw_fn(d, bx, by, r)


def icone_paleta(d, bx, by, r):
    for (x, y, cor) in [(bx - 6, by - 5, (255, 90, 90)), (bx + 5, by - 6, (90, 180, 255)),
                        (bx + 7, by + 5, (255, 210, 80)), (bx - 5, by + 6, (90, 220, 130))]:
        d.ellipse([x - 4, y - 4, x + 4, y + 4], fill=cor + (255,))


def icone_relogio(d, bx, by, r, ang=0):
    d.ellipse([bx - 12, by - 12, bx + 12, by + 12], fill=(255, 255, 255, 255),
              outline=(43, 45, 49, 255), width=2)
    a = math.radians(ang)
    d.line([bx, by, bx + 8 * math.sin(a), by - 8 * math.cos(a)],
           fill=(139, 92, 246, 255), width=2)
    d.line([bx, by, bx + 5 * math.sin(a - 1.4), by - 5 * math.cos(a - 1.4)],
           fill=(43, 45, 49, 255), width=2)


def icone_frasco(d, bx, by, r):
    d.polygon([(bx - 3, by - 11), (bx + 3, by - 11), (bx + 11, by + 10),
               (bx - 11, by + 10)], fill=(255, 255, 255, 255),
              outline=(120, 120, 140, 255))
    d.polygon([(bx - 2, by - 2), (bx + 2, by - 2), (bx + 8, by + 8),
               (bx - 8, by + 8)], fill=(139, 92, 246, 255))
    d.rectangle([bx - 5, by - 14, bx + 5, by - 11], fill=(139, 92, 246, 255))


def status_on():
    frames = []
    for i in range(12):
        t = i / 12
        img, d = new_frame()
        r = 56 + 3 * math.sin(t * math.pi * 2)
        glow = 70 + int(60 * math.sin(t * math.pi * 2))
        d.ellipse([C - r - 4, C - r - 4, C + r + 4, C + r + 4],
                  outline=(34, 197, 94, glow), width=5)
        paste_face(img)
        d.ellipse([C - 58, C - 58, C + 58, C + 58],
                  outline=(34, 197, 94, 255), width=4)
        frames.append(img)
    return frames


def status_off():
    frames = []
    for i in range(12):
        t = i / 12
        img, d = new_frame()
        paste_face(img, FACE_CINZA)
        d.ellipse([C - 58, C - 58, C + 58, C + 58],
                  outline=(239, 68, 68, 255), width=4)
        for j in range(3):
            ph = (t + j / 3) % 1
            y = 30 - int(ph * 26)
            x = 96 + j * 4 - int(ph * 6)
            a = int(230 * (1 - ph))
            camada = Image.new('RGBA', (S, S), (0, 0, 0, 0))
            cd = ImageDraw.Draw(camada)
            cd.text((x, y), 'Z', font=FONT_Z, fill=(120, 120, 160, a))
            img.paste(camada, (0, 0), camada)
        frames.append(img)
    return frames


def com_selo(animar_selo, face_anim=None, n=10):
    frames = []
    for i in range(n):
        t = i / n
        img, d = new_frame()
        if face_anim:
            img = face_anim(img, t)
        else:
            paste_face(img)
        badge(img, lambda dd, bx, by, r: animar_selo(dd, bx, by, r, t))
        frames.append(img)
    return frames


def canal():
    def selo(d, bx, by, r, t):
        brilho = 150 + int(80 * math.sin(t * math.pi * 2))
        d.rounded_rectangle([bx - 13, by - 10, bx + 13, by + 8], radius=4,
                            fill=(43, 45, 49, 255))
        d.rounded_rectangle([bx - 10, by - 7, bx + 10, by + 2], radius=3,
                            fill=(80, brilho, 255, 255))
        d.rectangle([bx - 6, by + 8, bx - 3, by + 12], fill=(43, 45, 49, 255))
        d.rectangle([bx + 3, by + 8, bx + 6, by + 12], fill=(43, 45, 49, 255))
    return com_selo(selo)


def msg():
    def selo(d, bx, by, r, t):
        dy = int(3 * math.sin(t * math.pi * 2))
        d.ellipse([bx - r, by - r + dy, bx + r, by + r + dy],
                  fill=(255, 255, 255, 255), outline=(120, 120, 140, 255), width=3)
        d.rounded_rectangle([bx - 13, by - 11 + dy, bx + 13, by + 7 + dy], radius=6,
                            fill=(139, 92, 246, 255))
        d.polygon([(bx - 7, by + 6 + dy), (bx - 11, by + 14 + dy), (bx + 1, by + 6 + dy)],
                  fill=(139, 92, 246, 255))
        for x in (bx - 7, bx, bx + 7):
            d.ellipse([x - 2, by - 4 + dy, x + 2, by + dy], fill=(255, 255, 255, 255))
    return com_selo(selo)


def formato():
    def face_anim(img, t):
        rot = 5 * math.sin(t * math.pi * 2)
        base = Image.new('RGBA', (S, S), (0, 0, 0, 0))
        paste_face(base)
        base = base.rotate(rot, resample=Image.BICUBIC, center=(C, C))
        img.paste(base, (0, 0), base)
        return img
    return com_selo(lambda d, bx, by, r, t: icone_paleta(d, bx, by, r), face_anim, n=12)


def apagar():
    def selo(d, bx, by, r, t):
        icone_relogio(d, bx, by, r, ang=t * 360)
    return com_selo(selo, n=12)


def toggle():
    def selo(d, bx, by, r, t):
        f = 0.5 + 0.5 * math.sin(t * math.pi * 2)
        rr = r + int(3 * f)
        cor = (139 + int(70 * f), 92 + int(90 * f), 246)
        d.ellipse([bx - rr, by - rr, bx + rr, by + rr],
                  outline=cor, width=4)
        d.ellipse([bx - r, by - r, bx + r, by + r],
                  outline=(120, 120, 140, 255), width=3)
        d.arc([bx - 10, by - 10, bx + 10, by + 10], start=45, end=315,
              fill=cor, width=4)
        d.line([bx, by - 11, bx, by + 1], fill=cor, width=4)
    return com_selo(selo, n=12)


def testar():
    def selo(d, bx, by, r, t):
        icone_frasco(d, bx, by, r)
        for j in range(2):
            ph = (t + j / 2) % 1
            y = by + 6 - int(ph * 8)
            x = bx - 3 + j * 6
            d.ellipse([x - 1, y - 1, x + 1, y + 1], fill=(255, 255, 255, 220))
    return com_selo(selo, n=12)


def coracao():
    def selo(d, bx, by, r, t):
        s = 1 + 0.28 * math.sin(t * math.pi * 2)
        d.ellipse([bx - 10 * s, by - 8 * s, bx - 1 * s, by + 1 * s],
                  fill=(236, 72, 153, 255))
        d.ellipse([bx + 1 * s, by - 8 * s, bx + 10 * s, by + 1 * s],
                  fill=(236, 72, 153, 255))
        d.polygon([(bx - 9 * s, by - 2), (bx + 9 * s, by - 2), (bx, by + 11 * s)],
                  fill=(236, 72, 153, 255))
    return com_selo(selo, n=12)


def loading():
    frames = []
    for i in range(12):
        t = i / 12
        img, d = new_frame()
        paste_face(img)
        d.arc([C - 60, C - 60, C + 60, C + 60], start=t * 360,
              end=t * 360 + 250, fill=(139, 92, 246, 255), width=5)
        frames.append(img)
    return frames


save('yuna_status_on', status_on())
save('yuna_status_off', status_off())
save('yuna_canal', canal())
save('yuna_msg', msg())
save('yuna_formato', formato())
save('yuna_apagar', apagar())
save('yuna_toggle', toggle())
save('yuna_testar', testar())
save('yuna_coracao', coracao())
save('yuna_loading', loading())
print('feito!')
