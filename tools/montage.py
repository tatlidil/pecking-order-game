# python3 tools/montage.py <dir> <out-prefix> [per-sheet]
import sys, glob, os
from PIL import Image
d, out = sys.argv[1], sys.argv[2]
per = int(sys.argv[3]) if len(sys.argv) > 3 else 6
files = sorted(glob.glob(os.path.join(d, '*.png')))
for k in range(0, len(files), per):
    ims = [Image.open(f) for f in files[k:k+per]]
    ims = [i.resize((i.width * 2 // 5, i.height * 2 // 5)) for i in ims]
    m = Image.new('RGB', (sum(i.width for i in ims) + 6 * len(ims), max(i.height for i in ims)), 'white')
    x = 0
    for i in ims:
        m.paste(i, (x, 0)); x += i.width + 6
    m.save(f'{out}-{k // per + 1}.png')
    print(f'{out}-{k // per + 1}.png', [os.path.basename(f) for f in files[k:k+per]])
