"""Reproduce the two inspected exterior panorama/SRF composites from Colab's photo-cache.
Each key is a specific projection, not permission to import other frames from its batch.
"""
from pathlib import Path
import hashlib
import json
import math
import sys
import cv2
import numpy as np

ROOT = Path(__file__).resolve().parents[1]
# batch digest, decoded RGB checksum, measured image height in metres
ACCEPTED = {
    '6258_2': ('ef7a978c41e6e3903ff831dc', '415df71462facbf590abd80ed97ca6fbb60619d34166dbd2d6b4ca7f33d3c15b', 6.1),
    '5778_0': ('171a5fdaf9d2dbce6e6ee3f6', '34a582e36a9c370097c5d07cf15b38e0b78f09e94b76019f13a1cc0a4fd0766c', 11.31)
}


def publish(source):
    plans = {b['i']: b['p'] for path in ('public/data/rs-buildings-3d.json', 'src/data/sobotka.json')
             for b in json.loads((ROOT/path).read_text())}
    output = ROOT/'public/textures/wall-reviews'
    existing = json.loads((ROOT/'src/data/wall-reviews.json').read_text())
    frames = {}
    for key, (batch, digest, top) in ACCEPTED.items():
        i, wall = map(int, key.split('_'))
        plan = plans[i]
        length = math.dist(plan[wall], plan[(wall+1) % len(plan)])
        with np.load(source/(batch+'.npz'), allow_pickle=False) as data:
            scores, _ = json.loads(data['info'].item())
            rgb = data[key]
        if (key in existing or rgb.dtype != np.uint8 or scores[key] <= .45
                or hashlib.sha256(rgb.tobytes()).hexdigest() != digest
                or rgb.shape != (min(256, round(top*20)), min(512, round(length*20)), 3)):
            raise ValueError(f'Projection differs from reviewed pixels or wall dimensions: {key}')
        # The accumulator caps W and H separately. Resample to equal metres
        # per pixel for the gallery, never magnifying the measured resolution.
        scale = min(rgb.shape[1]/length, rgb.shape[0]/top)
        size = (round(length*scale), round(top*scale))
        pixels = cv2.resize(rgb, size, interpolation=cv2.INTER_AREA)
        if not cv2.imwrite(str(output/(key+'.jpg')), pixels[:, :, ::-1], [cv2.IMWRITE_JPEG_QUALITY, 96]):
            raise OSError(key)
        frames[key] = dict(left=0, right=1, base=0, top=top, composite=True,
                           batch=batch, correlation=round(scores[key], 5))
    # As in sobotkaOffices.js, U=4.90 m in the offset scan maps to
    # the centre of the gable on the surveyed plan. Keep the BU outline.
    frames['6258_2']['shiftAlong'] = round(math.dist(*plans[6258][2:4])/2 - 4.9, 5)
    (ROOT/'src/data/wall-blends.json').write_text(json.dumps(frames, indent=2)+'\n')


if __name__ == '__main__':
    publish(Path(sys.argv[1]))
