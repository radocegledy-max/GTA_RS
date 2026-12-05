/**
 * Terrain height field shared by the world compiler (Node) and the runtime (browser).
 * Heights are metres relative to the world origin elevation, on a square grid centred on (0, 0).
 * Row 0 is the north edge (smallest z), column 0 the west edge (smallest x).
 */
export class Dem {
  /**
   * @param {{size:number, span:number, heights:Float32Array|Int16Array|number[], scale?:number}} grid
   */
  constructor({ size, span, heights, scale = 1 }) {
    this.size = size;
    this.span = span;
    this.half = span / 2;
    this.cell = span / (size - 1);
    this.h = new Float32Array(size * size);
    for (let i = 0; i < this.h.length; i++) this.h[i] = heights[i] * scale;
  }

  /** Bilinear ground height at world (x, z). Clamped at the world edge. */
  heightAt(x, z) {
    const n = this.size;
    let u = (x + this.half) / this.cell;
    let v = (z + this.half) / this.cell;
    if (u < 0) u = 0; else if (u > n - 1) u = n - 1;
    if (v < 0) v = 0; else if (v > n - 1) v = n - 1;
    let c = Math.floor(u);
    let r = Math.floor(v);
    if (c > n - 2) c = n - 2;
    if (r > n - 2) r = n - 2;
    const fu = u - c;
    const fv = v - r;
    const i = r * n + c;
    const h = this.h;
    return (h[i] * (1 - fu) + h[i + 1] * fu) * (1 - fv) + (h[i + n] * (1 - fu) + h[i + n + 1] * fu) * fv;
  }

  /** Unit surface normal [nx, ny, nz] at world (x, z). */
  normalAt(x, z, out = [0, 1, 0]) {
    const e = this.cell * 0.5;
    const dx = this.heightAt(x - e, z) - this.heightAt(x + e, z);
    const dz = this.heightAt(x, z - e) - this.heightAt(x, z + e);
    const len = Math.hypot(dx, 2 * e, dz);
    out[0] = dx / len;
    out[1] = (2 * e) / len;
    out[2] = dz / len;
    return out;
  }
}
