"""Generate measured floor modules for repeating apartment blocks in Rimavská Sobota.

Rows transcribed from the unobstructed storeys of the rs-scan-facades atlas
and the matching LiDAR wall projections. Measurements are approximate metres
along the original rs-buildings-3d.p edge. Transfer a row only to homologous
walls on buildings of the same plan. Scale bay positions to the surveyed span,
keeping sash dimensions fixed. Missing edges have no prescription.
"""
import json
from math import dist
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
PLANS = {b["i"]: b["p"] for b in json.loads(
    (ROOT / "public/data/rs-buildings-3d.json").read_text())}
rows = {}


def row(i, edge, floors, span, openings=(), balconies=()):
    plan = PLANS[i]
    length = dist(plan[edge], plan[(edge + 1) % len(plan)])
    key = f"{i}_{edge}"
    assert key not in rows
    assert .80 < length / span < 1.11, (key, length, span)
    windows = [[round(x * length / span, 2), w] for x, w in openings]
    end = 0
    for x, w in windows:
        assert x - w / 2 >= end + .16, (key, length, windows)
        end = x + w / 2
    assert end <= length - .16, (key, length, windows)
    for k in balconies:
        assert 1.31 <= windows[k][0] <= length - 1.31
    rows[key] = dict(windows=windows, balconies=list(balconies), floors=floors)


# Malohontská. The two broad sides (2200_9, 2200_19) are mirrored.
# The shorter returns are best resolved on 2319, 2200 and 1205.
for block, start in [(2319, 2), (2318, 2), (2317, 2), (2200, 7), (2199, 7),
                     (1205, 7), (1206, 7), (4044, 7), (2320, 16)]:
    def tower(offset, *args):
        row(block, (start + offset) % 24, 13, *args)

    tower(0, 6.6, [(1.6, 2.67)])
    for d in (1, 11):
        tower(d, 9, [(3.12, 2.21), (6.82, 2.21)])
    tower(2, 23.4, [(4.96, 2.15), (8.67, 2.12), (12.28, 2.11), (15.94, 2.09)], [0, 3])
    for d in (3, 13):
        tower(d, 9, [(2.28, 2.2), (5.91, 2.2)])
    tower(7, 3.75)
    tower(12, 23.4, [(7.21, 2.2), (10.81, 2.2), (14.46, 2.2), (18.16, 2.2)], [0, 3])
    tower(14, 6.6, [(5, 2.67)])


# Sídlisko Rimava, compare elevations of 2311 with 2234 and 2236.
for block in (2311, 2234, 2236):
    for j in ([1, 5] if block == 2311 else [0, 4]):
        row(block, j, 12, 16, [(2.65, 3), (6.32, 2.36), (9.86, 2.8), (13.41, 2.4)], [1, 3])
    side = [(2.69, 2.55), (6.15, 2.55), (9.7, 2.55), (13.47, 1.94), (17.1, 1.94)]
    for j in ([4] if block == 2311 else [3, 7]):
        row(block, j, 12, 24.3, side, [0, 1])
    for j in ([3, 7] if block == 2311 else [2, 6]):
        row(block, j, 12, 4.6)
row(2311, 8, 12, 12.1, side[:3], [0, 1])


# Rožňavská and Sídlisko Rimava. Edge order varies with the origin of
# the cadastral polygon. Reference walls include 3326_5 and 3818_10.
for block, edges in [
    (3326, (1, 3, 5, 11, 12, 17)), (3818, (0, 2, 4, 9, 10, 15)),
    (3330, (3, 5, 7, 12, 13, 2)), (2316, (2, 4, 6, 11, 12, 0)),
    (2530, (1, 3, 5, 10, 11, 0)), (2315, (10, 13, 15, 3, 4, 9)),
    (2313, (4, 6, 8, 13, 14, 3)), (3324, (11, 13, 15, 4, 5, 10)),
    (2314, (0, 2, 4)), (2314, (6, 8, 10))
]:
    row(block, edges[0], 11, 11.8, [(6.19, 2.05), (10.1, 1.37)], [0])
    row(block, edges[1], 11, 3.6)
    row(block, edges[2], 11, 11.8, [(1.99, 1.37), (5.76, 2.1), (9.63, 1.39)], [1])
    if len(edges) == 6:
        row(block, edges[3], 11, 7.7, [(1.03, 1.4), (4.38, 1.4)])
        row(block, edges[4], 11, 27, [(5.9, 2.16), (9.58, 1.45), (13, 1.51),
                                     (16.6, 1.45), (20.15, 2.16), (24.11, 1.4)], [0, 4])
        row(block, edges[5], 11, 7.7, [(1.5, 1.4), (4.96, 1.4)])


