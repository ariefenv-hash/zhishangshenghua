#!/usr/bin/env python3
"""perf_assets.py — 生成性能优化所需静态资源
1) grain PNG 平铺 (120x120, 可无缝拼接的双倍频值噪声, 替代 SVG feTurbulence pattern)
2) PWA 图标 (192/512 + maskable + apple-touch-icon 180)
"""
import base64
import io
import math
import os

import numpy as np
from PIL import Image, ImageDraw

OUT = "/home/z/my-project/public/game"
ICON_DIR = os.path.join(OUT, "icons")
os.makedirs(ICON_DIR, exist_ok=True)

# ---------------------------------------------------------------
# 1) 可平铺纸纹 (近似原 feTurbulence fractalNoise bf=0.9 oct=2 的视觉效果)
#    原实现: RGB 恒定 (0.25,0.2,0.15), alpha = 0.35 * noise  → 棕色斑点
# ---------------------------------------------------------------
def tileable_noise(size, lo_hz, hi_hz, seed):
    """FFT 频域滤波生成周期性噪声 (天然无缝平铺)"""
    rng = np.random.default_rng(seed)
    white = rng.standard_normal((size, size))
    spec = np.fft.fft2(white)
    fy = np.fft.fftfreq(size)[:, None]
    fx = np.fft.fftfreq(size)[None, :]
    r = np.sqrt(fx * fx + fy * fy)  # 归一化频率 0..0.5
    mask = np.zeros((size, size))
    # 保留 [lo_hz, hi_hz] 频段 (0.5 = 最高频/2px 波长)
    keep = (r >= lo_hz) & (r <= hi_hz)
    mask[keep] = 1.0
    part = np.fft.ifft2(spec * mask).real
    std = part.std()
    return part / (std if std > 1e-9 else 1.0)

def make_grain(size=120):
    # 八度1: 波长 4~16px 的细颗粒; 八度2: 波长 2~5px 的更细噪点
    o1 = tileable_noise(size, 1 / 24.0, 1 / 5.0, seed=7)
    o2 = tileable_noise(size, 1 / 5.0, 0.5, seed=11)
    n = 0.62 * o1 + 0.38 * o2
    n = (n - n.min()) / (n.max() - n.min())          # 0..1, 均值约 0.5
    alpha = (n * 0.35 * 255).astype(np.uint8)         # 峰值 0.35, 与原 matrix 一致
    alpha = (alpha // 8) * 8                          # 量化 32 级, 大幅提升 PNG 压缩率(噪点上无视觉差异)
    rgba = np.zeros((size, size, 4), dtype=np.uint8)
    rgba[..., 0] = 64    # 0.25*255
    rgba[..., 1] = 51    # 0.20*255
    rgba[..., 2] = 38    # 0.15*255
    rgba[..., 3] = alpha
    img = Image.fromarray(rgba, "RGBA")
    return img

grain = make_grain()
grain_path = os.path.join(OUT, "img")
os.makedirs(grain_path, exist_ok=True)
grain.save(os.path.join(grain_path, "grain.png"), optimize=True)
buf = io.BytesIO()
grain.save(buf, format="PNG", optimize=True)
b64 = base64.b64encode(buf.getvalue()).decode()
with open("/home/z/my-project/scripts/grain_b64.txt", "w") as f:
    f.write(b64)
print(f"grain.png: {buf.tell()} bytes, base64 {len(b64)} chars")

# ---------------------------------------------------------------
# 2) PWA 图标 — 七巧板母题 (与 favicon 同构: 双三角 + 旋转方块)
# ---------------------------------------------------------------
MOTIF = [  # (polygon, color) 在 32x32 视箱内
    ([(2, 30), (30, 30), (16, 16)], "#c26847"),   # 大三角(橙红)
    ([(2, 30), (16, 16), (2, 2)], "#d3a44a"),     # 三角(金)
    ([(16, 16), (21.5, 10.5), (27, 16), (21.5, 21.5)], "#7fa39e"),  # 菱形(青)
]

def draw_icon(size, content_ratio, rounded=False):
    """content_ratio: 母题占画布比例 (maskable 需更小, 内容留在内 66% 安全区)"""
    canvas = size
    img = Image.new("RGBA", (canvas, canvas), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    # 纸色底
    if rounded:
        m = canvas * 0.02
        d.rounded_rectangle([m, m, canvas - m, canvas - m], radius=canvas * 0.19,
                            fill="#f7efdc")
    else:
        d.rectangle([0, 0, canvas, canvas], fill="#f7efdc")
    # 母题: 32 视箱 → 映射到 content 区域
    box = canvas * content_ratio
    off = (canvas - box) / 2
    s = box / 32.0
    for pts, color in MOTIF:
        pp = [(off + x * s, off + y * s) for x, y in pts]
        d.polygon(pp, fill=color)
    # 细描边 (纸片边缘感)
    for pts, color in MOTIF:
        pp = [(off + x * s, off + y * s) for x, y in pts]
        d.line(pp + [pp[0]], fill="#6b5636", width=max(1, int(canvas * 0.004)), joint="curve")
    return img

# 常规图标 (启动器自行遮罩, 全出血纸底)
draw_icon(512, 0.74, rounded=False).save(os.path.join(ICON_DIR, "icon-512.png"), optimize=True)
draw_icon(192, 0.74, rounded=False).save(os.path.join(ICON_DIR, "icon-192.png"), optimize=True)
# maskable: 内容收进中心 66% 安全区
draw_icon(512, 0.56, rounded=False).save(os.path.join(ICON_DIR, "icon-maskable-512.png"), optimize=True)
draw_icon(192, 0.56, rounded=False).save(os.path.join(ICON_DIR, "icon-maskable-192.png"), optimize=True)
# iOS apple-touch-icon (180, iOS 自动圆角, 全出血)
draw_icon(180, 0.76, rounded=False).save(os.path.join(ICON_DIR, "apple-touch-icon.png"), optimize=True)

for f in sorted(os.listdir(ICON_DIR)):
    p = os.path.join(ICON_DIR, f)
    print(f"{f}: {os.path.getsize(p)} bytes")
print("OK")
