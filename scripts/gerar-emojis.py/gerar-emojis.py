# Gera os emojis animados da Yuna (GIF 128x128, fundo transparente).
# Cada emoji tem o SENTIDO do que ele representa, no estilo da Yuna (roxo).
# Nenhum usa o rosto dela — só ícones normais, grandes e legíveis.
# Uso: python3 scripts/gerar-emojis.py
import math
import os
from PIL import Image, ImageDraw

BASE = os.path.dirname(__file__)
OUT = os.path.join(BASE, '..', 'assets', 'emojis')
os.makedirs(OUT, exist_ok=True)
S = 128
C = S // 2
ROXO = (139, 92, 246)
ESCURO = (43, 45, 49)


def new_frame():
    img = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    return img, ImageDraw.Draw(img)


def save(name, frames, duration=90):
    path = os.path.join(OUT, name + '.gif')
    frames[0].save(path, save_all=True, append_images=frames[1:],
                   duration=duration, loop=0, transparency=0,
                   disposal=2, optimize=True)
    print(name, len(frames), 'frames ->', os.path.getsize(path), 'bytes')


def status_on():
    # "Certo" verde, sem fundo nenhum, pulsando
    frames = []
    for i in range(12):
        t = i / 12
        s = 1 + 0.12 * math.sin(t * math.pi * 2)
        img, d = new_frame()
        pts = [(28, 66), (54, 92), (102, 34)]
        pts = [(C + (x - C) * s, C + (y - C) * s) for (x, y) in pts]
        d.line([pts[0], pts[1]], fill=(34, 197, 94, 255), width=int(16 * s))
        d.line([pts[1], pts[2]], fill=(34, 197, 94, 255), width=int(16 * s))
        frames.append(img)
    return frames


def status_off():
    # "X" vermelho, sem fundo nenhum, pulsando
    frames = []
    for i in range(12):
        t = i / 12
        s = 1 + 0.12 * math.sin(t * math.pi * 2)
        img, d = new_frame()
        p1 = (C + (36 - C) * s, C + (36 - C) * s)
        p2 = (C + (92 - C) * s, C + (92 - C) * s)
        p3 = (C + (36 - C) * s, C + (92 - C) * s)
        p4 = (C + (92 - C) * s, C + (36 - C) * s)
        d.line([p1, p2], fill=(239, 68, 68, 255), width=int(16 * s))
        d.line([p3, p4], fill=(239, 68, 68, 255), width=int(16 * s))
        frames.append(img)
    return frames


def loading():
    # Arco roxo girando (carregando)
    frames = []
    for i in range(12):
        t = i / 12
        img, d = new_frame()
        d.arc([C - 48, C - 48, C + 48, C + 48], start=t * 360,
              end=t * 360 + 270, fill=ROXO + (255,), width=14)
        d.ellipse([C - 8, C - 8, C + 8, C + 8], fill=ROXO + (255,))
        frames.append(img)
    return frames


def canal():
    frames = []
    for i in range(10):
        t = i / 10
        img, d = new_frame()
        ang = 8 * math.sin(t * math.pi * 2)
        x2 = C + 30 * math.sin(math.radians(ang))
        x3 = C - 30 * math.sin(math.radians(ang))
        d.line([C, 32, x2, 6], fill=ESCURO + (255,), width=6)
        d.line([C, 32, x3, 6], fill=ESCURO + (255,), width=6)
        d.ellipse([x2 - 6, 0, x2 + 6, 12], fill=(255, 90, 90, 255))
        d.ellipse([x3 - 6, 0, x3 + 6, 12], fill=(255, 90, 90, 255))
        d.rounded_rectangle([8, 30, 120, 100], radius=14, fill=ESCURO + (255,))
        brilho = 150 + int(80 * math.sin(t * math.pi * 2))
        d.rounded_rectangle([16, 38, 112, 84], radius=10,
                            fill=(ROXO[0], brilho, 255, 255))
        d.line([16, 61, 112, 61], fill=(255, 255, 255, 90), width=4)
        d.rectangle([32, 100, 44, 112], fill=ESCURO + (255,))
        d.rectangle([84, 100, 96, 112], fill=ESCURO + (255,))
        frames.append(img)
    return frames