# Rimava 1062 and 1065. Strongest matches are 2310_7, 2310_11,
# 2310_58, 2309_30 and 2350_3 through 2350_105. The long blocks have
# four normal bays opposite two central loggias flanked by windows.
def strip(i, edges, span, centres, balconies=(), floors=8):
    for j in edges:
        row(i, j, floors, span, [(x, 2.2) for x in centres], balconies)


for block, fronts, backs, ends in [
    (2310, [3, 7, 11, 15, 78, 82, 86], [28, 34, 40, 46, 52, 58, 64], [19, 74]),
    (2309, [9, 13], [], [5, 17]),
    (2350, [3, 7, 15, 89, 97, 101, 105], [34, 42, 46, 51, 56, 61, 70], [23, 81]),
]:
    strip(block, fronts, 16.3, [2.57, 6.2, 9.91, 13.52])
    strip(block, backs, 13.9, [1.86, 5.37, 8.97, 12.52], [1, 2])
    strip(block, ends, 8.4, [2.32, 5.99])
strip(2310, [71], 7.7, [1.85, 5.36], [1])
strip(2310, [21], 6.9, [2.04, 5.55], [0])
strip(2309, [3], 7.7, [1.85, 5.36], [1])
strip(2309, [20], 8, [1.53, 5.14], [0])
strip(2309, [26, 30], 15.3, [1.61, 5.13, 8.61, 12.37], [1, 2])
strip(2350, [25], 7.7, [2.74, 6.34], [0])
strip(2350, [79], 7.6, [1.59, 5.32], [1])
strip(2350, [11, 19, 85, 93], 12.6, [2.48, 6.11, 9.74])
strip(2350, [30, 38, 66, 75], 10.3, [1.82, 5.32, 8.97], [1])
strip(2350, [80], 13.6, [7.6])



# J. Bodona, photos 915_2/17/21, 918_4/8/12/22 and lidar 921.
# Each bank repeats the same ~3.6 m centres, with the loggias on one side.
for j in (1, 26):
    row(915, j, 9, 13.5)
strip(915, [0, 27, 39], 8, [2.05, 5.65], floors=9)
strip(915, [2], 7.9, [2.54, 6.14], [0], 9)
strip(915, [11, 25], 8, [1.85, 5.45], [1], 9)
strip(915, [13], 6.6, [1.41, 5.01], [0], 9)
strip(915, [41], 6.3, [1.36, 4.95], floors=9)
strip(915, [7, 17, 21], 14.2, [1.67, 5.26, 8.86, 12.46], [1, 2], 9)
strip(915, [31, 35, 45], 14.2, [1.72, 5.32, 8.92, 12.52], floors=9)
row(918, 3, 9, 6.4)
strip(918, [0, 28, 36], 7.8, [2.44, 6.04], floors=9)
strip(918, [4], 7.8, [1.64, 5.24], [0], 9)
strip(918, [8], 14.1, [1.38, 4.98, 8.58, 12.18], [1, 2], 9)
strip(918, [12, 22], 10.6, [1.39, 4.99, 8.59], [1], 9)
strip(918, [16, 26], 7.8, [1.43, 5.03], [1], 9)
strip(918, [32, 42], 10.7, [2.06, 5.66, 9.26], floors=9)
strip(918, [46], 14.2, [2.04, 5.64, 9.24, 12.84], floors=9)
row(921, 36, 9, 15)
strip(921, [0], 9.2, [1.4, 5], floors=9)
strip(921, [37], 10.9, [2.9, 6.5], floors=9)
strip(921, [41], 13.1, [3.77, 7.37, 10.97], floors=9)
strip(921, [45, 55, 57], 7.4, [1.68, 5.28], floors=9)
strip(921, [51, 61, 65], 14.8, [1.45, 5.05, 8.65, 12.25], floors=9)



