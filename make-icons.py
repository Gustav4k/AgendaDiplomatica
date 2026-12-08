# Desenha o ícone (globo com linhas, arte própria) para o Windows e o Android.
from pathlib import Path
from PIL import Image, ImageDraw

VERDE, ESCURO, BRANCO = (47, 143, 107, 255), (14, 18, 24, 255), (255, 255, 255, 255)

def globo(lado=1024):
    im = Image.new('RGBA', (lado, lado))
    d = ImageDraw.Draw(im)
    k = lado / 1024
    p = lambda *v: [x * k for x in v]
    w = int(48 * k)
    d.ellipse(p(160, 160, 864, 864), outline=BRANCO, width=w)
    d.ellipse(p(350, 160, 674, 864), outline=BRANCO, width=w)
    d.line(p(180, 512, 844, 512), fill=BRANCO, width=w)
    d.line(p(236, 330, 788, 330), fill=BRANCO, width=w)
    d.line(p(236, 694, 788, 694), fill=BRANCO, width=w)
    return im

def fundo(lado, forma, escala):
    base = Image.new('RGBA', (lado, lado))
    d = ImageDraw.Draw(base)
    if forma == 'redondo': d.ellipse([0, 0, lado - 1, lado - 1], fill=VERDE)
    elif forma == 'quadrado': d.rounded_rectangle([0, 0, lado - 1, lado - 1], radius=lado * .18, fill=VERDE)
    n = int(lado * escala)
    base.alpha_composite(globo().resize((n, n), Image.LANCZOS), ((lado - n) // 2, (lado - n) // 2))
    return base

fundo(512, 'quadrado', .88).save('icon.png')
fundo(256, 'quadrado', .88).save('icon.ico', sizes=[(s, s) for s in (16, 24, 32, 48, 64, 128, 256)])

res = Path('android/app/src/main/res')
if res.exists():
    for nome, k in dict(mdpi=1, hdpi=1.5, xhdpi=2, xxhdpi=3, xxxhdpi=4).items():
        pasta = res / f'mipmap-{nome}'
        fundo(int(48 * k), 'quadrado', .88).save(pasta / 'ic_launcher.png')
        fundo(int(48 * k), 'redondo', .72).save(pasta / 'ic_launcher_round.png')
        fundo(int(108 * k), None, .6).save(pasta / 'ic_launcher_foreground.png')
    (res / 'values/ic_launcher_background.xml').write_text(
        '<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">#2F8F6B</color>\n</resources>\n', encoding='utf-8')
    for arq in res.glob('drawable*/splash.png'):
        w, h = Image.open(arq).size
        tela = Image.new('RGBA', (w, h), ESCURO)
        n = min(w, h) // 3
        tela.alpha_composite(globo().resize((n, n), Image.LANCZOS), ((w - n) // 2, (h - n) // 2))
        tela.convert('RGB').save(arq)
print('ícones gerados')
