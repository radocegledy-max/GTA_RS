"""Reproduce inspected exterior panorama/SRF composites from Colab's photo-cache.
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
    '829_6': ('dff7c1d73ba64cd885d0ec18', '0fdc79c544fd56f1edf98cda96eaa54180f5092adffaeb502f889d2a493a5d62', 3.8),
    '1064_0': ('1123c46a43d96aaf5d9f8962', '3b6ae3ae80f7e40b65ddef1232c902b6b0db983b8b5a52b194567b2661d91054', 3.8),
    '2208_0': ('5302ee014adce8b16002677e', '702eacb6edd3ef7b1d866081575ae7ec0fa02226cb18ef797dbd930ffe3755aa', 2.9),
    '5759_2': ('139559af99ba715d15273a9b', '5734d59ccacfb5219a1df4c13d6b2f890b77c807f08b038535a5cbd4a27fc54d', 2.515),
    '5760_2': ('842ef860da9b57a6e2d06b3d', '934ef745c265b93b39093f897957d72b7bae9a97ef1807f2ba3ade9c1e8571a8', 2.906),
    '5760_3': ('e69b5bc3631c5064a34753cf', '30e053a926b2d6ff82a02d8d7cb4d5aebb06dca9c4bab8d7027aab3fc8d076ba', 2.906),
    '5665_3': ('5f4df0782186d83a590566e8', 'b5d32a7af8da355da162863d06dcfef22a2208c73ee734b80908a3d2511b1368', 2.908),
    '5718_3': ('1ecb0457ec12c78df812dd01', '50050c3ee74a04f785ad5e950078855e71b580af6ade41265a1a0cd43d124f44', 5.549),
    '5942_3': ('0aa5f34f8272587b2cacb4e1', '098edeee49b06691fef6c0b20e361a85f53dd3f10ffdd45e86d39b50eef10463', 5.474),
    '5872_1': ('9830eb125133bf205eaf6beb', '0f0903e42e09bf654693387aa6fd380330a764343b70bada252d737ace8e8be5', 28.979),
    '5872_3': ('808677f17aad3977dcbf56a8', '3d374aee20d227f9bf15edf9d881f500902ea0f766734ee341669160ce0e343f', 28.979),
    '2937_0': ('43484e1c7e102af1b4740daa', 'ec399c17d62e5873a3e4f8bf72f4a16fee585b92210c001af003438e99cea2a1', 3.8),
    '2924_10': ('43484e1c7e102af1b4740daa', 'b81fadab5d04283ea3ac8c9f0dc1892ab20dfdf6443934fe180e976c1c44acb2', 3.8),
    '6258_2': ('ef7a978c41e6e3903ff831dc', '415df71462facbf590abd80ed97ca6fbb60619d34166dbd2d6b4ca7f33d3c15b', 6.1),
    # 3.95 roof datum - 1.069 street - 0.08 flashing at the original
    # acquisition, before fitting the sloping roof of this garage row.
    '6124_1': ('9830eb125133bf205eaf6beb', '4dd47f17dbb2bb7586a838e4463d050f4e353ceedaa45b8c95f6c32d5fe4f2a4', 2.801),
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
        if key == '5942_3':
            # Keep the glazed strip. The lower part is occluded by a vehicle.
            pixels = pixels[8:74,94:367]
        if not cv2.imwrite(str(output/(key+'.jpg')), pixels[:, :, ::-1], [cv2.IMWRITE_JPEG_QUALITY, 96]):
            raise OSError(key)
        frames[key] = dict(left=0, right=1, base=0, top=top, composite=True,
                           batch=batch, correlation=round(scores[key], 5))
        if key == '5942_3':
            width, height = size
            frames[key].update(left=94/width, right=367/width,
                               base=top*(1-74/height), top=top*(1-8/height))
    # Measured in the original plan axis against red and blue gate centres.
    frames['5759_2']['shiftAlong'] = -.4851
    # 5760_2: central upright at pixel 48 aligned to U=1.935 in SRF1.
    frames['5760_2']['shiftAlong'] = -.46
    frames['5718_3']['shiftAlong'] = -.08128
    # As in sobotkaOffices.js, U=4.90 m in the offset scan maps to
    # the centre of the gable on the surveyed plan. Keep the BU outline.
    frames['6258_2']['shiftAlong'] = round(math.dist(*plans[6258][2:4])/2 - 4.9, 5)
    (ROOT/'src/data/wall-blends.json').write_text(json.dumps(frames, indent=2)+'\n')


if __name__ == '__main__':
    publish(Path(sys.argv[1]))