# P. Dobšinského. The photo of the entrance and side walls of 2376
# is cropped at the sixth residential row. LiDAR reveals eight over the service floor.
for block, start in [(2376, 1), (3081, 3)]:
    row(block, start, 9, 13.6, [(8.5, 1.06)])
    row(block, start + 2, 9, 13.6, [(4.91, 1.06)])
    strip(block, [start + 1], 37.5, [2.05, 5.65, 12.86, 16.46,
                                   20.06, 23.66, 30.86, 34.46], floors=9)
strip(2376, [0], 28.1, [4.1, 7.7, 11.3, 14.9, 18.5, 22.1, 25.7], [1, 2, 6], 9)
strip(2376, [4], 9.4, [2.75, 6.35], [0], 9)
strip(3081, [2], 7.5, [1.73, 5.33], [1], 9)
strip(3081, [6], 7.6, [2.61, 6.21], [0], 9)
strip(3081, [11], 13.3, [1.52, 5.12, 8.72, 12], [1, 2], 9)

# Rimava 1063. Narrow glazed staircase at the joint of 1276_0 and 1.
strip(1276, [0], 17, [2.27, 5.87, 9.47, 13.07], floors=8)
strip(1276, [1], 12.6, [3.59, 7.19, 10.79], floors=8)
strip(1276, [3], 8.2, [2.16, 5.76], floors=8)
row(1276, 4, 8, 12.9)
strip(1276, [5], 7.6, [2.12, 5.72], [0], 8)
strip(1276, [9], 10.6, [1.34, 4.94, 8.54], [1], 8)
strip(1276, [21], 8.9, [2, 5.6], floors=8)

# Long uninterrupted walls on Por. Ušiaka, T. Vansovej and
# L. Novomeského. Paired loggias are recognizable in the coloured
# point cloud. Every storey keeps the phase measured at mid-height.
def slab(i, edge, span, start, count, balconies):
    windows = [(start + 3.61 * k, 2.11 if k in balconies else 1.64)
               for k in range(count)]
    row(i, edge, 9, span, windows, balconies)


slab(928, 41, 89.5, 1.39, 25, [2, 4, 6, 10, 12, 13, 15, 19, 21])
slab(927, 53, 69, 1.38, 19, [1, 4, 6, 8, 12, 14, 16])
slab(927, 45, 21.6, 2.19, 6, [2, 4])
slab(933, 13, 55.7, 1.44, 15, [1, 2, 4, 8, 10, 12])
row(928, 40, 9, 14.7, [(6.52, 1.3)])
row(929, 0, 9, 11.2)
row(929, 1, 9, 10.3, [(2.41, 1.38), (6.02, 1.38), (8.64, 1.95)], [2])
row(929, 6, 9, 11, [(1.37, 1.48), (4.98, 1.72), (8.59, 1.48)])
row(929, 10, 9, 14.8, [(1.2, 1.47), (4.81, 2.01), (8.42, 1.47),
                      (12.03, 1.47)], [1])

# Kirejevská, Česká, Dr. V. Clementisa and L. Novomeského. Narrower
# windows frame the wide nursery/living room bays on the entrance side.
# On the other side the red or ochre vertical strips in the LiDAR
# mark deep loggias. Retain the setbacks in the original footprints.
def bays(i, edges, span, centres, wide=(), balconies=(), floors=9):
    for j in edges:
        row(i, j, floors, span, [(x, 2.08 if k in wide or k in balconies else 1.48)
                                 for k, x in enumerate(centres)], balconies)


for i, edges, span in [(853, [20], 13), (854, [13], 11.7), (855, [45], 12.7),
                       (856, [0], 12.4)]:
    for j in edges:
        row(i, j, 9, span)
row(850, 17, 9, 13, [(6.52, 1.28)])
bays(850, [4], 7.7, [3, 6.54], [0])
slab(850, 0, 21.9, 1.61, 6, [2, 4])
slab(850, 8, 14.1, 2.03, 4, [1, 2])
slab(850, 12, 9.8, 2.05, 2, [])
slab(850, 16, 23.5, 3.66, 6, [1, 3])
bays(853, [19], 6.8, [1.12, 4.77], [1])
bays(853, [26], 5.7, [3.96], [0])
bays(853, [28], 10.5, [1.92, 5.4, 8.97], [], [0, 2])
bays(853, [7], 13.6, [1.24, 4.85, 8.46, 12.07], [1, 2])
bays(853, [13], 10.1, [1.35, 4.96, 8.57], [1])

