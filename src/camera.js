// Kamera: mengikuti mobil dari belakang dengan pegas halus, atau duduk di kursi sopir.
import * as THREE from 'three';

const MODES = [{ name: 'Kamera dekat', dist: 7, height: 2.9 }, { name: 'Kamera jauh', dist: 12, height: 4.8 }, { name: 'Kamera pengemudi', cabin: true }];
const FOV = 62;

export class ChaseCamera {
  constructor(camera, mesh) { this.camera = camera; this.mesh = mesh; this.mode = 0; this.look = new THREE.Vector3(); this.tmp = new THREE.Vector3(); this.first = true; this.t = 0; }
  // Mulai dari posisi kamera sekarang, lalu melayang ke belakang mobil.
  from(car) { this.look.set(car.x, 1.2, car.z); this.first = false; }
  get cabin() { return !!MODES[this.mode].cabin; }
  toggle() {
    this.mode = (this.mode + 1) % MODES.length; this.apply();
    return MODES[this.mode].name;
  }
  // Dipanggil juga setelah ganti kendaraan.
  apply(on = this.cabin) {
    const u = this.mesh.userData; u.setCabin(on); document.body.classList.toggle('cabin', on && u.closed); this.camera.near = on ? 0.2 : 0.5; this.camera.updateProjectionMatrix();
    this.first = true;
  }
  update(dt, car, steer = 0, offRoad = false) {
    const m = MODES[this.mode], c = this.camera, { eye, look, cam, body } = this.mesh.userData, fast = Math.min(1, Math.abs(car.speed) / 25); this.t += dt * (4 + 30 * fast);
    // Makin kencang pandangan makin lebar; di tanah kasar kamera sedikit berguncang.
    const fov = FOV + (m.cabin ? 3 : 9) * fast * fast, shake = (offRoad ? 0.035 : 0.004) * fast * (m.cabin ? 0.4 : 1);
    if (Math.abs(fov - c.fov) > 0.05) { c.fov += (fov - c.fov) * Math.min(1, dt * 4); c.updateProjectionMatrix(); }
    const jx = Math.sin(this.t * 1.7) * shake, jy = Math.sin(this.t * 2.9 + 1) * shake;
    if (m.cabin) {
      body.updateWorldMatrix(true, false);
      c.position.set(eye[0] + jx, eye[1] + jy, eye[2]).applyMatrix4(body.matrixWorld);
      this.turn = (this.turn ?? 0) + (steer * 2.6 - (this.turn ?? 0)) * Math.min(1, dt * 5); // menoleh ke arah belok
      c.lookAt(this.tmp.set(look[0] - this.turn, look[1], look[2]).applyMatrix4(body.matrixWorld));
      return;
    }
    const fx = -Math.sin(car.heading), fz = -Math.cos(car.heading), d = m.dist * cam[0] + 3 * fast;
    const tx = car.x - fx * d, tz = car.z - fz * d, ty = m.height + cam[1] + d * 0.08;
    const k = this.first ? 1 : 1 - Math.exp(-4 * dt), p = c.position;
    p.set(p.x + (tx - p.x) * k, p.y + (ty - p.y) * k + jy, p.z + (tz - p.z) * k);
    const lk = this.first ? 1 : 1 - Math.exp(-8 * dt);
    this.look.lerp(this.tmp.set(car.x + fx * 4, cam[2], car.z + fz * 4), lk);
    c.lookAt(this.look);
    this.first = false;
  }
}
