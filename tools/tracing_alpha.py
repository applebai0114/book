#!/usr/bin/env python3
"""
描圖紙插頁：把「跨頁」圖（正面、背面各一張）切成左右兩半，
並把白色紙底轉成透明（只留油墨），讓網頁上看得到底下的頁面。

用法：
  python3 tools/tracing_alpha.py 正面.jpg 背面.jpg pages/tracing

輸出：
  front-left.webp  front-right.webp  back-left.webp  back-right.webp
"""
import os, sys
import numpy as np
from PIL import Image


INK = np.array([12, 12, 12], dtype=np.float32)


def ink_only(im):
    a = np.asarray(im.convert("RGB")).astype(np.float32)
    lum = a @ np.array([0.299, 0.587, 0.114], dtype=np.float32)
    # 紙白 → 透明；越暗越不透明
    alpha = np.clip((250 - lum) / (250 - 45), 0, 1)
    # 油墨一律用黑色（原圖的深色帶綠）
    rgb = np.zeros_like(a) + INK
    out = np.dstack([rgb, alpha * 255]).astype(np.uint8)
    return Image.fromarray(out, "RGBA")


def main(front, back, out):
    os.makedirs(out, exist_ok=True)
    for name, path in (("front", front), ("back", back)):
        im = Image.open(path)
        h = im.width // 2
        for side, box in (("left", (0, 0, h, im.height)), ("right", (h, 0, im.width, im.height))):
            ink_only(im.crop(box)).save(os.path.join(out, f"{name}-{side}.webp"), "WEBP", quality=85, method=6)
    print("完成 →", out)


if __name__ == "__main__":
    if len(sys.argv) != 4:
        sys.exit(__doc__)
    main(*sys.argv[1:])
