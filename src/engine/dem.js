/**
 * Exact bilinear elevation & surface-normal sampler for Rimavská Sobota DEM.
 * Shared by terrain mesh, buildings, roads, trees, vehicles, and pedestrian so
 * NOTHING can ever sink through or float above the ground.
 */
import {applyGarageGrade} from './garageGrade.js';
import * as THREE from 'three';

export class DemField {
  constructor(demJson) {
    this.res = demJson.res;
    this.span = demJson.span;
    this.half = demJson.span * 0.5;
    this.centerMeters = demJson.center_m || 209.08;
    this.h = new Float32Array(demJson.h);
    applyGarageGrade(this,demJson);
  }

  /** Local Y height in meters at world (x, z) — exact bilinear interpolation. */
  heightAt(x, z) {
    const res = this.res;
    const u = THREE.MathUtils.clamp((x + this.half) / this.span, 0, 1) * (res - 1);
    const v = THREE.MathUtils.clamp((z + this.half) / this.span, 0, 1) * (res - 1);
    const c0 = Math.min(res - 2, Math.floor(u));
    const r0 = Math.min(res - 2, Math.floor(v));
    const fu = u - c0;
    const fv = v - r0;
    const h = this.h;
    const i00 = r0 * res + c0;
    const h00 = h[i00];
    const h10 = h[i00 + 1];
    const h01 = h[i00 + res];
    const h11 = h[i00 + res + 1];
    return (h00 * (1 - fu) + h10 * fu) * (1 - fv) + (h01 * (1 - fu) + h11 * fu) * fv;
  }

  /** Ground height including cobblestone plaza / asphalt road surface offset (+0.15m). */
  surfaceAt(x, z) {
    return this.heightAt(x, z) + 0.14;
  }

  /** Real meters above sea level (m n. m.). */
  elevationASL(x, z) {
    return this.centerMeters + this.heightAt(x, z);
  }

  /** Smooth surface normal vector at (x, z) for pitching/rolling cars on hills. */
  normalAt(x, z, out = new THREE.Vector3()) {
    const eps = 2.0;
    const hx0 = this.heightAt(x - eps, z);
    const hx1 = this.heightAt(x + eps, z);
    const hz0 = this.heightAt(x, z - eps);
    const hz1 = this.heightAt(x, z + eps);
    return out.set(hx0 - hx1, 2 * eps, hz0 - hz1).normalize();
  }
}
