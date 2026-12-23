// Fisika mobil arcade (tanpa three). Depan = (-sin h, -cos h), kanan = (cos h, -sin h).
import { BOUNDS } from './geo.js';
import { Gearbox } from './gearbox.js';
import { SHOP } from './shop.js';

const OFF = 0.56, MAX_R = 6; // di luar jalan: 56% laju puncak
const REVERSE = 4, ROLL = 1.2;

export function clampToBounds(x, z) {
  return [Math.min(BOUNDS.maxX - 20, Math.max(BOUNDS.minX + 20, x)), Math.min(BOUNDS.maxZ - 20, Math.max(BOUNDS.minZ + 20, z))];
}

const turnFactor = (v) => (v < 8 ? v / 8 : Math.max(0.45, 1 - 0.55 * (v - 8) / 17));

export class CarPhysics {
  // spec: kendaraan dari shop.js (laju puncak, tarikan, rem, belok, ukuran).
  constructor(x, z, heading, spec = SHOP.vehicle[0]) { this.spec = spec; this.x = x; this.z = z; this.heading = heading; this.speed = 0; this.lat = 0; this.slip = 0; this.wet = 0; this.box = new Gearbox(); }

  // resolve(car) dipanggil tiap sub-langkah agar frame panjang tidak menembus bangunan tipis.
  step(dt, input, offRoad, resolve) {
    const total = Math.min(dt, 0.25), n = Math.max(1, Math.ceil(total * 60 - 1e-9)), h = total / n;
    for (let i = 0; i < n; i++) { this.#sub(h, input, offRoad); resolve?.(this); }
  }

  #sub(h, { throttle, brake, steer, handbrake }, offRoad) {
    const S = this.spec, max = S.max * (offRoad ? OFF : 1);
    let v = this.speed;
    const rev = v < -0.1 || (v <= 0.1 && brake > 0 && !throttle); // saat mundur, tombol rem = gas
    const pull = this.box.step(h, v * 25 / S.max, rev ? brake : throttle, rev);
    if (throttle > 0 && v >= -0.1) v += S.accel * pull * throttle * Math.max(0, 1 - v / max) * h;
    if (brake > 0) {
      if (v > 0.1) v = Math.max(0, v - S.brake * (1 - 0.32 * this.wet) * brake * h);
      else v = Math.max(-MAX_R, v - REVERSE * brake * (1 + v / MAX_R) * h);
    }
    if (throttle > 0 && v < -0.1) v = Math.min(0, v + S.brake * throttle * h); // gas saat mundur = rem
    const drag = ROLL + (offRoad ? 1.5 : 0) + (handbrake ? 4 : 0);
    if (!throttle && !brake || handbrake) v = Math.sign(v) * Math.max(0, Math.abs(v) - drag * h);
    if (v > max) v = Math.max(max, v - 6 * h); // keluar jalan saat ngebut: melambat ke batas
    this.speed = v;

    // Belok: arah hadap berputar, kecepatan lama diuraikan ke kerangka baru.
    const yaw = steer * S.turn * turnFactor(Math.abs(v)) * Math.sign(v) * h * (handbrake ? 1.35 : 1);
    if (yaw) {
      const s = Math.sin(this.heading), c = Math.cos(this.heading);
      const vx = -s * this.speed + c * this.lat, vz = -c * this.speed - s * this.lat;
      this.heading += yaw;
      const s2 = Math.sin(this.heading), c2 = Math.cos(this.heading);
      this.speed = -s2 * vx - c2 * vz;
      this.lat = c2 * vx - s2 * vz;
    }
    const sharp = Math.abs(steer) > 0.7 && Math.abs(this.speed) > 15;
    const grip = (handbrake ? 1.2 : sharp ? 5 : 14) * (1 - 0.45 * this.wet); // jalan basah: ban lebih mudah meluncur
    this.lat *= Math.exp(-grip * h);
    const speedAbs = Math.hypot(this.speed, this.lat);
    this.slip = Math.min(1, Math.abs(this.lat) / Math.max(3, speedAbs) * 2.5);

    const s = Math.sin(this.heading), c = Math.cos(this.heading);
    this.x += (-s * this.speed + c * this.lat) * h;
    this.z += (-c * this.speed - s * this.lat) * h;
  }

  // Tabrakan dengan normal (nx, nz): buang komponen kecepatan yang menabrak.
  applyHit(nx, nz) {
    const fx = -Math.sin(this.heading), fz = -Math.cos(this.heading);
    this.speed *= 1 - 0.8 * Math.abs(fx * nx + fz * nz);
    this.lat *= 0.5;
  }
}
