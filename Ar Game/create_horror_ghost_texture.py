from PIL import Image, ImageEnhance, ImageFilter

def create_clean_texture():
    # Load cropped reference face
    im = Image.open('d:/Ar Game/Ar Game/public/textures/horror/ghost_face_ref_cropped.png').convert('RGBA')
    w, h = im.size
    
    # 1. Enhance contrast so dark hair & sockets become deep blacks, and pale skin stays eerie
    enhancer = ImageEnhance.Contrast(im)
    im = enhancer.enhance(1.25)
    
    # 2. Outer border feathering: blend into pure pitch black (#000000)
    # The sides and top are black hair, so they should fade smoothly to black
    # Left and right border fade
    pix = im.load()
    fade_x = 45
    fade_y = 40
    
    for y in range(h):
        for x in range(w):
            r, g, b, a = pix[x, y]
            
            # Distance from left/right edges
            dx = min(x, w - 1 - x)
            # Distance from top edge
            dy_top = y
            # Distance from bottom edge
            dy_bot = h - 1 - y
            
            factor = 1.0
            if dx < fade_x:
                factor = min(factor, dx / float(fade_x))
            if dy_top < fade_y:
                factor = min(factor, dy_top / float(fade_y))
            if dy_bot < 25:
                factor = min(factor, dy_bot / 25.0)
                
            # Darken towards black at edges
            r = int(r * factor)
            g = int(g * factor)
            b = int(b * factor)
            pix[x, y] = (r, g, b, 255)
            
    out_path = 'd:/Ar Game/Ar Game/public/textures/horror/female_ghost_face_clean.png'
    im.save(out_path, 'PNG')
    print('Saved clean horror texture to', out_path, im.size)

if __name__ == '__main__':
    create_clean_texture()