def msg():
    frames = []
    for i in range(10):
        t = i / 10
        img, d = new_frame()
        y0 = int(5 * math.sin(t * math.pi * 2))
        d.rounded_rectangle([12, 24 + y0, 116, 88 + y0], radius=22,
                            fill=ROXO + (255,))
        d.polygon([(34, 86 + y0), (26, 114 + y0), (58, 86 + y0)],
                  fill=ROXO + (255,))
        for j, x in enumerate((38, 64, 90)):
            dy = -8 if (i // 2 + j) % 3 == 0 else 0
            d.ellipse([x - 8, 48 + y0 + dy - 8, x + 8, 48 + y0 + dy + 8],
                      fill=(255, 255, 255, 255))
        frames.append(img)
    return frames


def formato():
    frames = []
    for i in range(12):
        t = i / 12
        img, d = new_frame()
        base = Image.new('RGBA', (S, S), (0, 0, 0, 0))
        bd = ImageDraw.Draw(base)
        bd.ellipse([10, 10, 118, 118], fill=(255, 255, 255, 255),
                   outline=ESCURO + (255,), width=4)
        for (x, y, cor) in [(46, 44, (255, 90, 90)), (84, 40, (90, 180, 255)),
                            (94, 76, (255, 210, 80)), (52, 84, (90, 220, 130))]:
            bd.ellipse([x - 14, y - 14, x + 14, y + 14], fill=cor + (255,))
        bd.ellipse([56, 92, 84, 120], fill=(230, 230, 240, 255),
                   outline=ESCURO + (255,), width=3)
        rot = 6 * math.sin(t * math.pi * 2)
        base = base.rotate(rot, resample=Image.BICUBIC, center=(C, C))
        img.paste(base, (0, 0), base)
        frames.append(img)
    return frames


def apagar():
    frames = []
    for i in range(12):
        t = i / 12
        img, d = new_frame()
        d.ellipse([12, 12, 116, 116], fill=(255, 255, 255, 255),
                  outline=ESCURO + (255,), width=6)
        for k in range(12):
            a = math.radians(k * 30)
            x1 = C + 40 * math.sin(a)
            y1 = C - 40 * math.cos(a)
            x2 = C + 47 * math.sin(a)
            y2 = C - 47 * math.cos(a)
            d.line([x1, y1, x2, y2], fill=ESCURO + (255,), width=4)
        a = t * math.pi * 2
        d.line([C, C, C + 34 * math.sin(a), C - 34 * math.cos(a)],
               fill=ROXO + (255,), width=6)
        d.line([C, C, C + 22 * math.sin(a - 1.2), C - 22 * math.cos(a - 1.2)],
               fill=ESCURO + (255,), width=6)
        d.ellipse([C - 6, C - 6, C + 6, C + 6], fill=ROXO + (255,))
        frames.append(img)
    return frames


def toggle():
    frames = []
    for i in range(12):
        t = i / 12
        img, d = new_frame()
        f = 0.5 + 0.5 * math.sin(t * math.pi * 2)
        cor = (ROXO[0] + int(60 * f), ROXO[1] + int(80 * f), 246)
        r = 46 + int(4 * f)
        d.ellipse([C - r, C - r, C + r, C + r], outline=cor + (255,), width=6)
        d.arc([C - 32, C - 32, C + 32, C + 32], start=45, end=315,
              fill=cor + (255,), width=12)
        d.line([C, 26, C, 64], fill=cor + (255,), width=12)
        d.ellipse([C - 6, 20, C + 6, 32], fill=cor + (255,))
        frames.append(img)
    return frames


def testar():
    frames = []
    for i in range(12):
        t = i / 12
        img, d = new_frame()
        d.rectangle([52, 12, 76, 54], fill=(255, 255, 255, 255),
                    outline=ESCURO + (255,), width=4)
        d.polygon([(52, 54), (76, 54), (108, 112), (20, 112)],
                  fill=(255, 255, 255, 255), outline=ESCURO + (255,))
        d.polygon([(54, 68), (74, 68), (98, 108), (30, 108)],
                  fill=ROXO + (255,))
        for j in range(3):
            ph = (t + j / 3) % 1
            y = 104 - int(ph * 34)
            x = 50 + 12 * j
            r = 5 - int(2 * ph)
            d.ellipse([x - r, y - r, x + r, y + r], fill=(255, 255, 255, 220))
        d.rectangle([48, 6, 80, 16], fill=ROXO + (255,))
        frames.append(img)
    return frames


def coracao():
    frames = []
    for i in range(12):
        t = i / 12
        s = 1 + 0.15 * math.sin(t * math.pi * 2)
        img, d = new_frame()
        base = Image.new('RGBA', (S, S), (0, 0, 0, 0))
        bd = ImageDraw.Draw(base)
        bd.ellipse([24, 30, 64, 70], fill=(236, 72, 153, 255))
        bd.ellipse([64, 30, 104, 70], fill=(236, 72, 153, 255))
        bd.polygon([(26, 52), (102, 52), (64, 110)], fill=(236, 72, 153, 255))
        base = base.resize((int(S * s), int(S * s)), Image.LANCZOS)
        off = (S - base.width) // 2
        img.paste(base, (off, off), base)
        frames.append(img)
    return frames


def load_font(size):
    try:
        from PIL import ImageFont
        return ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', size)
    except Exception:
        from PIL import ImageFont
        return ImageFont.load_default()


def star_points(cx, cy, r_out, r_in, n=5, rot=-90):
    pts = []
    for i in range(n * 2):
        r = r_out if i % 2 == 0 else r_in
        a = math.radians(rot + i * 180 / n)
        pts.append((cx + r * math.cos(a), cy + r * math.sin(a)))
    return pts


def ola():
    # Mãozinha amarela acenando
    frames = []
    for i in range(10):
        t = i / 10
        ang = 10 * math.sin(t * math.pi * 2)
        base = Image.new('RGBA', (S, S), (0, 0, 0, 0))
        bd = ImageDraw.Draw(base)
        for j, x in enumerate((38, 54, 70, 86)):
            h = 34 if j in (1, 2) else 28
            bd.rounded_rectangle([x - 8, 18, x + 8, 18 + h], radius=8,
                                 fill=(255, 214, 90, 255), outline=(230, 180, 60, 255), width=2)
        bd.rounded_rectangle([30, 44, 98, 96], radius=16,
                             fill=(255, 214, 90, 255), outline=(230, 180, 60, 255), width=2)
        bd.rounded_rectangle([88, 56, 108, 72], radius=8,
                             fill=(255, 214, 90, 255), outline=(230, 180, 60, 255), width=2)
        base = base.rotate(ang, resample=Image.BICUBIC, center=(C, C))
        img, d = new_frame()
        img.paste(base, (0, 0), base)
        frames.append(img)
    return frames


def moeda():
    # Moeda dourada girando com um Y
    frames = []
    for i in range(12):
        t = i / 12
        w = abs(math.cos(t * math.pi * 2))
        img, d = new_frame()
        rx = int(46 * (0.25 + 0.75 * w))
        d.ellipse([C - rx, C - 46, C + rx, C + 46], fill=(245, 158, 11, 255),
                  outline=(180, 120, 10, 255), width=4)
        if w > 0.5:
            d.ellipse([C - int(rx * 0.6), C - 28, C + int(rx * 0.6), C + 28],
                      outline=(255, 220, 120, 255), width=4)
            f = load_font(int(34 * (0.25 + 0.75 * w)))
            d.text((C, C), 'Y', font=f, fill=(255, 255, 255, 255), anchor='mm')
        frames.append(img)
    return frames



def banco():
    # Prédio de banco roxo (frontão + colunas + base), com leve balanço
    frames = []
    for i in range(12):
        t = i / 12
        dy = 2 * math.sin(t * math.pi * 2)
        img, d = new_frame()
        y0 = 28 + dy
        d.polygon([(C, y0), (C - 44, y0 + 26), (C + 44, y0 + 26)], fill=ROXO + (255,))
        d.ellipse([C - 9, y0 + 8, C + 9, y0 + 26], fill=(245, 179, 1, 255))
        d.rectangle([C - 48, y0 + 26, C + 48, y0 + 36], fill=ROXO + (255,))
        for dx in [-36, -12, 12, 36]:
            d.rectangle([C + dx - 6, y0 + 42, C + dx + 6, y0 + 78], fill=ROXO + (255,))
        d.rectangle([C - 48, y0 + 78, C + 48, y0 + 88], fill=ROXO + (255,))
        d.rectangle([C - 54, y0 + 88, C + 54, y0 + 96], fill=ROXO + (255,))
        frames.append(img)
    return frames

def trofeu():
    frames = []
    for i in range(12):
        t = i / 12
        y0 = int(4 * math.sin(t * math.pi * 2))
        img, d = new_frame()
        d.arc([8, 24 + y0, 44, 60 + y0], start=90, end=270, fill=(245, 158, 11, 255), width=8)
        d.arc([84, 24 + y0, 120, 60 + y0], start=270, end=90, fill=(245, 158, 11, 255), width=8)
        d.rectangle([28, 14 + y0, 100, 34 + y0], fill=(245, 158, 11, 255))
        d.pieslice([28, 14 + y0, 100, 74 + y0], start=0, end=180, fill=(245, 158, 11, 255))
        d.rectangle([58, 72 + y0, 70, 96 + y0], fill=(245, 158, 11, 255))
        d.rounded_rectangle([38, 94 + y0, 90, 110 + y0], radius=6, fill=(180, 120, 10, 255))
        d.polygon(star_points(C, 44 + y0, 12, 5), fill=(255, 255, 255, 255))
        frames.append(img)
    return frames


def medalha(cor, numero):
    frames = []
    for i in range(12):
        t = i / 12
        y0 = int(4 * math.sin(t * math.pi * 2))
        img, d = new_frame()
        d.polygon([(44, 8), (58, 8), (64, 40), (50, 40)], fill=(239, 68, 68, 255))
        d.polygon([(84, 8), (70, 8), (64, 40), (78, 40)], fill=(220, 50, 50, 255))
        d.ellipse([C - 38, 34 + y0, C + 38, 110 + y0], fill=cor + (255,),
                  outline=(255, 255, 255, 255), width=4)
        f = load_font(44)
        d.text((C, 72 + y0), numero, font=f, fill=(255, 255, 255, 255), anchor='mm')
        frames.append(img)
    return frames


def presente():
    frames = []
    for i in range(10):
        t = i / 10
        y0 = int(4 * math.sin(t * math.pi * 2))
        img, d = new_frame()
        d.rounded_rectangle([26, 52 + y0, 102, 108 + y0], radius=8, fill=ROXO + (255,))
        d.rounded_rectangle([20, 38 + y0, 108, 56 + y0], radius=8, fill=(124, 78, 220, 255))
        d.rectangle([58, 38 + y0, 70, 108 + y0], fill=(255, 214, 90, 255))
        d.ellipse([40, 18 + y0, 60, 36 + y0], fill=(255, 214, 90, 255))
        d.ellipse([68, 18 + y0, 88, 36 + y0], fill=(255, 214, 90, 255))
        d.ellipse([58, 26 + y0, 70, 38 + y0], fill=(245, 158, 11, 255))
        frames.append(img)
    return frames


def festa():
    # Apito de festa com confetes voando
    frames = []
    for i in range(12):
        t = i / 12
        img, d = new_frame()
        d.polygon([(30, 110), (58, 60), (86, 110)], fill=(239, 68, 153, 255))
        d.polygon([(58, 60), (86, 110), (98, 100)], fill=(139, 92, 246, 255))
        cores = [(255, 210, 80), (90, 180, 255), (90, 220, 130), (255, 90, 90), (139, 92, 246)]
        for j in range(8):
            ph = (t + j / 8) % 1
            x = 58 + int((j - 3.5) * 14 * ph) + int(6 * math.sin(j * 2 + t * 6))
            y = 58 - int(ph * 48)
            d.ellipse([x - 4, y - 4, x + 4, y + 4], fill=cores[j % 5] + (255,))
        frames.append(img)
    return frames


def estrela():
    frames = []
    for i in range(12):
        t = i / 12
        s = 1 + 0.12 * math.sin(t * math.pi * 2)
        img, d = new_frame()
        pts = [(C + (x - C) * s, C + (y - C) * s) for (x, y) in star_points(C, C, 48, 20)]
        d.polygon(pts, fill=(255, 210, 80, 255), outline=(245, 158, 11, 255))
        frames.append(img)
    return frames


def escudo():
    frames = []
    for i in range(12):
        t = i / 12
        s = 1 + 0.08 * math.sin(t * math.pi * 2)
        img, d = new_frame()
        pts = [(C + (x - C) * s, C + (y - C) * s) for (x, y) in
               [(24, 20), (104, 20), (104, 62), (64, 112), (24, 62)]]
        d.polygon(pts, fill=ROXO + (255,), outline=(255, 255, 255, 255))
        d.line([C - 20, C, C - 6, C + 14], fill=(255, 255, 255, 255), width=8)
        d.line([C - 6, C + 14, C + 22, C - 14], fill=(255, 255, 255, 255), width=8)
        frames.append(img)
    return frames


def lista():
    # Prancheta com itens e bolinhas verdes
    frames = []
    for i in range(10):
        t = i / 10
        y0 = int(3 * math.sin(t * math.pi * 2))
        img, d = new_frame()
        d.rounded_rectangle([30, 16 + y0, 98, 112 + y0], radius=10,
                            fill=(255, 255, 255, 255), outline=ESCURO + (255,), width=4)
        d.rounded_rectangle([50, 8 + y0, 78, 24 + y0], radius=8, fill=ROXO + (255,))
        for y in (44, 64, 84):
            d.ellipse([42, y + y0 - 5, 52, y + y0 + 5], fill=(34, 197, 94, 255))
            d.line([60, y + y0, 88, y + y0], fill=ROXO + (255,), width=5)
        frames.append(img)
    return frames


def robo():
    frames = []
    for i in range(12):
        t = i / 12
        img, d = new_frame()
        d.line([C, 14, C, 28], fill=ESCURO + (255,), width=5)
        brilho = 255 if (i // 3) % 2 == 0 else 120
        d.ellipse([C - 6, 6, C + 6, 18], fill=(239, 68, 68, brilho))
        d.rounded_rectangle([26, 28, 102, 96], radius=18, fill=ROXO + (255,),
                            outline=(255, 255, 255, 255))
        d.ellipse([42, 50, 58, 66], fill=(255, 255, 255, 255))
        d.ellipse([70, 50, 86, 66], fill=(255, 255, 255, 255))
        d.arc([46, 70, 82, 92], start=20, end=160, fill=(255, 255, 255, 255), width=5)
        d.rectangle([18, 52, 26, 72], fill=(124, 78, 220, 255))
        d.rectangle([102, 52, 110, 72], fill=(124, 78, 220, 255))
        frames.append(img)
    return frames


def lampada():
    frames = []
    for i in range(12):
        t = i / 12
        g = 120 + int(100 * math.sin(t * math.pi * 2))
        img, d = new_frame()
        d.ellipse([C - 52, C - 56, C + 52, C + 48], outline=(255, 210, 80, g), width=4)
        d.ellipse([34, 20, 94, 84], fill=(255, 214, 90, 255),
                  outline=(245, 158, 11, 255), width=3)
        d.rectangle([52, 82, 76, 96], fill=ESCURO + (255,))
        d.rectangle([56, 96, 72, 108], fill=ESCURO + (255,))
        frames.append(img)
    return frames


def megafone():
    frames = []
    for i in range(10):
        t = i / 10
        img, d = new_frame()
        d.polygon([(28, 52), (28, 80), (58, 92), (58, 40)], fill=ROXO + (255,))
        d.polygon([(58, 40), (58, 92), (104, 108), (104, 24)], fill=(124, 78, 220, 255))
        d.rectangle([36, 80, 52, 104], fill=ESCURO + (255,))
        for j in range(2):
            r = 14 + j * 12 + int(6 * math.sin(t * math.pi * 2))
            d.arc([104 - r, 66 - r, 104 + r, 66 + r], start=300, end=60,
                  fill=(139, 92, 246, 200 - j * 70), width=5)
        frames.append(img)
    return frames


def grafico():
    frames = []
    for i in range(12):
        t = i / 12
        img, d = new_frame()
        d.rounded_rectangle([16, 20, 112, 112], radius=10,
                            fill=(255, 255, 255, 255), outline=ESCURO + (255,), width=3)
        for j, h in enumerate([30, 52, 74]):
            hh = h * (0.7 + 0.3 * math.sin(t * math.pi * 2 + j * 1.4))
            x = 30 + j * 26
            d.rectangle([x, 100 - hh, x + 16, 100],
                        fill=[(139, 92, 246), (90, 180, 255), (90, 220, 130)][j] + (255,))
        d.line([22, 100, 106, 100], fill=ESCURO + (255,), width=3)
        frames.append(img)
    return frames


def raquete():
    frames = []
    for i in range(12):
        t = i / 12
        img, d = new_frame()
        by = 30 + int(14 * abs(math.sin(t * math.pi * 2)))
        d.ellipse([88 - 9, by - 9, 88 + 9, by + 9], fill=(255, 255, 255, 255),
                  outline=(200, 200, 200, 255), width=2)
        base = Image.new('RGBA', (S, S), (0, 0, 0, 0))
        bd = ImageDraw.Draw(base)
        bd.ellipse([30, 46, 86, 102], fill=(239, 68, 68, 255),
                   outline=(180, 40, 40, 255), width=3)
        bd.rectangle([52, 96, 66, 122], fill=(150, 100, 60, 255))
        base = base.rotate(18 * math.sin(t * math.pi * 2), resample=Image.BICUBIC, center=(C, C))
        img.paste(base, (0, 0), base)
        frames.append(img)
    return frames


def martelo():
    frames = []
    for i in range(12):
        t = i / 12
        ang = 14 * math.sin(t * math.pi * 2)
        base = Image.new('RGBA', (S, S), (0, 0, 0, 0))
        bd = ImageDraw.Draw(base)
        bd.rounded_rectangle([58, 44, 72, 116], radius=6, fill=(150, 100, 60, 255))
        bd.rounded_rectangle([28, 16, 100, 48], radius=8, fill=ESCURO + (255,))
        base = base.rotate(ang, resample=Image.BICUBIC, center=(C, C))
        img, d = new_frame()
        img.paste(base, (0, 0), base)
        frames.append(img)
    return frames


def bota():
    frames = []
    for i in range(10):
        t = i / 10
        y0 = int(5 * math.sin(t * math.pi * 2))
        img, d = new_frame()
        d.polygon([(44, 16 + y0), (76, 16 + y0), (76, 78 + y0), (104, 78 + y0),
                   (104, 104 + y0), (30, 104 + y0), (30, 78 + y0), (44, 78 + y0)],
                  fill=(139, 92, 246, 255), outline=(255, 255, 255, 255))
        d.rectangle([30, 96 + y0, 104, 104 + y0], fill=(255, 255, 255, 255))
        frames.append(img)
    return frames


def vassoura():
    frames = []
    for i in range(12):
        t = i / 12
        ang = 8 * math.sin(t * math.pi * 2)
        base = Image.new('RGBA', (S, S), (0, 0, 0, 0))
        bd = ImageDraw.Draw(base)
        bd.line([64, 12, 64, 70], fill=(150, 100, 60, 255), width=8)
        bd.polygon([(56, 66), (72, 66), (96, 110), (32, 110)], fill=(245, 158, 11, 255))
        bd.line([40, 100, 88, 100], fill=(180, 120, 10, 255), width=3)
        base = base.rotate(ang, resample=Image.BICUBIC, center=(C, C))
        img, d = new_frame()
        img.paste(base, (0, 0), base)
        frames.append(img)
    return frames


def maleta():
    frames = []
    for i in range(10):
        t = i / 10
        y0 = int(3 * math.sin(t * math.pi * 2))
        img, d = new_frame()
        d.rounded_rectangle([22, 44 + y0, 106, 104 + y0], radius=10, fill=(139, 92, 246, 255))
        d.line([22, 66 + y0, 106, 66 + y0], fill=(255, 255, 255, 255), width=4)
        d.rounded_rectangle([50, 30 + y0, 78, 48 + y0], radius=6, outline=ESCURO + (255,), width=5)
        d.rectangle([58, 62 + y0, 70, 74 + y0], fill=(255, 214, 90, 255))
        frames.append(img)
    return frames


def controle():
    # Controle de videogame
    frames = []
    for i in range(12):
        t = i / 12
        img, d = new_frame()
        d.rounded_rectangle([18, 44, 110, 96], radius=20, fill=ESCURO + (255,))
        d.rectangle([36, 58, 48, 82], fill=(255, 255, 255, 255))
        d.rectangle([30, 64, 54, 76], fill=(255, 255, 255, 255))
        on = (i // 3) % 2 == 0
        d.ellipse([76, 58, 88, 70], fill=(90, 220, 130, 255) if on else (90, 180, 255, 255))
        d.ellipse([90, 68, 102, 80], fill=(255, 90, 90, 255) if on else (255, 210, 80, 255))
        frames.append(img)
    return frames


def sorriso():
    frames = []
    for i in range(12):
        t = i / 12
        s = 1 + 0.08 * math.sin(t * math.pi * 2)
        img, d = new_frame()
        r = int(46 * s)
        d.ellipse([C - r, C - r, C + r, C + r], fill=(255, 214, 90, 255),
                  outline=(245, 158, 11, 255), width=3)
        d.ellipse([C - 24, C - 16, C - 10, C - 2], fill=ESCURO + (255,))
        d.ellipse([C + 10, C - 16, C + 24, C - 2], fill=ESCURO + (255,))
        d.arc([C - 26, C - 6, C + 26, C + 34], start=20, end=160, fill=ESCURO + (255,), width=6)
        frames.append(img)
    return frames


def brilho():
    frames = []
    for i in range(12):
        t = i / 12
        s = 1 + 0.2 * math.sin(t * math.pi * 2)
        img, d = new_frame()
        pts = [(C + (x - C) * s, C + (y - C) * s) for (x, y) in star_points(C, C, 50, 14, n=4)]
        d.polygon(pts, fill=(255, 210, 80, 255))
        d.polygon(star_points(96, 32, 14, 5, n=4), fill=(139, 92, 246, 255))
        d.polygon(star_points(32, 96, 12, 4, n=4), fill=(90, 180, 255, 255))
        frames.append(img)
    return frames


def caixa():
    frames = []
    for i in range(10):
        t = i / 10
        y0 = int(4 * math.sin(t * math.pi * 2))
        img, d = new_frame()
        d.polygon([(24, 48 + y0), (64, 32 + y0), (104, 48 + y0), (64, 64 + y0)],
                  fill=(220, 160, 90, 255))
        d.polygon([(24, 48 + y0), (64, 64 + y0), (64, 104 + y0), (24, 104 + y0)],
                  fill=(200, 140, 70, 255))
        d.polygon([(104, 48 + y0), (64, 64 + y0), (64, 104 + y0), (104, 104 + y0)],
                  fill=(180, 120, 55, 255))
        frames.append(img)
    return frames


def quadro():
    frames = []
    for i in range(10):
        t = i / 10
        y0 = int(3 * math.sin(t * math.pi * 2))
        img, d = new_frame()
        d.rounded_rectangle([20, 24 + y0, 108, 104 + y0], radius=8,
                            fill=(255, 255, 255, 255), outline=ESCURO + (255,), width=4)
        d.rectangle([28, 32 + y0, 100, 96 + y0], fill=(139, 92, 246, 255))
        d.ellipse([82, 40 + y0, 94, 52 + y0], fill=(255, 210, 80, 255))
        d.polygon([(28, 96 + y0), (52, 62 + y0), (76, 96 + y0)], fill=(90, 220, 130, 255))
        d.polygon([(56, 96 + y0), (80, 68 + y0), (100, 96 + y0)], fill=(60, 180, 100, 255))
        frames.append(img)
    return frames


def alfinete():
    frames = []
    for i in range(10):
        t = i / 10
        y0 = int(4 * math.sin(t * math.pi * 2))
        img, d = new_frame()
        d.ellipse([C - 26, 18 + y0, C + 26, 70 + y0], fill=(239, 68, 68, 255),
                  outline=(180, 40, 40, 255), width=3)
        d.polygon([(C - 8, 66 + y0), (C + 8, 66 + y0), (C, 108 + y0)],
                  fill=(200, 200, 210, 255))
        frames.append(img)
    return frames


def numero(n):
    frames = []
    for i in range(10):
        t = i / 10
        s = 1 + 0.1 * math.sin(t * math.pi * 2)
        img, d = new_frame()
        r = int(46 * s)
        d.ellipse([C - r, C - r, C + r, C + r], fill=ROXO + (255,),
                  outline=(255, 255, 255, 255), width=4)
        f = load_font(52)
        d.text((C, C), n, font=f, fill=(255, 255, 255, 255), anchor='mm')
        frames.append(img)
    return frames


def calendario():
    # Calendário branco com topo roxo, balançando levemente
    frames = []
    for i in range(10):
        t = i / 10
        y0 = int(3 * math.sin(t * math.pi * 2))
        img, d = new_frame()
        d.rounded_rectangle([26, 30 + y0, 102, 104 + y0], radius=10,
                            fill=(255, 255, 255, 255), outline=ROXO + (255,), width=4)
        d.rounded_rectangle([26, 30 + y0, 102, 52 + y0], radius=10, fill=ROXO + (255,))
        d.rectangle([26, 44 + y0, 102, 52 + y0], fill=ROXO + (255,))
        d.line([44, 22 + y0, 44, 38 + y0], fill=(60, 60, 70, 255), width=6)
        d.line([84, 22 + y0, 84, 38 + y0], fill=(60, 60, 70, 255), width=6)
        for x in (40, 56, 72, 88):
            for y in (64, 80, 94):
                d.ellipse([x - 3, y + y0 - 3, x + 3, y + y0 + 3], fill=ROXO + (255,))
        frames.append(img)
    return frames


def mais():
    # Sinal de mais verde, pulsando (ganho)
    frames = []
    for i in range(12):
        t = i / 12
        s = 1 + 0.12 * math.sin(t * math.pi * 2)
        img, d = new_frame()
        d.rounded_rectangle([C - int(9 * s), C - int(36 * s), C + int(9 * s), C + int(36 * s)],
                            radius=9, fill=(34, 197, 94, 255))
        d.rounded_rectangle([C - int(36 * s), C - int(9 * s), C + int(36 * s), C + int(9 * s)],
                            radius=9, fill=(34, 197, 94, 255))
        frames.append(img)
    return frames


def alvo():
    # Alvo branco/vermelho com centro roxo, pulsando
    frames = []
    for i in range(12):
        t = i / 12
        s = 1 + 0.08 * math.sin(t * math.pi * 2)
        img, d = new_frame()
        for r, cor in ((46, (255, 255, 255, 255)), (34, (239, 68, 68, 255)),
                       (22, (255, 255, 255, 255)), (10, (139, 92, 246, 255))):
            rr = int(r * s)
            d.ellipse([C - rr, C - rr, C + rr, C + rr], fill=cor)
        frames.append(img)
    return frames


def relogio():
    # Cronômetro com ponteiro girando
    frames = []
    for i in range(12):
        t = i / 12
        ang = t * math.pi * 2
        img, d = new_frame()
        d.line([(C, 14), (C, 26)], fill=(200, 200, 210, 255), width=8)
        d.ellipse([C - 6, 8, C + 6, 20], fill=(200, 200, 210, 255))
        d.ellipse([C - 46, 24, C + 46, 116], fill=(255, 255, 255, 255), outline=ROXO + (255,), width=5)
        hx = C + 26 * math.cos(ang - math.pi / 2)
        hy = 70 + 26 * math.sin(ang - math.pi / 2)
        d.line([(C, 70), (hx, hy)], fill=ROXO + (255,), width=6)
        d.line([(C, 70), (C, 70 - 18)], fill=(200, 200, 210, 255), width=4)
        d.ellipse([C - 5, 65, C + 5, 75], fill=ROXO + (255,))
        frames.append(img)
    return frames


def alarme():
    # Despertador roxo, balançando
    frames = []
    for i in range(12):
        t = i / 12
        ang = 6 * math.sin(t * math.pi * 2)
        base = Image.new('RGBA', (S, S), (0, 0, 0, 0))
        bd = ImageDraw.Draw(base)
        bd.ellipse([20, 18, 44, 42], fill=ROXO + (255,))
        bd.ellipse([84, 18, 108, 42], fill=ROXO + (255,))
        bd.line([(30, 96), (18, 112)], fill=(60, 60, 70, 255), width=7)
        bd.line([(98, 96), (110, 112)], fill=(60, 60, 70, 255), width=7)
        bd.ellipse([22, 34, 106, 118], fill=(255, 255, 255, 255), outline=ROXO + (255,), width=5)
        bd.line([(64, 76), (64, 56)], fill=ROXO + (255,), width=5)
        bd.line([(64, 76), (80, 76)], fill=ROXO + (255,), width=5)
        bd.ellipse([59, 71, 69, 81], fill=ROXO + (255,))
        base = base.rotate(ang, resample=Image.BICUBIC, center=(C, C))
        img, d = new_frame()
        img.paste(base, (0, 0), base)
        frames.append(img)
    return frames


def mencao():
    # Quadrado roxo com @ branco
    frames = []
    for i in range(10):
        t = i / 10
        s = 1 + 0.08 * math.sin(t * math.pi * 2)
        img, d = new_frame()
        r = int(44 * s)
        d.rounded_rectangle([C - r, C - r, C + r, C + r], radius=18, fill=ROXO + (255,))
        f = load_font(int(64 * s))
        d.text((C, C + 2), '@', font=f, fill=(255, 255, 255, 255), anchor='mm')
        frames.append(img)
    return frames


def usuario():
    # Silhueta de pessoa roxa
    frames = []
    for i in range(10):
        t = i / 10
        y0 = int(3 * math.sin(t * math.pi * 2))
        img, d = new_frame()
        d.ellipse([C - 22, 18 + y0, C + 22, 62 + y0], fill=ROXO + (255,))
        d.pieslice([C - 42, 58 + y0, C + 42, 122 + y0], 180, 360, fill=ROXO + (255,))
        frames.append(img)
    return frames


def cartao_id():
    # Cartão branco com "ID" roxo
    frames = []
    for i in range(10):
        t = i / 10
        y0 = int(3 * math.sin(t * math.pi * 2))
        img, d = new_frame()
        d.rounded_rectangle([20, 34 + y0, 108, 94 + y0], radius=12,
                            fill=(255, 255, 255, 255), outline=ROXO + (255,), width=5)
        f = load_font(44)
        d.text((C, C + y0), 'ID', font=f, fill=ROXO + (255,), anchor='mm')
        frames.append(img)
    return frames


def calendario_mais():
    # Calendário roxo com um "+" verde no canto
    frames = []
    for i in range(10):
        t = i / 10
        y0 = int(3 * math.sin(t * math.pi * 2))
        img, d = new_frame()
        d.rounded_rectangle([24, 30 + y0, 98, 102 + y0], radius=10,
                            fill=(255, 255, 255, 255), outline=ROXO + (255,), width=4)
        d.rounded_rectangle([24, 30 + y0, 98, 50 + y0], radius=10, fill=ROXO + (255,))
        d.rectangle([24, 42 + y0, 98, 50 + y0], fill=ROXO + (255,))
        d.line([42, 22 + y0, 42, 36 + y0], fill=(60, 60, 70, 255), width=6)
        d.line([80, 22 + y0, 80, 36 + y0], fill=(60, 60, 70, 255), width=6)
        for x in (38, 54, 70, 84):
            for y in (62, 78, 92):
                d.ellipse([x - 3, y + y0 - 3, x + 3, y + y0 + 3], fill=ROXO + (255,))
        d.ellipse([84, 84, 112, 112], fill=(34, 197, 94, 255), outline=(255, 255, 255, 255), width=3)
        d.line([(98, 90), (98, 106)], fill=(255, 255, 255, 255), width=4)
        d.line([(90, 98), (106, 98)], fill=(255, 255, 255, 255), width=4)
        frames.append(img)
    return frames


def aviso():
    # Triângulo amarelo de aviso com "!"
    frames = []
    for i in range(10):
        t = i / 10
        s = 1 + 0.08 * math.sin(t * math.pi * 2)
        img, d = new_frame()
        pts = [(C + (x - C) * s, C + (y - C) * s) for (x, y) in [(64, 20), (110, 100), (18, 100)]]
        d.polygon(pts, fill=(255, 210, 80, 255), outline=(245, 158, 11, 255))
        f = load_font(52)
        d.text((C, 74), '!', font=f, fill=(120, 70, 0, 255), anchor='mm')
        frames.append(img)
    return frames


def avatar():
    # Silhueta de pessoa (cabeça + ombros) num círculo roxo, pulsando
    frames = []
    for i in range(10):
        t = i / 10
        s = 1 + 0.06 * math.sin(t * math.pi * 2)
        img, d = new_frame()
        r = int(52 * s)
        d.ellipse([C - r, C - r, C + r, C + r], fill=ROXO + (255,))
        d.ellipse([C - 17, C - 30, C + 17, C + 4], fill=(255, 255, 255, 255))
        d.pieslice([C - 34, C + 2, C + 34, C + 70], start=180, end=360, fill=(255, 255, 255, 255))
        frames.append(img)
    return frames


def engrenagem():
    # Engrenagem roxa girando (8 dentes, gira 1 dente por ciclo)
    frames = []
    for i in range(12):
        t = i / 12
        rot = t * math.pi * 2 / 8
        img, d = new_frame()
        pts = []
        for k in range(16):
            ang = rot + k * math.pi / 8
            r = 52 if k % 2 == 0 else 38
            pts.append((C + r * math.cos(ang), C + r * math.sin(ang)))
        d.polygon(pts, fill=ROXO + (255,))
        d.ellipse([C - 18, C - 18, C + 18, C + 18], fill=(255, 255, 255, 255))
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
save('yuna_ola', ola())
save('yuna_moeda', moeda())
save('yuna_trofeu', trofeu())
save('yuna_medalha_ouro', medalha((245, 158, 11), '1'))
save('yuna_medalha_prata', medalha((180, 190, 200), '2'))
save('yuna_medalha_bronze', medalha((205, 127, 50), '3'))
save('yuna_presente', presente())
save('yuna_festa', festa())
save('yuna_estrela', estrela())
save('yuna_escudo', escudo())
save('yuna_lista', lista())
save('yuna_robo', robo())
save('yuna_lampada', lampada())
save('yuna_megafone', megafone())
save('yuna_grafico', grafico())
save('yuna_raquete', raquete())
save('yuna_martelo', martelo())
save('yuna_bota', bota())
save('yuna_vassoura', vassoura())
save('yuna_maleta', maleta())
save('yuna_controle', controle())
save('yuna_sorriso', sorriso())
save('yuna_brilho', brilho())
save('yuna_caixa', caixa())
save('yuna_quadro', quadro())
save('yuna_alfinete', alfinete())
save('yuna_num1', numero('1'))
save('yuna_num2', numero('2'))
save('yuna_calendario', calendario())
save('yuna_mais', mais())
save('yuna_alvo', alvo())
save('yuna_relogio', relogio())
save('yuna_alarme', alarme())
save('yuna_mencao', mencao())
save('yuna_usuario', usuario())
save('yuna_id', cartao_id())
save('yuna_calendario_mais', calendario_mais())
save('yuna_aviso', aviso())
save('yuna_avatar', avatar())
save('yuna_engrenagem', engrenagem())
save('yuna_banco', banco())


def espada():
    # Espada diagonal, guarda dourada — balanço leve
    frames = []
    for i in range(12):
        t = i / 12
        ang = -45 + 4 * math.sin(t * math.pi * 2)
        base = Image.new('RGBA', (S, S), (0, 0, 0, 0))
        bd = ImageDraw.Draw(base)
        bd.polygon([(C - 7, 18), (C + 7, 18), (C + 4, 78), (C - 4, 78)], fill=(226, 232, 240, 255))
        bd.polygon([(C - 7, 18), (C + 7, 18), (C, 6)], fill=(241, 245, 249, 255))
        bd.line([(C, 18), (C, 78)], fill=(148, 163, 184, 255), width=2)
        bd.rounded_rectangle([C - 20, 78, C + 20, 88], radius=4, fill=(245, 158, 11, 255))
        bd.rounded_rectangle([C - 5, 88, C + 5, 106], radius=4, fill=(43, 45, 49, 255))
        bd.ellipse([C - 7, 104, C + 7, 118], fill=(245, 158, 11, 255))
        base = base.rotate(ang, resample=Image.BICUBIC, center=(C, C))
        img, d = new_frame()
        img.paste(base, (0, 0), base)
        frames.append(img)
    return frames


def coroa():
    # Coroa dourada com joias
    frames = []
    for i in range(12):
        t = i / 12
        y0 = int(3 * math.sin(t * math.pi * 2))
        img, d = new_frame()
        d.polygon([(30, 100 + y0), (30, 62 + y0), (44, 78 + y0), (64, 40 + y0), (84, 78 + y0), (98, 62 + y0), (98, 100 + y0)], fill=(245, 158, 11, 255))
        d.rectangle([30, 96 + y0, 98, 106 + y0], fill=(180, 120, 10, 255))
        for (x, y) in [(30, 58), (64, 36), (98, 58)]:
            d.ellipse([x - 6, y + y0 - 6, x + 6, y + y0 + 6], fill=(245, 158, 11, 255), outline=(255, 255, 255, 255), width=2)
        for x in (46, 64, 82):
            d.ellipse([x - 4, 84 + y0, x + 4, 92 + y0], fill=(239, 68, 68, 255))
        frames.append(img)
    return frames


def fogo():
    # Chama laranja/amarela, tremeluzindo
    frames = []
    for i in range(12):
        t = i / 12
        h = int(3 * math.sin(t * math.pi * 2))
        img, d = new_frame()
        d.polygon([(64, 10 + h), (88, 48), (92, 82), (78, 110), (50, 110), (36, 82), (40, 48)], fill=(249, 115, 22, 255))
        d.polygon([(64, 36 + h), (80, 62), (82, 88), (70, 108), (58, 108), (46, 88), (48, 62)], fill=(250, 204, 21, 255))
        d.ellipse([54, 80, 74, 108], fill=(254, 240, 138, 255))
        frames.append(img)
    return frames


def cerebro():
    # Cérebro rosa com sulcos
    frames = []
    for i in range(12):
        t = i / 12
        s = 1 + 0.06 * math.sin(t * math.pi * 2)
        img, d = new_frame()
        r = int(42 * s)
        d.ellipse([C - r, C - r - 4, C + r, C + r - 4], fill=(244, 114, 182, 255), outline=(190, 60, 130, 255), width=3)
        d.arc([C - 30, C - 28, C - 2, C, ], start=0, end=180, fill=(190, 60, 130, 255), width=4)
        d.arc([C + 4, C - 24, C + 30, C + 4], start=180, end=360, fill=(190, 60, 130, 255), width=4)
        d.arc([C - 28, C + 4, C, C + 28], start=90, end=270, fill=(190, 60, 130, 255), width=4)
        d.arc([C + 4, C + 8, C + 30, C + 30], start=270, end=90, fill=(190, 60, 130, 255), width=4)
        d.line([C, C - 40, C, C + 36], fill=(190, 60, 130, 255), width=4)
        frames.append(img)
    return frames


def medalha_generica():
    # Medalha genérica: fita roxa + círculo dourado com estrela
    frames = []
    for i in range(12):
        t = i / 12
        y0 = int(4 * math.sin(t * math.pi * 2))
        img, d = new_frame()
        d.polygon([(44, 8), (58, 8), (64, 40), (50, 40)], fill=(139, 92, 246, 255))
        d.polygon([(84, 8), (70, 8), (64, 40), (78, 40)], fill=(124, 58, 237, 255))
        d.ellipse([C - 38, 34 + y0, C + 38, 110 + y0], fill=(245, 158, 11, 255), outline=(255, 255, 255, 255), width=4)
        d.polygon(star_points(C, 72 + y0, 16, 7), fill=(255, 255, 255, 255))
        frames.append(img)
    return frames


def cadeado():
    # Cadeado fechado roxo
    frames = []
    for i in range(12):
        t = i / 12
        s = 1 + 0.06 * math.sin(t * math.pi * 2)
        img, d = new_frame()
        d.arc([40, 18, 88, 66], start=180, end=360, fill=(180, 190, 200, 255), width=10)
        d.rounded_rectangle([30, 58, 98, 108], radius=12, fill=ROXO + (255,))
        d.ellipse([C - 8, 72, C + 8, 88], fill=(255, 255, 255, 255))
        d.rounded_rectangle([C - 3, 84, C + 3, 98], radius=2, fill=(255, 255, 255, 255))
        frames.append(img)
    return frames


def cadeado_aberto():
    # Cadeado aberto roxo (arco solto)
    frames = []
    for i in range(12):
        t = i / 12
        y0 = int(3 * math.sin(t * math.pi * 2))
        img, d = new_frame()
        d.arc([40, 10 + y0, 88, 58 + y0], start=180, end=330, fill=(180, 190, 200, 255), width=10)
        d.rounded_rectangle([30, 58, 98, 108], radius=12, fill=ROXO + (255,))
        d.ellipse([C - 8, 72, C + 8, 88], fill=(255, 255, 255, 255))
        d.rounded_rectangle([C - 3, 84, C + 3, 98], radius=2, fill=(255, 255, 255, 255))
        frames.append(img)
    return frames


def seta_esq():
    # Seta para a esquerda roxa, deslizando
    frames = []
    for i in range(8):
        t = i / 8
        x0 = int(6 * math.sin(t * math.pi * 2))
        img, d = new_frame()
        d.line([(88 + x0, 26), (50 + x0, 64), (88 + x0, 102)], fill=ROXO + (255,), width=16, joint='curve')
        frames.append(img)
    return frames


def seta_dir():
    # Seta para a direita roxa, deslizando
    frames = []
    for i in range(8):
        t = i / 8
        x0 = int(6 * math.sin(t * math.pi * 2))
        img, d = new_frame()
        d.line([(40 + x0, 26), (78 + x0, 64), (40 + x0, 102)], fill=ROXO + (255,), width=16, joint='curve')
        frames.append(img)
    return frames


def atualizar():
    # Setas circulares girando (atualizar)
    frames = []
    for i in range(12):
        t = i / 12
        base = Image.new('RGBA', (S, S), (0, 0, 0, 0))
        bd = ImageDraw.Draw(base)
        bd.arc([22, 22, 106, 106], start=20, end=160, fill=ROXO + (255,), width=12)
        bd.arc([22, 22, 106, 106], start=200, end=340, fill=ROXO + (255,), width=12)
        bd.polygon([(96, 26), (112, 44), (88, 52)], fill=ROXO + (255,))
        bd.polygon([(32, 102), (16, 84), (40, 76)], fill=ROXO + (255,))
        base = base.rotate(-t * 360, resample=Image.BICUBIC, center=(C, C))
        img, d = new_frame()
        img.paste(base, (0, 0), base)
        frames.append(img)
    return frames


def cozinheiro():
    # Chapéu de chef branco
    frames = []
    for i in range(12):
        t = i / 12
        y0 = int(3 * math.sin(t * math.pi * 2))
        img, d = new_frame()
        d.ellipse([28, 24 + y0, 60, 58 + y0], fill=(255, 255, 255, 255), outline=(200, 200, 200, 255), width=2)
        d.ellipse([48, 14 + y0, 80, 50 + y0], fill=(255, 255, 255, 255), outline=(200, 200, 200, 255), width=2)
        d.ellipse([68, 24 + y0, 100, 58 + y0], fill=(255, 255, 255, 255), outline=(200, 200, 200, 255), width=2)
        d.rounded_rectangle([32, 52 + y0, 96, 100 + y0], radius=10, fill=(255, 255, 255, 255), outline=(200, 200, 200, 255), width=2)
        d.line([32, 68 + y0, 96, 68 + y0], fill=(220, 220, 220, 255), width=3)
        frames.append(img)
    return frames


def mundo():
    # Globo terrestre (categorias gerais)
    frames = []
    for i in range(12):
        t = i / 12
        img, d = new_frame()
        d.ellipse([18, 18, 110, 110], fill=(59, 130, 246, 255), outline=(255, 255, 255, 255), width=3)
        d.ellipse([34, 34, 62, 58], fill=(34, 197, 94, 255))
        d.ellipse([66, 60, 96, 92], fill=(34, 197, 94, 255))
        d.ellipse([40, 74, 58, 94], fill=(34, 197, 94, 255))
        d.arc([18, 18, 110, 110], start=300, end=60, fill=(255, 255, 255, 255), width=3)
        frames.append(img)
    return frames


def matematica():
    # Círculo roxo com "123"
    frames = []
    for i in range(10):
        t = i / 10
        s = 1 + 0.1 * math.sin(t * math.pi * 2)
        img, d = new_frame()
        r = int(46 * s)
        d.ellipse([C - r, C - r, C + r, C + r], fill=ROXO + (255,), outline=(255, 255, 255, 255), width=4)
        f = load_font(34)
        d.text((C, C), '123', font=f, fill=(255, 255, 255, 255), anchor='mm')
        frames.append(img)
    return frames


def historia():
    # Pergaminho enrolado
    frames = []
    for i in range(12):
        t = i / 12
        y0 = int(3 * math.sin(t * math.pi * 2))
        img, d = new_frame()
        d.rounded_rectangle([16, 44 + y0, 112, 84 + y0], radius=10, fill=(253, 230, 180, 255), outline=(200, 170, 120, 255), width=2)
        d.ellipse([10, 40 + y0, 34, 88 + y0], fill=(230, 200, 140, 255), outline=(180, 150, 100, 255), width=2)
        d.ellipse([94, 40 + y0, 118, 88 + y0], fill=(230, 200, 140, 255), outline=(180, 150, 100, 255), width=2)
        for yy in (54, 64, 74):
            d.line([40, yy + y0, 88, yy + y0], fill=(180, 150, 100, 255), width=3)
        frames.append(img)
    return frames


def geografia():
    # Mapa dobrado com pino
    frames = []
    for i in range(12):
        t = i / 12
        y0 = int(3 * math.sin(t * math.pi * 2))
        img, d = new_frame()
        d.rounded_rectangle([18, 22 + y0, 110, 106 + y0], radius=10, fill=(253, 240, 210, 255), outline=(200, 170, 120, 255), width=2)
        d.line([50, 22 + y0, 50, 106 + y0], fill=(220, 190, 140, 255), width=3)
        d.line([82, 22 + y0, 82, 106 + y0], fill=(220, 190, 140, 255), width=3)
        d.ellipse([30, 36 + y0, 46, 52 + y0], fill=(34, 197, 94, 255))
        d.ellipse([88, 66 + y0, 102, 84 + y0], fill=(34, 197, 94, 255))
        d.line([(26, 88 + y0), (48, 74 + y0), (66, 86 + y0), (90, 68 + y0)], fill=(59, 130, 246, 255), width=4)
        d.ellipse([60, 30 + y0, 72, 42 + y0], fill=(239, 68, 68, 255))
        d.polygon([(60, 42 + y0), (72, 42 + y0), (66, 52 + y0)], fill=(239, 68, 68, 255))
        frames.append(img)
    return frames


def ciencias():
    # Frasco de laboratório com líquido verde
    frames = []
    for i in range(12):
        t = i / 12
        y0 = int(3 * math.sin(t * math.pi * 2))
        img, d = new_frame()
        d.rectangle([56, 18 + y0, 72, 52 + y0], fill=(226, 232, 240, 255), outline=(100, 116, 139, 255), width=3)
        d.polygon([(56, 52 + y0), (72, 52 + y0), (98, 106 + y0), (30, 106 + y0)], fill=(226, 232, 240, 255), outline=(100, 116, 139, 255))
        d.polygon([(48, 76 + y0), (80, 76 + y0), (92, 100 + y0), (36, 100 + y0)], fill=(34, 197, 94, 255))
        d.ellipse([58, 60 + y0, 66, 68 + y0], fill=(255, 255, 255, 200))
        d.ellipse([68, 68 + y0, 74, 74 + y0], fill=(255, 255, 255, 200))
        frames.append(img)
    return frames


def tecnologia():
    # Notebook roxo
    frames = []
    for i in range(12):
        t = i / 12
        y0 = int(3 * math.sin(t * math.pi * 2))
        img, d = new_frame()
        d.rounded_rectangle([26, 26 + y0, 102, 82 + y0], radius=8, fill=(43, 45, 49, 255))
        d.rounded_rectangle([32, 32 + y0, 96, 76 + y0], radius=6, fill=ROXO + (255,))
        d.line([40, 46 + y0, 88, 46 + y0], fill=(255, 255, 255, 255), width=4)
        d.line([40, 58 + y0, 74, 58 + y0], fill=(255, 255, 255, 160), width=4)
        d.polygon([(14, 88 + y0), (114, 88 + y0), (122, 102 + y0), (6, 102 + y0)], fill=(100, 116, 139, 255))
        frames.append(img)
    return frames


def cultura():
    # Claquete de cinema
    frames = []
    for i in range(12):
        t = i / 12
        ang = 3 * math.sin(t * math.pi * 2)
        base = Image.new('RGBA', (S, S), (0, 0, 0, 0))
        bd = ImageDraw.Draw(base)
        bd.rounded_rectangle([20, 44, 108, 100], radius=8, fill=(71, 85, 105, 255), outline=(255, 255, 255, 255), width=2)
        bd.polygon([(20, 44), (108, 44), (108, 60), (20, 60)], fill=(255, 255, 255, 255))
        for x in range(20, 108, 18):
            bd.polygon([(x, 44), (x + 9, 44), (x + 18, 60), (x + 9, 60)], fill=ROXO + (255,))
        bd.ellipse([58, 68, 70, 80], fill=(255, 255, 255, 255))
        base = base.rotate(ang, resample=Image.BICUBIC, center=(C, C))
        img, d = new_frame()
        img.paste(base, (0, 0), base)
        frames.append(img)
    return frames


def portugues():
    # Livro aberto
    frames = []
    for i in range(12):
        t = i / 12
        y0 = int(3 * math.sin(t * math.pi * 2))
        img, d = new_frame()
        d.polygon([(18, 44 + y0), (64, 34 + y0), (64, 98 + y0), (18, 108 + y0)], fill=(124, 58, 237, 255))
        d.polygon([(110, 44 + y0), (64, 34 + y0), (64, 98 + y0), (110, 108 + y0)], fill=(139, 92, 246, 255))
        d.polygon([(24, 48 + y0), (60, 40 + y0), (60, 94 + y0), (24, 102 + y0)], fill=(255, 255, 255, 255))
        d.polygon([(104, 48 + y0), (68, 40 + y0), (68, 94 + y0), (104, 102 + y0)], fill=(245, 245, 245, 255))
        for yy in (56, 66, 76):
            d.line([(30, yy + y0), (54, yy - 4 + y0)], fill=(180, 180, 180, 255), width=2)
            d.line([(74, yy - 4 + y0), (98, yy + y0)], fill=(180, 180, 180, 255), width=2)
        frames.append(img)
    return frames


def ponto(cor):
    # Bolinha colorida (dificuldade)
    frames = []
    for i in range(8):
        t = i / 8
        s = 1 + 0.12 * math.sin(t * math.pi * 2)
        img, d = new_frame()
        r = int(40 * s)
        d.ellipse([C - r, C - r, C + r, C + r], fill=cor + (255,), outline=(255, 255, 255, 255), width=4)
        frames.append(img)
    return frames


def ponto_verde():
    return ponto((34, 197, 94))


def ponto_amarelo():
    return ponto((250, 204, 21))


def ponto_vermelho():
    return ponto((239, 68, 68))


save('yuna_espada', espada())
save('yuna_coroa', coroa())
save('yuna_fogo', fogo())
save('yuna_cerebro', cerebro())
save('yuna_medalha', medalha_generica())
save('yuna_cadeado', cadeado())
save('yuna_cadeado_aberto', cadeado_aberto())
save('yuna_seta_esq', seta_esq())
save('yuna_seta_dir', seta_dir())
save('yuna_atualizar', atualizar())
save('yuna_cozinheiro', cozinheiro())
save('yuna_mundo', mundo())
save('yuna_matematica', matematica())
save('yuna_historia', historia())
save('yuna_geografia', geografia())
save('yuna_ciencias', ciencias())
save('yuna_tecnologia', tecnologia())
save('yuna_cultura', cultura())
save('yuna_portugues', portugues())
save('yuna_ponto_verde', ponto_verde())
save('yuna_ponto_amarelo', ponto_amarelo())
save('yuna_ponto_vermelho', ponto_vermelho())
print('feito!')
