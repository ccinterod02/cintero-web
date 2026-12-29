import io

from PIL import Image, ImageFilter

SIZE = (1080, 1440)


def load_background(path):
    with Image.open(path) as image:
        if image.size != SIZE:
            raise ValueError(f"The background must measure {SIZE[0]}x{SIZE[1]} pixels")
        return image.convert("RGBA")


def compose(background, layer_path, crop=None):
    with Image.open(layer_path) as image:
        layer = image.convert("RGBA")
    if crop:
        left, top, width, height = crop
        background = (
            background.crop((left, top, left + width, top + height))
            .resize(layer.size, Image.Resampling.LANCZOS)
            .filter(ImageFilter.GaussianBlur(4))
        )
    output = io.BytesIO()
    Image.alpha_composite(background, layer).convert("RGB").save(output, "JPEG", quality=92)
    return output.getvalue()
