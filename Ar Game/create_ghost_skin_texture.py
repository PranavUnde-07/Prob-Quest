import math
from PIL import Image, ImageDraw, ImageFilter

def create_ghost_skin_texture():
    # 1024x1024 UV map texture for the sculpted 3D head and jaw
    width = 1024
    height = 1024
    
    # Base: sickly pale desaturated corpse skin (#8c969e)
    im = Image.new('RGB', (width, height), (140, 150, 158))
    draw = ImageDraw.Draw(im)
    
    # 1. Subtle skin mottling and organic tonal variations
    # Forehead slightly paler (#9da8b0)
    draw.ellipse([250, 80, 774, 380], fill=(157, 168, 176))
    
    # 2. Deep blackened sunken orbital eye sockets (centered around x=370, 654, y=410)
    # Left eye socket hollow
    for r in range(120, 20, -5):
        alpha = int(255 * (1 - r / 120))
        shade = max(8, 140 - int(132 * (1 - r / 120)))
        draw.ellipse([370 - r, 410 - r*0.85, 370 + r, 410 + r*0.85], fill=(shade, shade, shade + 3))
    
    # Right eye socket hollow
    for r in range(120, 20, -5):
        alpha = int(255 * (1 - r / 120))
        shade = max(8, 140 - int(132 * (1 - r / 120)))
        draw.ellipse([654 - r, 410 - r*0.85, 654 + r, 410 + r*0.85], fill=(shade, shade, shade + 3))

    # Bruised purplish-black rings around the sockets
    for r in range(135, 110, -5):
        draw.ellipse([370 - r, 410 - r*0.88, 370 + r, 410 + r*0.88], outline=(45, 38, 52), width=3)
        draw.ellipse([654 - r, 410 - r*0.88, 654 + r, 410 + r*0.88], outline=(45, 38, 52), width=3)

    # 3. Gaunt cheek hollows & contour shadows beneath cheekbones (x ~ 260, 764, y ~ 540)
    for r in range(110, 10, -10):
        shade = max(40, 140 - int(95 * (1 - r / 110)))
        draw.ellipse([260 - r*0.7, 540 - r, 260 + r*0.7, 540 + r], fill=(shade, shade, shade + 2))
        draw.ellipse([764 - r*0.7, 540 - r, 764 + r*0.7, 540 + r], fill=(shade, shade, shade + 2))

    # 4. Nose bridge shading and nostril hollows (center x=512, y=430 to 520)
    # Nasal bridge highlight
    draw.polygon([(498, 380), (526, 380), (532, 510), (492, 510)], fill=(162, 172, 180))
    # Nose tip highlight
    draw.ellipse([490, 500, 534, 536], fill=(168, 178, 185))
    # Nostril depressions
    draw.ellipse([468, 525, 492, 545], fill=(30, 28, 34))
    draw.ellipse([532, 525, 556, 545], fill=(30, 28, 34))

    # 5. Sinister Wide Grin & Dark Lip Creases (y=620, stretching from x=320 to x=704)
    # Stretched mouth aperture void (#050508)
    draw.chord([320, 580, 704, 730], start=0, end=180, fill=(6, 6, 8))
    # Pale/dark lip borders
    draw.arc([310, 570, 714, 650], start=0, end=180, fill=(40, 36, 42), width=8)
    draw.arc([310, 620, 714, 740], start=0, end=180, fill=(35, 32, 38), width=6)
    # Mouth corners curling up towards cheekbones
    draw.line([(320, 610), (280, 575)], fill=(32, 28, 35), width=7)
    draw.line([(704, 610), (744, 575)], fill=(32, 28, 35), width=7)

    # 6. Chin gaunt highlight & jawline contours
    draw.ellipse([450, 740, 574, 820], fill=(150, 160, 168))
    # Mandible hollow
    draw.arc([240, 600, 784, 860], start=15, end=165, fill=(50, 48, 56), width=18)

    # 7. Apply gentle Gaussian blur to blend tonal transitions seamlessly
    im = im.filter(ImageFilter.GaussianBlur(radius=4.5))

    # Re-stamp sharp mouth void and nostril details over blurred base
    draw = ImageDraw.Draw(im)
    draw.chord([330, 595, 694, 720], start=0, end=180, fill=(3, 3, 5))
    draw.ellipse([472, 528, 490, 544], fill=(15, 14, 18))
    draw.ellipse([534, 528, 552, 544], fill=(15, 14, 18))

    # 8. Save texture
    out_path = 'd:/Ar Game/Ar Game/public/textures/horror/female_ghost_3d_skin.png'
    im.save(out_path, format='PNG')
    print('Saved skin texture to', out_path)

if __name__ == '__main__':
    create_ghost_skin_texture()
