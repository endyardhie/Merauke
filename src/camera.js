// Kamera orang ketiga yang mengikuti mobil dengan pegas halus.
import * as THREE from 'three';

const MODES = [{ dist: 7, height: 2.9 }, { dist: 12, height: 4.8 }];

export class ChaseCamera {
  constructor(camera) { this.camera = camera; this.mode = 0; this.look = new THREE.Vector3(); this.tmp = new THREE.Vector3(); this.first = true; }
  // Mulai dari posisi kamera sekarang, lalu melayang ke belakang mobil.
  from(car) { this.look.set(car.x, 1.2, car.z); this.first = false; }
  toggle() { this.mode = (this.mode + 1) % MODES.length; }
  update(dt, car) {
    const m = MODES[this.mode], fx = -Math.sin(car.heading), fz = -Math.cos(car.heading);
    const d = m.dist + 3 * Math.min(1, Math.abs(car.speed) / 25);
    const tx = car.x - fx * d, tz = car.z - fz * d, ty = m.height + d * 0.08;
    const k = this.first ? 1 : 1 - Math.exp(-4 * dt);
    const c = this.camera.position;
    c.set(c.x + (tx - c.x) * k, c.y + (ty - c.y) * k, c.z + (tz - c.z) * k);
    const lk = this.first ? 1 : 1 - Math.exp(-8 * dt);
    this.look.lerp(this.tmp.set(car.x + fx * 4, 1.2, car.z + fz * 4), lk);
    this.camera.lookAt(this.look);
    this.first = false;
  }
}
