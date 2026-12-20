/**
 * A cantilevered balcony in wall-local metres. The finished floor meets
 * the door threshold at "base". Geometry is shared by the instancing pools.
 * All structural dimensions stay fixed between storeys of a vertical stack.
 */
export function apartmentBalcony(box, u, base, width, seed, floor=0, panel='balconyPanel') {
  if (!Number.isFinite(width) || width < 1.8) return;

  // Mix consecutive floor/column IDs without depending on traversal order.
  let bits = Math.imul(seed ^ (seed >>> 16), 0x7feb352d);
  bits = Math.imul(bits ^ (bits >>> 15), 0x846ca68b);
  bits = (bits ^ (bits >>> 16)) >>> 0;
  const cap = (bits & 48) === 0 ? 'balconyIron' : 'trimWhite';
  const side = width / 2 - .065; // centreline of each side return
  const front = 1.085;           // centreline of the front posts
  const post = .046;
  const span = 2 * side + post;
  const railBottom = 1.045;

  // Continuous concrete slab, embedded 2 cm into wall so rear face never Z-fights at z=0.
  box('trimWhite', u, base - .085, .57, width, .17, 1.18);
  box('balconyIron', u, base - .133, 1.163, width - .022, .014, .01);

  // The posts terminate flush against the underside of the handrail.
  for (const x of [u - side, u, u + side]) {
    box('balconyIron', x, base + railBottom / 2, front, post, railBottom, .06);
  }
  for (const sign of [-1, 1]) {
    const x = u + sign * side;
    // Two separate front sheets keep the rib spacing close to that of
    // the side sheets. Their vertical seams sit inside the steel posts.
    box(panel, u + sign * side / 2, base + .526, front, side - post + .004, .84, .026);
    box(panel, x, base + .526, .529, .026, .84, 1.058);
    box('balconyIron', x, base + .09, .529, .044, .038, 1.058);
    box(cap, x, base + 1.0725, .525, .065, .055, 1.05);
  }
  box('balconyIron', u, base + .09, front, span, .038, .054);
  box('balconyIron', u, base + .958, front, span, .03, .048);
  box(cap, u, base + 1.0725, front, 2 * side + .065, .055, .07);

  bits ^= Math.imul(floor, 0x846ca68b);
  const detail = (bits >>> 8) & 255;
  const sign = (bits & 64) ? 1 : -1;
  if (detail < 40) {
    // A rail-mounted trough on the inside, with a folded rim over the
    // handrail. Use staggered clumps so neighbouring boxes vary in silhouette.
    const x = u + sign * .49 * side;
    const z = front - .121;
    const length = Math.min(.69, side * .76);
    box('balconyClay', x, base + 1.015, z, length, .176, .18);
    box('balconyClay', x, base + 1.114, z + .032, length + .026, .028, .256);
    for (let i = -1; i <= 1; i++) {
      const h = .07 + ((bits >>> (20 + 3 * i)) & 7) * .014;
      box('balconyLeaf', x + i * length * .31, base + 1.121 + h / 2,
        z + i * .023, length * .34, h, .146);
    }
  } else if (detail < 65 && width >= 3.24) {
    // Only the wider bays have enough solid wall beside a 1.6 m opening.
    const x = u + sign * (side - .36);
    box('trimWhite', x, base + 1.69, .14, .63, .48, .28);
    box('winFrameDark', x, base + 1.69, .286, .52, .372, .018);
    for (let i = -1; i <= 1; i++) {
      box('trimWhite', x, base + 1.69 + i * .092, .30, .53, .018, .014);
    }
  }
}
