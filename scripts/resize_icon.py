"""Generate the extension PNG icons from a drawn 512x512 base image.

Run from the repository root:

    pip install ".[script]"
    python scripts/resize_icon.py

Icons are written to ``public/icons/`` so Vite copies them into ``dist/``.
"""

from __future__ import annotations

import sys
from pathlib import Path

try:
    from PIL import Image, ImageDraw
except ImportError as exc:
    raise SystemExit(
        "Pillow is not installed. Install the script extra first:\n"
        '    pip install ".[script]"'
    ) from exc

BASE_DIR = Path(__file__).resolve().parent.parent
OUTPUT_DIR = BASE_DIR / "public" / "icons"
ICON_SIZES = (16, 48, 128)
BASE_SIZE = 512
CORNER_RADIUS = 110
GRADIENT_START = (99, 102, 241)  # Indigo
GRADIENT_END = (168, 85, 247)  # Purple


def _create_gradient_image(width: int, height: int) -> Image.Image:
    """Create the diagonal indigo -> purple gradient background."""
    gradient = Image.new("RGBA", (width, height))
    pixels = gradient.load()
    if pixels is None:  # Pillow returns None only for palette-mode images.
        raise RuntimeError("Failed to access gradient pixels")
    for y in range(height):
        for x in range(width):
            t = (x + y) / (width + height)
            pixels[x, y] = (
                int(GRADIENT_START[0] + (GRADIENT_END[0] - GRADIENT_START[0]) * t),
                int(GRADIENT_START[1] + (GRADIENT_END[1] - GRADIENT_START[1]) * t),
                int(GRADIENT_START[2] + (GRADIENT_END[2] - GRADIENT_START[2]) * t),
                255,
            )
    return gradient


def _create_base_image() -> Image.Image:
    """Draw the 512x512 logo: rounded gradient tile with play + download glyphs."""
    base = Image.new("RGBA", (BASE_SIZE, BASE_SIZE), (0, 0, 0, 0))
    gradient = _create_gradient_image(BASE_SIZE, BASE_SIZE)

    mask = Image.new("L", (BASE_SIZE, BASE_SIZE), 0)
    mask_draw = ImageDraw.Draw(mask)
    mask_draw.rounded_rectangle(
        [16, 16, BASE_SIZE - 16, BASE_SIZE - 16],
        radius=CORNER_RADIUS,
        fill=255,
    )
    base.paste(gradient, (0, 0), mask)

    draw = ImageDraw.Draw(base)
    draw.arc(
        [136, 136, 376, 376], start=135, end=405, fill=(255, 255, 255, 90), width=24
    )
    draw.polygon([(220, 196), (220, 316), (324, 256)], fill=(255, 255, 255, 255))
    draw.line([(256, 96), (256, 160)], fill=(255, 255, 255, 255), width=24)
    draw.line([(160, 390), (352, 390)], fill=(255, 255, 255, 255), width=24)
    return base


def generate_icons(output_dir: Path = OUTPUT_DIR) -> None:
    """Render the base logo and downscale it to every required icon size."""
    base_image = _create_base_image()
    output_dir.mkdir(parents=True, exist_ok=True)
    for size in ICON_SIZES:
        resized = base_image.resize((size, size), Image.Resampling.LANCZOS)
        output_path = output_dir / f"icon{size}.png"
        resized.save(output_path, "PNG")
        print(f"Generated {output_path}")


def main() -> int:
    """Entry point for `python scripts/resize_icon.py`."""
    generate_icons()
    return 0


if __name__ == "__main__":
    sys.exit(main())
