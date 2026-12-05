/**
 * World frame: metres, x = east, y = up, z = south, origin at a fixed WGS84 point.
 * A local tangent-plane approximation: error is below 1 m across the ~6 km world.
 */
const M_PER_DEG_LAT = 111320;

export function makeGeo(origin) {
  const mPerDegLon = M_PER_DEG_LAT * Math.cos((origin.lat * Math.PI) / 180);
  return {
    origin,
    toWorld(lat, lon) {
      return { x: (lon - origin.lon) * mPerDegLon, z: -(lat - origin.lat) * M_PER_DEG_LAT };
    },
    toLatLon(x, z) {
      return { lat: origin.lat - z / M_PER_DEG_LAT, lon: origin.lon + x / mPerDegLon };
    },
  };
}

/** Even-odd point-in-polygon test for a ring of [x, z] pairs. */
export function pointInRing(x, z, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0], zi = ring[i][1];
    const xj = ring[j][0], zj = ring[j][1];
    if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}