slab(854, 4, 43.7, 1.74, 11, [1, 3, 7, 9, 10])
bays(854, [8], 11.2, [1.79, 5.4, 9.01], [1])
bays(854, [12], 8.1, [1.97, 5.58], [0], [1])
bays(854, [14], 7.4, [2.67, 6.18], [0])
bays(854, [20], 9.5, [1.04, 4.5, 8.02], [1])
bays(854, [27], 12.4, [3.86, 7.47, 11.08], [1])
bays(854, [33], 10, [1.37, 4.98, 8.59], [1])
bays(854, [39], 13.1, [1.29, 4.84, 8.41, 12], [1, 2])
bays(854, [45], 11.4, [1.93, 5.54], [0])

bays(855, [8], 10.1, [1.8, 5.41, 9.02], [1])
bays(855, [20, 32], 13.8, [1.75, 5.36, 8.97, 12.58], [1, 2])
bays(855, [48, 56, 64, 72], 7, [1.76, 5.37], [1], [0])
bays(855, [50, 58, 66], 7.6, [1.89, 5.5], [0])
bays(855, [54, 62, 70], 7.5, [1.77, 5.38], [1])
bays(855, [52, 60, 68], 10.5, [1.64, 5.25, 8.86], [], [0, 2])

bays(856, [5, 21], 6.4, [1.26, 4.65], [0, 1])
bays(856, [9], 6.9, [1.22, 4.69], [0])
bays(856, [13], 8.1, [1.75, 5.4], [0, 1])
bays(856, [17], 9.8, [1.25, 4.78, 8.31], [0], [2])
bays(856, [3, 7, 19, 23], 8, [2.05, 5.66], [], [0])
bays(856, [11], 10.3, [1.52, 5.13, 8.74], [], [0, 2])
bays(856, [15], 7.2, [1.48, 5.09], [], [0])
bays(856, [27], 7.1, [3.41])
bays(856, [33, 57], 10.4, [2.04, 5.65, 9.26], [1])
bays(856, [39], 10, [1.43, 5.04, 8.65], [1])
bays(856, [45], 14.1, [1.52, 5.13, 8.74, 12.35], [1, 2])
bays(856, [51], 9.3, [1.38, 4.88, 8.38], [1])
bays(856, [63], 6.6, [1.14, 4.71], [1])
row(857, 11, 7, 14.3)
bays(857, [12], 8.9, [2.52, 6.13], [0, 1], floors=7)
bays(857, [18], 13.4, [1.47, 5.04, 8.61, 12.18], [1, 2], floors=7)

# L. Svobodu. Stairwell glazing is clear in photo 930_12. Opposite
# balconies are measured on the full-height cloud at 10–20 m.
bays(930, [2, 10, 18], 13.8, [2.07, 5.68, 9.29, 12.71], [1, 2])
bays(930, [6, 14, 22], 10.4, [2.05, 5.66, 9.27], [1])
row(930, 12, 9, 5.3, [(3.2, 1.26)])
bays(930, [67], 7.8, [3.25, 6.84], [0])
bays(930, [37], 14.6, [2.38, 5.99, 9.6], [1], [2])
bays(930, [47, 56], 14.7, [1.97, 5.58, 9.19, 12.8], [], [1, 2])
bays(930, [65], 8, [1.42, 4.94], [0], [1])

bays(931, [1], 6.9, [1.83, 5.44], [0])
bays(931, [5], 7.8, [1.94, 5.55], [1])
row(931, 7, 9, 6.4, [(4.28, 1.14)])
bays(931, [9], 14.1, [2.1, 5.71, 9.32, 12.93], [1, 2])
slab(931, 23, 42.4, 3.16, 11, [0, 2, 6, 8, 9])
slab(931, 24, 15, 3.9, 3, [])
bays(931, [21], 7.2, [1.01, 4.62], [1])
row(931, 22, 9, 11.7)
bays(931, [25], 8.6, [3.43, 6.99], [0], [1])

