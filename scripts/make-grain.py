"""Writes assets/images/grain.png: a small tileable film-grain texture (white noise in the alpha
channel) laid over hero areas at colors.grainOpacity.  python3 scripts/make-grain.py"""
import os, random
from PIL import Image

random.seed(7)
N = 160
img = Image.new('LA', (N, N))
img.putdata([(255, max(0, min(255, int(random.gauss(110, 70))))) for _ in range(N * N)])
img.save(os.path.join(os.path.dirname(__file__), '..', 'assets', 'images', 'grain.png'), optimize=True)
