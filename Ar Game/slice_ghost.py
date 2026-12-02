from PIL import Image
import os

img_path = r"C:\Users\Pranav Unde\.gemini\antigravity\brain\590614a5-046e-4f41-8bf2-d4cd464d9aa5\.user_uploaded\media_1795603447046_ad54c989.jpg"
img = Image.open(img_path).convert("RGB")
w, h = img.size
print(f"Image size: {w}x{h}")

# In the image:
# Eyes are at y ~ 420
# Nose is at y ~ 490 - 550
# Upper lip and upper teeth are at y ~ 570 - 610
# Mouth opening / lower teeth are at y ~ 610 - 640
# Chin / neck is at y ~ 640 - 1024
# Split line at mouth cavity: y = 605

# Clean "horror navi" watermark in lower chin (y: 685-715, x: 310-440)
import numpy as np
arr = np.array(img)
for y in range(685, 715):
    for x in range(310, 440):
        t = (y - 685) / 30.0
        c_top = arr[680, x, :3]
        c_bot = arr[720, x, :3]
        interpolated = (1.0 - t) * c_top + t * c_bot
        arr[y, x, :3] = (0.25 * arr[y, x, :3] + 0.75 * interpolated).astype(np.uint8)

cleaned = Image.fromarray(arr, "RGB")
out_dir = r"d:\Ar Game\Ar Game\public\textures\horror"

# 1. Full seamless face
cleaned.save(os.path.join(out_dir, "female_ghost_full.jpg"), "JPEG", quality=95)

# 2. Upper face: from y=0 to y=610 (upper lip & upper teeth)
upper = cleaned.crop((0, 0, w, 610))
upper.save(os.path.join(out_dir, "ghost_upper_slice.jpg"), "JPEG", quality=95)
print(f"Upper slice: {upper.size}")

# 3. Lower jaw: from y=605 to y=1024 (lower teeth, chin, neck)
lower = cleaned.crop((0, 605, w, h))
lower.save(os.path.join(out_dir, "ghost_lower_slice.jpg"), "JPEG", quality=95)
print(f"Lower slice: {lower.size}")

print("Slices saved successfully!")
