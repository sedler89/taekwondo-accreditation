"""
Генерация иконок приложения (иконка Android и Windows).

Создаёт иконку в стиле World Taekwondo: тёмно-синий фон,
синий круг (WT-эмблема) и белая надпись "WT".

Запуск:  python scripts/make_icons.py
"""

from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[2]
FRONTEND = ROOT / "frontend"

BG = (15, 23, 42)          # #0F172A — тёмно-синий
ACCENT = (56, 189, 248)    # #38BDF8 — голубой
WHITE = (248, 250, 252)    # #F8FAFC


def _font(size: int) -> ImageFont.FreeTypeFont:
    """Ищет подходящий шрифт TrueType, иначе — дефолтный."""
    candidates = [
        Path("C:/Windows/Fonts/arialbd.ttf"),
        Path("C:/Windows/Fonts/arial.ttf"),
        Path("C:/Windows/Fonts/segoeuib.ttf"),
        Path("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"),
    ]
    for path in candidates:
        if path.exists():
            try:
                return ImageFont.truetype(str(path), size)
            except OSError:
                continue
    return ImageFont.load_default()


def render_icon(size: int) -> Image.Image:
    """Рисует иконку нужного размера."""
    # Рисуем с запасом (4x), затем уменьшаем — так края будут гладкими
    scale = 4
    canvas = size * scale

    img = Image.new("RGBA", (canvas, canvas), BG + (255,))
    draw = ImageDraw.Draw(img)

    # Синий круг по центру
    margin = int(canvas * 0.14)
    draw.ellipse(
        [margin, margin, canvas - margin, canvas - margin],
        fill=ACCENT + (255,),
    )

    # Белая надпись "WT"
    font = _font(int(canvas * 0.34))
    text = "WT"

    bbox = draw.textbbox((0, 0), text, font=font)
    text_w = bbox[2] - bbox[0]
    text_h = bbox[3] - bbox[1]

    x = (canvas - text_w) / 2 - bbox[0]
    y = (canvas - text_h) / 2 - bbox[1]

    draw.text((x, y), text, font=font, fill=WHITE + (255,))

    return img.resize((size, size), Image.LANCZOS)


def main() -> None:
    # --- Иконка для frontend (используется и Electron, и favicon) ---
    frontend_dir = FRONTEND / "public"
    frontend_dir.mkdir(parents=True, exist_ok=True)

    master = render_icon(1024)
    master.save(frontend_dir / "icon-1024.png", "PNG")
    print(f"OK: {frontend_dir / 'icon-1024.png'}")

    for size in (16, 32, 48, 64, 128, 256, 512):
        icon = render_icon(size)
        icon.save(frontend_dir / f"icon-{size}.png", "PNG")
        print(f"OK: {frontend_dir / f'icon-{size}.png'}")

    # favicon.ico для Electron / веба
    ico_sizes = [(16, 16), (24, 24), (32, 32), (48, 48), (64, 64), (128, 128), (256, 256)]
    master.save(frontend_dir / "favicon.ico", format="ICO", sizes=ico_sizes)
    print(f"OK: {frontend_dir / 'favicon.ico'}")

    # --- Иконки для Android (mipmap) ---
    android_res = FRONTEND / "android" / "app" / "src" / "main" / "res"
    if android_res.exists():
        # Обычные иконки
        for folder, size in [
            ("mipmap-mdpi", 48),
            ("mipmap-hdpi", 72),
            ("mipmap-xhdpi", 96),
            ("mipmap-xxhdpi", 144),
            ("mipmap-xxxhdpi", 192),
        ]:
            target = android_res / folder
            target.mkdir(parents=True, exist_ok=True)
            render_icon(size).save(target / "ic_launcher.png", "PNG")
            print(f"OK: {target / 'ic_launcher.png'}")

        # Round (круглые иконки)
        for folder, size in [
            ("mipmap-mdpi", 48),
            ("mipmap-hdpi", 72),
            ("mipmap-xhdpi", 96),
            ("mipmap-xxhdpi", 144),
            ("mipmap-xxxhdpi", 192),
        ]:
            target = android_res / folder / "ic_launcher_round.png"
            render_icon(size).save(target, "PNG")
            print(f"OK: {target}")

        # Иконка для splash/adaptive
        for folder in ("mipmap-hdpi", "mipmap-xhdpi", "mipmap-xxhdpi", "mipmap-xxxhdpi"):
            target = android_res / folder
            if target.exists():
                render_icon(512).save(target / "ic_launcher_foreground.png", "PNG")
                print(f"OK: {target / 'ic_launcher_foreground.png'}")

    print("\nВсе иконки созданы.")


if __name__ == "__main__":
    main()
