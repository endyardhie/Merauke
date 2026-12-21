// Menentukan kapan nama jalan baru ditampilkan: harus stabil `holdSec` dan beda dari yang terakhir.
export class StreetTracker {
  constructor(holdSec = 0.7) { this.hold = holdSec; this.shown = null; this.cand = null; this.since = 0; }
  update(name, t) {
    if (name == null) return null;
    if (name !== this.cand) { this.cand = name; this.since = t; return null; }
    if (t - this.since >= this.hold && name !== this.shown) { this.shown = name; return name; }
    return null;
  }
}
