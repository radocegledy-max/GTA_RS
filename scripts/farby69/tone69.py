"""How the game shows a paint on a sunlit plaster wall, and the paint for a wanted look.

The game multiplies the paint by the light on the wall, applies the ACES film
curve of three.js and writes sRGB. LIGHT (per channel, exposure and plaster
texture included) was fitted to renders of twelve known paints on 44 houses
(scripts/farby69/README.md); shown() agrees with those renders to about 3 in
CIE Lab. paint() inverts it.
"""
import numpy as np

PLASTER = np.array([.882, .855, .795])
LIGHT = np.array([2.327, 2.123, 1.644])
A_IN = np.array([[.59719, .35458, .04823], [.07600, .90834, .01566], [.02840, .13383, .83777]])
A_OUT = np.array([[1.60475, -.53108, -.07367], [-.10208, 1.10813, -.00605], [-.00327, -.07276, 1.07602]])


def lin(c):
    c = np.asarray(c, float)/255
    return np.where(c <= .04045, c/12.92, ((c+.055)/1.055)**2.4)


def srgb(c):
    c = np.clip(np.asarray(c, float), 0, 1)
    return np.where(c <= .0031308, c*12.92, 1.055*c**(1/2.4)-.055)*255


def aces(c):
    v = np.asarray(c, float) @ A_IN.T
    v = (v*(v+.0245786)-.000090537)/(v*(.983729*v+.4329510)+.238081)
    return np.clip(v @ A_OUT.T, 0, 1)


def tint(paint):
    """Vertex colour the game gives a paint (sRGB 0..255), as wallColors69.js."""
    return np.minimum(1.6, lin(paint)/PLASTER)


def shown(paint, light=None):
    """sRGB of the sunlit wall in the render for a paint (sRGB 0..255)."""
    return srgb(aces(tint(paint)*PLASTER*(LIGHT if light is None else light)))


def paint(look, light=None):
    """Paint (sRGB 0..255) whose sunlit wall the game shows as `look`; the nearest one when it cannot."""
    look = np.asarray(look, float)
    best = np.clip(look, 1, 255).astype(float)
    step = 64.
    err = lambda p: np.sum((shown(p, light)-look)**2)
    e = err(best)
    while step >= .5:
        moved = False
        for d in np.array([[1, 0, 0], [0, 1, 0], [0, 0, 1], [1, 1, 1], [1, 1, 0], [0, 1, 1]], float):
            for s in (step, -step):
                q = np.clip(best+s*d, 0, 255)
                f = err(q)
                if f < e-1e-9:
                    best, e, moved = q, f, True
        if not moved:
            step /= 2
    return best
