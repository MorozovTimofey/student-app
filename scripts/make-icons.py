from PIL import Image, ImageDraw, ImageFilter
import sys
OUT = sys.argv[1]
VIOLET = (75, 59, 240, 255)
LIME = (215, 247, 91, 255)
WHITE = (255, 255, 255, 255)
S = 4  # рисуем в 4 раза крупнее и уменьшаем — сглаженные края

def bubble(d, box, color, tail):
    x0, y0, x1, y1 = box
    r = (y1 - y0) * 0.42
    d.rounded_rectangle(box, radius=r, fill=color)
    d.polygon(tail, fill=color)

def mark(size, mono=False, scale=1.0):
    """Знак: лаймовое облачко сзади, белое спереди с тремя точками.
    scale — какая доля холста занята знаком (для адаптивной иконки меньше)."""
    W = size * S
    img = Image.new("RGBA", (W, W), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    u = W * scale / 100.0           # единица сетки 100x100
    ox = (W - W * scale) / 2 - 2 * u
    oy = (W - W * scale) / 2 - 3 * u   # отступ, чтобы знак был по центру
    P = lambda x, y: (ox + x * u, oy + y * u)
    back = WHITE if mono else LIME
    front = WHITE
    dots = (0, 0, 0, 0) if mono else VIOLET
    # заднее облачко (вверху слева), хвостик вниз-влево
    bubble(d, (*P(8, 14), *P(64, 56)), back, [P(16, 50), P(12, 66), P(30, 54)])
    # «вырез» по форме переднего облачка: то же облачко с толстой обводкой цвета фона
    gap = (0, 0, 0, 0) if mono else VIOLET
    g = 4 * u  # ширина просвета между облачками
    box = (*P(34, 40), *P(90, 82))
    tail = [P(84, 76), P(90, 94), P(70, 80)]
    r = (box[3] - box[1]) * 0.42
    big = (box[0] - g, box[1] - g, box[2] + g, box[3] + g)  # облачко, раздутое на g
    if mono:
        # в моно-версии вырезаем прозрачностью: рисуем маску и стираем
        m = Image.new("L", (W, W), 0)
        md = ImageDraw.Draw(m)
        md.rounded_rectangle(big, radius=r + g, fill=255)
        md.polygon(tail, fill=255, outline=255, width=int(2 * g))
        img.paste((0, 0, 0, 0), (0, 0), m)
    else:
        d.rounded_rectangle(big, radius=r + g, fill=gap)
        d.polygon(tail, fill=gap, outline=gap, width=int(2 * g))
    bubble(d, box, front, tail)
    # три точки «печатает…»
    for cx in (50, 62, 74):
        x, y = P(cx, 61)
        rr = 4.2 * u
        d.ellipse((x - rr, y - rr, x + rr, y + rr), fill=dots)
    return img.resize((size, size), Image.LANCZOS)

def on_bg(size, scale):
    bg = Image.new("RGBA", (size, size), VIOLET)
    bg.alpha_composite(mark(size, scale=scale))
    return bg

# Основная иконка (iOS / магазин / Expo Go)
on_bg(1024, 0.78).save(f"{OUT}/icon.png")
# Android adaptive: фон — сплошной фиолетовый, знак — в безопасной зоне (66%)
Image.new("RGBA", (512, 512), VIOLET).save(f"{OUT}/android-icon-background.png")
# в моно-версии «вырез» прозрачный — на фоне превратится в просвет
fg = mark(512, scale=0.62)
# у переднего слоя фон прозрачный, но «вырез» фиолетовый — так облачка разделены линией
fg.save(f"{OUT}/android-icon-foreground.png")
mark(432, mono=True, scale=0.62).save(f"{OUT}/android-icon-monochrome.png")
# Заставка: знак без фона на светлом фоне заставки
def tile(size, scale):
    """Знак на фиолетовой плашке со скруглёнными углами (для заставки)."""
    t = Image.new("RGBA", (size * S, size * S), (0, 0, 0, 0))
    ImageDraw.Draw(t).rounded_rectangle((0, 0, size * S - 1, size * S - 1), radius=size * S * 0.24, fill=VIOLET)
    t = t.resize((size, size), Image.LANCZOS)
    t.alpha_composite(mark(size, scale=scale))
    return t
tile(400, 0.8).save(f"{OUT}/splash-icon.png")
on_bg(48, 0.8).save(f"{OUT}/favicon.png")
# Превью для проверки глазами
prev = Image.new("RGBA", (1024 + 512 + 60, 1024), (244, 243, 239, 255))
prev.alpha_composite(on_bg(1024, 0.78), (0, 0))
ad = Image.new("RGBA", (512, 512), VIOLET); ad.alpha_composite(fg)
mask = Image.new("L", (512, 512), 0); ImageDraw.Draw(mask).ellipse((0, 0, 511, 511), fill=255)
circ = Image.new("RGBA", (512, 512), (0, 0, 0, 0)); circ.paste(ad, (0, 0), mask)
prev.alpha_composite(circ, (1024 + 30, 40))
prev.alpha_composite(tile(400, 0.8), (1024 + 86, 600))
prev.save(f"{OUT}/../preview.png")
