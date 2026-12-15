"""Write blur, camera-shake, dim-noise and tilt variants of benchmark photos.

    python3 test/make-stress-variants.py <fixtures.json> <photo-directory>

For every <id>.jpg listed in the fixtures, writes <id>~<variant>.jpg next to
it. The variants approximate what family phone photos look like: an
out-of-focus shot, hand shake at night, an underexposed noisy night shot and a
tilted horizon. Labels stay the same as the original photo.
"""
import json
import math
import os
import sys

import numpy as np
from PIL import Image, ImageFilter

fixtures = json.load(open(sys.argv[1], encoding="utf-8"))
folder = sys.argv[2]
rng = np.random.default_rng(7)


def shake(image, length):
    data = np.asarray(image, dtype=np.float32)
    out = np.zeros_like(data)
    for step in range(length):
        dx = step - length // 2
        dy = (step - length // 2) // 3
        out += np.roll(np.roll(data, dx, axis=1), dy, axis=0)
    return Image.fromarray(np.clip(out / length, 0, 255).astype(np.uint8))


def dim(image):
    data = np.asarray(image, dtype=np.float32) / 255.0
    data = np.power(data, 1.6) * 0.55
    data += rng.normal(0, 0.035, data.shape)
    return Image.fromarray(np.clip(data * 255, 0, 255).astype(np.uint8))


def tilt(image, degrees):
    w, h = image.size
    rotated = image.rotate(degrees, resample=Image.BICUBIC, expand=False)
    # Crop to the largest centred box that holds no empty corners.
    a = math.radians(abs(degrees))
    scale = 1 / (math.cos(a) + max(w / h, h / w) * math.sin(a))
    cw, ch = int(w * scale), int(h * scale)
    left, top = (w - cw) // 2, (h - ch) // 2
    return rotated.crop((left, top, left + cw, top + ch))


for photo in fixtures:
    path = os.path.join(folder, photo["id"] + ".jpg")
    if not os.path.exists(path):
        continue
    image = Image.open(path).convert("RGB")
    long_edge = max(image.size)
    image.filter(ImageFilter.GaussianBlur(long_edge / 180)).save(
        os.path.join(folder, photo["id"] + "~blur.jpg"), quality=90)
    tilt(image, 14).save(os.path.join(folder, photo["id"] + "~tilt.jpg"), quality=90)
    night = "야경" in photo.get("primary", []) or "야경" in photo.get("tags", [])
    if night:
        shake(image, max(9, long_edge // 45)).save(
            os.path.join(folder, photo["id"] + "~shake.jpg"), quality=90)
        dim(image).save(os.path.join(folder, photo["id"] + "~dim.jpg"), quality=90)
