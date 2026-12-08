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
    # Bolinha verde pulsando com um "certo" branco (ligado)
    frames = []
    for i in range(12):
        t = i / 12
        img, d = new_frame()
        r = 46 + 6 * math.sin(t * math.pi * 2)
        glow = 70 + int(60 * math.sin(t * math.pi * 2))
        d.ellipse([C - r - 6, C - r - 6, C + r + 6, C + r + 6],
                  outline=(34, 197, 94, glow), width=5)
        d.ellipse([C - r, C - r, C + r, C + r], fill=(34, 197, 94, 255))
        d.line([C - 24, C + 2, C - 8, C + 18], fill=(255, 255, 255, 255), width=10)
        d.line([C - 8, C + 18, C + 26, C - 18], fill=(255, 255, 255, 255), width=10)
        frames.append(img)
    return frames


def status_off():
    # Bolinha vermelha pulsando com um "x" branco (desligado)
    frames = []
    for i in range(12):
        t = i / 12
        img, d = new_frame()
        r = 46 + 6 * math.sin(t * math.pi * 2)
        glow = 70 + int(60 * math.sin(t * math.pi * 2))
        d.ellipse([C - r - 6, C - r - 6, C + r + 6, C + r + 6],
                  outline=(239, 68, 68, glow), width=5)
        d.ellipse([C - r, C - r, C + r, C + r], fill=(239, 68, 68, 255))
        d.line([C - 20, C - 20, C + 20, C + 20], fill=(255, 255, 255, 255), width=10)
        d.line([C - 20, C + 20, C + 20, C - 20], fill=(255, 255, 255, 255), width=10)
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
