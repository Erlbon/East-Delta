"""Draws the wood pictures in textures/. No photograph is used: the grain is made from random numbers.
The pictures repeat without a seam. The same numbers always give the same picture.
Run: python scripts/wood.py      (needs numpy and pillow)
"""
from pathlib import Path

import numpy as np
from PIL import Image

SIZE = 1024
OUT = Path(__file__).resolve().parent.parent / 'textures'


def noise(rng, across, along, power=1.0):
    """Smooth noise that repeats at the edges. across and along: the finest detail, in waves for the whole picture."""
    fy = np.fft.fftfreq(SIZE, 1 / SIZE)[:, None]
    fx = np.fft.fftfreq(SIZE, 1 / SIZE)[None, :]
    r = np.hypot(fx / across, fy / along)
    size = np.exp(-r ** 2) / np.maximum(np.hypot(fx, fy), 1) ** power
    size[0, 0] = 0
    n = np.fft.ifft2(np.fft.fft2(rng.standard_normal((SIZE, SIZE))) * size).real
    return n / n.std()


def line(rng, finest, coarsest=1):
    """A row of grain lines that repeats at the edges."""
    f = np.fft.rfftfreq(SIZE, 1 / SIZE)
    size = np.exp(-(f / finest) ** 2) * (f >= coarsest)
    n = np.fft.irfft(np.fft.rfft(rng.standard_normal(SIZE)) * size, SIZE)
    return n / n.std()


def follow(row, bend):
    """Lays a row of grain lines down the picture, bent sideways by bend (pixels)."""
    x = (np.arange(SIZE)[None, :] + bend) % SIZE
    i = np.floor(x).astype(int)
    t = x - i
    return row[i % SIZE] * (1 - t) + row[(i + 1) % SIZE] * t


def colour(value, stops):
    """Turns values from 0 to 1 into colours, from the darkest stop to the lightest."""
    places = np.linspace(0, 1, len(stops))
    return np.stack([np.interp(value, places, [s[c] for s in stops]) for c in range(3)], axis=-1)


def save(pixels, name):
    Image.fromarray(np.clip(pixels + 0.5, 0, 255).astype(np.uint8)).save(OUT / name, quality=92, subsampling=0)


def walnut(rng):
    bend = 9 * noise(rng, 3, 2, 1.2) + 0.9 * noise(rng, 16, 10)
    grain = follow(0.95 * line(rng, 170, 70) + 0.30 * line(rng, 40, 6), bend)
    fibre = noise(rng, 500, 60, 0.0)
    pores = np.clip(noise(rng, 380, 34, 0.0) - 1.55, 0, 1.6)
    shade = noise(rng, 4, 2)
    value = 0.44 + 0.16 * grain + 0.06 * fibre + 0.04 * shade - 0.15 * pores
    return colour(value, [(38, 23, 15), (62, 38, 25), (80, 50, 32), (99, 64, 41), (120, 80, 52)])


def maple(rng):
    bend = 6 * noise(rng, 3, 2, 1.2) + 0.5 * noise(rng, 12, 8)
    grain = follow(1.1 * np.minimum(line(rng, 120, 60), 0.6) + 0.40 * line(rng, 16, 2), bend)
    fibre = noise(rng, 500, 90, 0.0)
    # The faint bands across the grain. They show only in some places.
    where = np.clip(noise(rng, 5, 1.5), 0, 2)
    ripple = noise(rng, 40, 190, 0.0) * where
    value = 0.57 + 0.12 * grain + 0.06 * fibre + 0.04 * ripple + 0.05 * noise(rng, 4, 2)
    return colour(value, [(160, 117, 70), (184, 141, 91), (201, 160, 109), (213, 174, 124), (225, 190, 143)])


if __name__ == '__main__':
    dark = walnut(np.random.default_rng(1917))
    save(dark, 'dark-walnut.jpg')
    save(np.rot90(dark), 'dark-walnut-h.jpg')
    save(maple(np.random.default_rng(59)), 'light-maple.jpg')