# A larger central opening with a pair of flanking windows appears
# repeatedly at the entrance. The opposite loggias project beyond
# the plane and appear red on the full-height 935 and 936 point clouds.
bays(935, [0], 10.4, [1.42, 5.03, 8.64], [1])
bays(935, [6], 7.7, [1.54, 5.15], [1])
bays(935, [30], 13.7, [1.81, 5.42, 9.03, 12.64], [1, 2])
bays(935, [8], 8.3, [3.09, 6.7], [], [0])
bays(935, [12], 11.2, [2.28, 5.89, 9.5], [1])
bays(935, [16], 11.1, [1.96, 5.57, 9.18], [], [1])
bays(936, [14, 26, 38], 14, [1.95, 5.56, 9.17, 12.78], [1, 2])
bays(936, [50], 8, [1.94, 5.55], [1])
row(936, 51, 9, 12.5)
bays(936, [52], 7.8, [2.13, 5.74], [1], [0])
bays(936, [56, 65, 73, 81], 11.2, [2.09, 5.7, 9.31], [1])
bays(936, [61, 77], 14.5, [1.91, 5.52, 9.13, 12.74], [], [1])
bays(936, [69], 14.9, [1.81, 5.42, 9.03, 12.64], [1, 2])

# 4055. Continuous 110 m south/east elevation. Twelve balcony stacks,
# five interior pairs and two at the ends. Source side has plain returns.
row(4055, 0, 9, 13.1)
row(4055, 29, 9, 13.9)
strip(4055, [1], 8.1, [2.33, 5.94], floors=9)
strip(4055, [6, 10, 14, 18, 23], 14.2, [1.45, 5.06, 8.67, 12.28], floors=9)
strip(4055, [28], 7.8, [1.66, 5.27], floors=9)
strip(4055, [30], 109.8, [2.51 + 3.61 * j for j in range(30)],
      [0, 4, 5, 9, 10, 14, 15, 19, 20, 24, 25, 29], 9)

# Sídlisko Rimava 1063/35, loggias clear on edge 0 and 8. The glass
# stair cores on 15 have a narrower grid than the flanking openings.
strip(1277, [0], 7.3, [1.53, 5.14], [0])
strip(1277, [4], 14, [1.36, 4.97, 8.58, 12.19], [1, 2])
strip(1277, [8], 10.4, [1.34, 4.95, 8.56], [1])
strip(1277, [13], 7.6, [1.38, 4.99], [1])
row(1277, 15, 8, 47.8, [(2.73 + j * 3.61, 2.45 if j in [2, 6, 11] else 2.13)
                        for j in range(13)])


# P. Dobšinského. Entrances 2354_1, 2356_0, 2358_1, 2361_1 and 2363_0
# share ten bays. The two central stair windows visible on the rear
# have a smaller width. End returns differ between the neighbouring rows.
for i, edge, span, start in [(2354, 1, 37.4, 1.93), (2356, 0, 36.6, 2.37),
                             (2358, 1, 37.6, 1.86), (2361, 1, 37.4, 1.91),
                             (2363, 0, 38, 2.42)]:
    strip(i, [edge], span, [start + j * 3.61 for j in range(10)], [0, 4, 5, 9], 6)
for i, edge, start in [(2356, 6, 3.08), (2358, 3, 2.91), (2361, 3, 2.94),
                       (2363, 2, 2.73)]:
    row(i, edge, 6, 37.5, [(start + j * 3.61, 1.53 if j in [2, 7] else 2.10)
                           for j in range(10)])
for i, edge, x in [(2354, 0, 4.53), (2354, 2, 8.26), (2356, 7, 4.89),
                   (2358, 2, 8.33), (2361, 0, 5.34), (2361, 2, 8.18)]:
    row(i, edge, 6, 13.6, [(x, 1.11)])
strip(2354, [3], 11.7, [2.83, 6.44, 10.05], floors=6)
strip(2354, [4], 25.8, [1.89 + j * 3.61 for j in range(7)], floors=6)
row(2355, 4, 4, 20.2, [(5.23, 1.19), (6.84, 1.19), (11.15, 1.13),
                       (14.98, 1.15), (16.52, 1.15)])
