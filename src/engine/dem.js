/**
 * Exact bilinear elevation & surface-normal sampler for Rimavská Sobota DEM.
 * Shared by terrain mesh, buildings, roads, trees, vehicles, and pedestrian so
 * NOTHING can ever sink through or float above the ground.
 */
import south from '../data/south-dem.json' with {type:'json'};
import west from '../data/sobotka-dem.json' with {type:'json'};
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
    // Keep the original samples and coordinate frame intact. Match the
    // RTK-corrected boundary over the last four cells of the new survey.
    if(this.res===west.rows && this.half===-west.z0 && this.centerMeters===west.center_m){
      this.west=new Float32Array(west.h);
      for(let r=0;r<this.res;r++){
        const end=(r+1)*west.cols-1;
        const dy=this.h[r*this.res]-this.west[end];
        for(let i=0;i<4;i++){
          const t=1-i/4;
          this.west[end-i]+=dy*t*t*(3-2*t);
        }
      }
      this.south=new Float32Array(south.h);
      // The seam reuses the already corrected central and west samples.
      for(let c=0;c<south.cols;c++){
        this.south[c]=this.heightAt(south.x0+south.step*c,south.z0);
      }
    }
  }

  /** Local Y height in meters at world (x, z) — exact bilinear interpolation. */
  heightAt(x, z) {
    const res = this.res;
    if (z>this.half && this.south) {
      const zSeam = south.z0 + south.step * (south.rows - 1);
      const u=THREE.MathUtils.clamp((x-south.x0)/south.step,0,south.cols-1);
      const v=THREE.MathUtils.clamp((Math.min(z, zSeam)-south.z0)/south.step,0,south.rows-1);
      const j=Math.min(south.rows-2,Math.floor(v)),i=Math.min(south.cols-2,Math.floor(u));
      const k=j*south.cols+i,t=u-i;
      const at=n=>this.south[n]*(1-t)+this.south[n+1]*t;
      const hBase = at(k)*(1-v+j)+at(k+south.cols)*(v-j);
      const raised = this.aerialGround?.delta(x, z) ?? 0;
      if (z <= zSeam) return hBase + raised;
      // Smooth C1 continuation south from Včelinec (z=2205) to Vodná nádrž Kurinec (z=3966..4693).
      const dz = z - zSeam;
      const blend = Math.min(1, dz / 900);
      const s = blend * blend * (3 - 2 * blend);
      // Flat basin at -4.2 m around the lake (x=-870..200, z=3960..4700) and -3.4 m on the north pool terrace.
      const dxLake = Math.max(0, Math.abs(x + 335) - 560);
      const hill = Math.min(14, (dxLake * dxLake) / 95000);
      const target = -4.2 + hill + (z < 3980 ? Math.min(1.4, (3980 - z) * 0.0012) : 0);
      return (hBase + raised) * (1 - s) + target * s;
    }
    const extension=x < -this.half && this.west;
    const cols=extension?west.cols:res;
    const u = extension ? THREE.MathUtils.clamp((x-west.x0)/west.step,0,cols-1)
      : THREE.MathUtils.clamp((x + this.half) / this.span, 0, 1) * (res - 1);
    const v = THREE.MathUtils.clamp((z + this.half) / this.span, 0, 1) * (res - 1);
    const c0 = Math.min(cols - 2, Math.floor(u));
    const r0 = Math.min(res - 2, Math.floor(v));
    const fu = u - c0;
    const fv = v - r0;
    const h = extension || this.h;
    const i00 = r0 * cols + c0;
    const h00 = h[i00];
    const h10 = h[i00 + 1];
    const h01 = h[i00 + cols];
    const h11 = h[i00 + cols + 1];
    const base = (h00 * (1 - fu) + h10 * fu) * (1 - fv) + (h01 * (1 - fu) + h11 * fu) * fv;
    // The local city mesh adds a triangular correction without changing
    // any of the survey registration grid samples.
    return base+(this.narcisovaGround?.delta(x,z)??0)+(this.westWorksGround?.delta(x,z)??0)
      +(this.kosickaPumpGround?.delta(x,z)??0)+(this.aerialGround?.delta(x,z)??0);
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
