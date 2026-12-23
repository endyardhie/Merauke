// Transmisi otomatis 5 percepatan (tanpa three): memilih gigi, putaran mesin, dan jeda tenaga saat pindah gigi.
export const IDLE = 780, REDLINE = 4000;
const RATIO = [0, 520, 330, 225, 172, 138], REV = 560; // rpm per m/s
const SHIFT = 0.26, REST = 0.7;                         // lama pindah gigi & jarak minimum antar perpindahan (detik)

export class Gearbox {
  constructor() { this.gear = 1; this.reverse = false; this.rpm = IDLE; this.load = 0; this.pull = 1; this.t = 0; this.rest = 0; }
  get shifting() { return this.t > 0; }
  get label() { return this.reverse ? 'R' : 'D' + this.gear; }

  // v: laju m/s, gas: 0..1. Hasil: pengali tenaga (kecil selama pindah gigi).
  step(h, v, gas, reverse = false) {
    v = Math.abs(v); this.rest -= h; this.t -= h;
    if (reverse !== this.reverse) { this.reverse = reverse; this.gear = 1; }
    if (!reverse && this.t <= 0) {
      const wheel = v * RATIO[this.gear];
      // Gas dalam menahan gigi lebih lama; saat gas dilepas tidak naik gigi (engine brake).
      if (gas > 0.05 && this.gear < 5 && wheel > 1900 + 1500 * gas && this.rest <= 0) this.#shift(1);
      else if (this.gear > 1 && wheel < 1150 + 450 * gas && (this.rest <= 0 || wheel < 900)) this.#shift(-1);
    }
    const busy = this.t > 0;
    this.pull = busy ? 0.12 : 1; this.load = busy ? 0.1 : gas;
    // Kopling hidrolik: dari diam, mesin boleh berputar lebih cepat daripada roda.
    const target = Math.min(REDLINE, Math.max(v * (reverse ? REV : RATIO[this.gear]), IDLE + (busy ? 0 : 1000 * gas)));
    this.rpm += (target - this.rpm) * (1 - Math.exp(-h * (busy ? 14 : 9)));
    return this.pull;
  }
  #shift(d) { this.gear += d; this.t = d > 0 ? SHIFT : SHIFT * 0.6; this.rest = REST; }
}