# The diagonal sequence of balconies here is not a continuous stack.
# Record just the stable window axes instead of inventing balcony columns.
strip(2377, [0], 10.5, [2.81, 6.42], floors=8)
strip(2377, [1], 27.1, [3.08 + j * 3.61 for j in range(7)], floors=8)
strip(2377, [3], 37.6, [2.68 + j * 3.61 for j in range(10)], floors=8)


# Opposite long elevation of Bodona 1702/12. The scan shows paired
# stacks facing away from the projecting cores, not on the stair side.
bays(921, [2, 35], 8.8, [2.41, 5.94], balconies=[1])
bays(921, [6, 20, 30], 12.35, [2.55, 6.15, 9.75], balconies=[1])
bays(921, [10], 14.8, [1.71, 5.3, 8.89, 12.48], balconies=[1, 2])
bays(921, [16], 9.7, [1.35, 4.93, 8.52], balconies=[1])
bays(921, [26], 8.5, [2.23, 5.84], balconies=[0])
bays(933, [5, 9], 10.2, [1.46, 5.06, 8.67], balconies=[1])
bays(933, [57], 15, [1.9, 5.5, 9.1, 12.7], balconies=[1, 2])

# Rožňavská 859/20, 862/32 and 861/28. On the flat elevation the
# four red/white balcony stacks are at about 7, 21, 32 and 46 m.
for block, flat, ends, middle, floors in [
    (3329, 3, [1, 5], 9, 5), (3332, 9, [7, 11], 2, 5),
    (3333, 11, [0, 9], 5, 5), (3335, 11, [9, 13], 4, 4)
]:
    bays(block, [flat], 52, [2.9,6.85,10.7,15.6,20.86,24.21,27.87,31.65,
                             36.5,41.02,45.55,49.05], balconies=[1,4,7,10], floors=floors)
    bays(block, ends, 12, [2.04,5.88,9.78], balconies=[1], floors=floors)
    bays(block, [middle], 22.4, [1.95,5.75,9.6,12.83,16.57,20.29],
         balconies=[1,4], floors=floors)

# The 57 m section has a solid staggered entrance side (3327)
# and four loggias on the unbroken 57 m wall (3325 and 3327).
for block, flat, ends, middle, floors in [
    (3323, 3, [1, 5], [9, 14], 6), (3325, 2, [0, 4], [8, 12], 5),
    (3327, 3, [1, 5], [9, 13], 5)
]:
    bays(block, [flat], 57.4, [2.33,6.07,9.8,13.8,17.4,21.21,25.19,28.80,
          32.4,36.16,40,43.56,47.51,51.25,54.91], balconies=[1,5,9,13], floors=floors)
    bays(block, ends, 8.11, [2.2,5.87], floors=floors)
    bays(block, middle, 16.8, [1.78,5,8.36,11.74,15.09], floors=floors)

# Školská 879–883. Balconies in the outer bays and a double central
# stack can be seen particularly clearly on 2597_7, 2613_11 and 2616_8.
for block, front in [(2597,7),(2603,0),(2613,11),(2616,8)]:
    bays(block,[front],36,[2.42,5.75,9.05,12.57,16.11,19.65,23.18,26.8,30.23,33.73],
         balconies=[0,4,5,9],floors=4)
for block, ends, centre in [(2598,[1,9],5),(2629,[2,10],6)]:
    bays(block,ends,8.08,[2.19,5.81],balconies=[0],floors=4)
    bays(block,[centre],17.15,[2.16,5.58,8.62,11.77,15.13],balconies=[1,3],floors=4)

# Družstevná. Narrower perpendicular wing is part of the same building.
# Transfer the two sets of four bright panels on the 32 m long wing.
for block, normal, turn in [(2483,8,6),(2484,3,1),(2486,11,13),(2487,7,9)]:
    bays(block,[normal],32.2,[1.92,5.57,8.95,12.51,16,19.48,23.1,26.64,30.32],
         balconies=[1,4,7],floors=4)
    bays(block,[turn],17.5,[2.14,5.53,8.79,12.20,15.56],balconies=[0,4],floors=4)


if __name__ == "__main__":
    output = ROOT / "src/data/block-survey.json"
    output.write_text(json.dumps(rows, separators=(",", ":")) + "\n")
