// Cuaca (tanpa three): kapan hujan turun, seberapa basah jalan, dan kapan kilat menyambar.
export const WEATHERS = ['otomatis', 'hujan', 'cerah'];
export const WEATHER_LABEL = { otomatis: 'Otomatis', hujan: 'Hujan', cerah: 'Cerah' };
// Uniform bersama untuk semua permukaan yang bisa basah.
export const WET = { uWet: { value: 0 }, uRain: { value: 0 }, uTime: { value: 0 } };

export class Weather {
  // rain 0..1: derasnya sekarang; wet 0..1: basahnya jalan; flash 0..1: terang kilat.
  constructor(mode = 'otomatis', rnd = Math.random) {
    this.rnd = rnd; this.rain = this.wet = this.flash = 0; this.raining = false; this.power = 1;
    this.timer = 45 + rnd() * 40; this.strike = 8; this.boom = null; this.setMode(mode);
  }
  setMode(mode) { this.mode = mode; if (mode === 'otomatis') this.timer = Math.max(this.timer, 30); }
  update(dt) {
    const out = { turn: null, thunder: 0 }, was = this.raining, r = this.rnd;
    if (this.mode === 'otomatis') {
      if ((this.timer -= dt) <= 0) {
        this.raining = !was; this.timer = this.raining ? 100 + r() * 80 : 180 + r() * 180;
        if (this.raining) this.power = 0.55 + r() * 0.45; // kadang gerimis, kadang deras
      }
    } else { this.raining = this.mode === 'hujan'; if (this.raining) this.power = 1; }
    if (this.raining !== was) out.turn = this.raining ? 'mulai' : 'reda';
    const goal = this.raining ? this.power : 0, step = dt / 7;
    this.rain = Math.abs(goal - this.rain) <= step ? goal : this.rain + Math.sign(goal - this.rain) * step;
    this.wet = Math.max(0, Math.min(1, this.wet + (this.rain > 0.1 ? this.rain * dt / 12 : -dt / 60)));
    this.flash *= Math.exp(-dt * 4);
    if (this.rain > 0.75 && (this.strike -= dt) <= 0) { // satu kilatan lembut, bukan kedipan berulang
      const delay = 0.6 + r() * 2.8; this.flash = 1; this.strike = 14 + r() * 26; this.boom = { in: delay, near: 1 - delay / 4.5 };
    }
    if (this.boom && (this.boom.in -= dt) <= 0) { out.thunder = this.boom.near; this.boom = null; }
    return out;
  }
}
