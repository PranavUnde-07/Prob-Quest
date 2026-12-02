from PIL import Image, ImageFilter

def prepare_textures():
    im = Image.open('C:/Users/Pranav Unde/.gemini/antigravity/brain/590614a5-046e-4f41-8bf2-d4cd464d9aa5/.user_uploaded/media_1795603447046_ad54c989.jpg')
    
    # Face bounding box in original image
    # Original is (576, 1024)
    # The face is from x=48 to x=528, y=120 to y=840
    # Mouth line is around y=610
    
    # Upper face: forehead, eyes, nose, cheekbones, upper teeth
    # y from 120 to 625
    upper_crop = im.crop((48, 120, 528, 625)).convert('RGBA')
    
    # Lower jaw: lower teeth, chin, gaunt jawline, throat
    # y from 615 to 840
    lower_crop = im.crop((48, 615, 528, 840)).convert('RGBA')
    
    # Clean feathering on edges so hair blends into dark 3D hair meshes
    w_u, h_u = upper_crop.size
    alpha_u = Image.new('L', (w_u, h_u), 255)
    # Fade left and right borders slightly
    for x in range(w_u):
        edge_dist = min(x, w_u - 1 - x)
        if edge_dist < 40:
            factor = int(255 * (edge_dist / 40.0))
            for y in range(h_u):
                curr = alpha_u.getpixel((x, y))
                alpha_u.putpixel((x, y), min(curr, factor))
    # Fade top border
    for y in range(30):
        factor = int(255 * (y / 30.0))
        for x in range(w_u):
            curr = alpha_u.getpixel((x, y))
            alpha_u.putpixel((x, y), min(curr, factor))
    upper_crop.putalpha(alpha_u)

    w_l, h_l = lower_crop.size
    alpha_l = Image.new('L', (w_l, h_l), 255)
    # Fade left, right, bottom borders
    for x in range(w_l):
        edge_dist = min(x, w_l - 1 - x)
        if edge_dist < 35:
            factor = int(255 * (edge_dist / 35.0))
            for y in range(h_l):
                curr = alpha_l.getpixel((x, y))
                alpha_l.putpixel((x, y), min(curr, factor))
    for y in range(h_l - 30, h_l):
        factor = int(255 * ((h_l - 1 - y) / 30.0))
        for x in range(w_l):
            curr = alpha_l.getpixel((x, y))
            alpha_l.putpixel((x, y), min(curr, factor))
    lower_crop.putalpha(alpha_l)

    upper_path = 'd:/Ar Game/Ar Game/public/textures/horror/ghost_3d_upper_face.png'
    lower_path = 'd:/Ar Game/Ar Game/public/textures/horror/ghost_3d_lower_jaw.png'
    
    upper_crop.save(upper_path, 'PNG')
    lower_crop.save(lower_path, 'PNG')
    print('Saved upper face:', upper_crop.size)
    print('Saved lower jaw:', lower_crop.size)

if __name__ == '__main__':
    prepare_textures()
