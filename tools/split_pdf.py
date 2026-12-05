#!/usr/bin/env python3
"""
把 InDesign 輸出的跨頁 PDF 切成單頁圖片，放進 pages/ 資料夾。

規則（右翻書）：
  - 單頁的 PDF 頁 → 直接當成一頁
  - 跨頁的 PDF 頁（寬度是單頁兩倍）→ 先取「右半」，再取「左半」
    （右翻書跨頁時，頁碼小的在右邊）

需要：poppler（pdftoppm）與 Pillow
  macOS：brew install poppler && pip3 install pillow

用法：
  python3 tools/split_pdf.py 內頁.pdf
  python3 tools/split_pdf.py 內頁.pdf --dpi 220 --quality 82
"""
import argparse, glob, os, shutil, subprocess, sys, tempfile
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("pdf")
    ap.add_argument("--dpi", type=int, default=220)
    ap.add_argument("--quality", type=int, default=82)
    ap.add_argument("--out", default=os.path.join(ROOT, "pages"))
    a = ap.parse_args()

    tmp = tempfile.mkdtemp()
    try:
        subprocess.run(["pdftoppm", "-r", str(a.dpi), "-png", a.pdf,
                        os.path.join(tmp, "r")], check=True)
        files = sorted(glob.glob(os.path.join(tmp, "r-*.png")))
        imgs = [Image.open(f).convert("RGB") for f in files]
        single_w = min(i.width for i in imgs)

        os.makedirs(a.out, exist_ok=True)
        for old in glob.glob(os.path.join(a.out, "p*.webp")):
            os.remove(old)

        n = 0
        def save(im):
            nonlocal n
            n += 1
            im.save(os.path.join(a.out, f"p{n:03d}.webp"), "WEBP",
                    quality=a.quality, method=6)

        for im in imgs:
            if im.width > single_w * 1.5:          # 跨頁
                half = im.width // 2
                save(im.crop((half, 0, im.width, im.height)))  # 右半 = 小頁碼
                save(im.crop((0, 0, half, im.height)))         # 左半
            else:
                save(im)
        print(f"完成：共 {n} 頁 → {a.out}")
        print(f"記得把 js/config.js 裡的 pageCount 設成 {n}")
    finally:
        shutil.rmtree(tmp, ignore_errors=True)


if __name__ == "__main__":
    sys.exit(main())
