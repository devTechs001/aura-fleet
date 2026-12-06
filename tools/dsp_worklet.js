// Physics-driven procedural engine. Runs at the AudioContext's actual sample rate.
// Procedural harmonic voicings, not recorded engines. Kept outside the render
// callback so selecting a vehicle does not allocate per audio sample/block.
const AURA_ENGINE_VOICES={
  om470_i6:[0.56,0.26,0.15,0,1.0,1.0],man_d26:[0.61,0.23,0.17,0,0.93,0.95],
  volvo_d11:[0.53,0.29,0.13,0,1.10,0.91],scania_v8:[0.48,0.22,0.16,0.20,0.86,0.93],
  isuzu_di:[0.48,0.33,0.24,0,1.30,1.25],vintage_om352:[0.52,0.29,0.25,0,1.14,1.20],
  amg_m177_v8:[0.47,0.30,0.25,0.13,1.6,0.8],cummins_isl:[0.59,0.27,0.13,0,1.08,1.05]
};
class AuraEngineProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    this.p = { running: false, firingHz: 30, load: 0, throttle: 0, turbo: 0, backpressure: 0, cabin: 0, bump: 0 };
    this.profile=AURA_ENGINE_VOICES.om470_i6;this.subPhase=0;
    this.phase = 0; this.turboPhase = 0; this.bumpPhase = 0;
    this.hz = 30; this.spool = 0; this.ic1 = 0; this.ic2 = 0; this.cabinLow = 0;
    this.table = new Float32Array(Math.max(48000, Math.ceil(sampleRate * 2)));
    let seed = 0xc0ffee42, lp = 0;
    for (let i = 0; i < this.table.length; i++) {
      seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5;
      const noise = ((seed >>> 0) / 2147483648) - 1;
      const t = i / sampleRate, cycle = (t * 60) % 1;
      const pulse = Math.exp(-cycle * 9) * Math.sin(2 * Math.PI * 60 * t) +
        0.4 * Math.exp(-Math.abs(cycle - 0.12) * 26) * Math.sin(2 * Math.PI * 180 * t);
      lp += (pulse + noise * Math.exp(-cycle * 14) * 0.25 - lp) * 0.4;
      this.table[i] = lp;
    }
    this.grains = Array.from({length:6}, () => ({active:false, age:0, len:0, pos:0, rate:1, amp:0}));
    this.spawn = 0;
    this.delay = new Float32Array(Math.ceil(sampleRate * 0.008)); this.idx = 0;
    this.env = 0; this.lastBump = 0; this.noise = 0x12345678;
    this.port.onmessage = e => { this.p = Object.assign(this.p, e.data);this.profile=AURA_ENGINE_VOICES[this.p.voice]||AURA_ENGINE_VOICES.om470_i6; };
  }
  process(inputs, outputs) {
    const out = outputs[0][0]; if (!out) return true;
    const p = this.p, sr = sampleRate, tau = 2 * Math.PI;
    const load = Math.max(0, Math.min(1, p.load));
    const throttle = Math.max(0, Math.min(1, p.throttle));
    const choke = Math.max(0, Math.min(1, p.backpressure));
    const insulation = Math.max(0, Math.min(1, p.cabin));
    const voice=this.profile;
    const cutoff = (280 + 4520 * Math.pow(load, 1.2))*voice[4];
    const g = Math.tan(Math.PI * Math.min(cutoff, sr * 0.44) / sr), k = 1 / (0.82 + 0.68 * load);
    const a1 = 1 / (1 + g * (g + k)), a2 = g * a1, a3 = g * a2;
    const grainLen = Math.max(128, Math.floor((46 - 20 * Math.min(1, Math.max(0, p.firingHz / 120))) * 0.001 * sr));
    const ca = 1 - Math.exp(-tau * (12000 * (1 - insulation) + 520 * insulation) / sr);
    if (p.bump > this.lastBump + 0.03) this.env = Math.min(1.5, this.env + p.bump - this.lastBump);
    this.lastBump = p.bump;
    for (let i = 0; i < out.length; i++) {
      this.hz += ((p.running ? Math.max(1, p.firingHz) : 0) - this.hz) * Math.min(1, 1 / (sr * 0.006));
      this.spool += ((p.running ? Math.max(0, Math.min(1, p.turbo / 120000)) : 0) - this.spool) / (sr * 0.02);
      this.phase = (this.phase + this.hz / sr) % 1;
      const ph = this.phase * tau;this.subPhase=(this.subPhase+this.hz/(2*sr))%1;
      let v = p.running ? (Math.sin(ph) * voice[0] + Math.sin(ph * 2) * voice[1] + Math.sin(ph * 3) * voice[2] * load + Math.sin(this.subPhase*tau)*voice[3]) * (0.3 + 0.36 * load) : 0;
      this.noise ^= this.noise << 13; this.noise ^= this.noise >>> 17; this.noise ^= this.noise << 5;
      const noise = ((this.noise >>> 0) / 2147483648) - 1;
      if (p.running && this.spawn-- <= 0) {
        this.spawn = Math.max(64, Math.floor(grainLen / 3));
        for (const grain of this.grains) if (!grain.active) {
          grain.active = true; grain.age = 0; grain.len = grainLen;
          grain.pos = ((this.noise >>> 0) / 4294967296) * this.table.length * 0.75;
          grain.rate = Math.max(0.2, Math.min(4.8, p.firingHz / 60));
          grain.amp = (0.28 + 0.34 * load)*voice[5]; break;
        }
      }
      for (const grain of this.grains) if (grain.active) {
        const i0 = Math.floor(grain.pos) % this.table.length, frac = grain.pos - Math.floor(grain.pos);
        const sample = this.table[i0] * (1 - frac) + this.table[(i0 + 1) % this.table.length] * frac;
        v += sample * (0.5 - 0.5 * Math.cos(tau * grain.age / grain.len)) * grain.amp;
        grain.pos = (grain.pos + grain.rate) % this.table.length;
        if (++grain.age >= grain.len) grain.active = false;
      }
      v = Math.tanh(v * (1 + 4.4 * throttle));
      const v3 = v - this.ic2, v1 = a1 * this.ic1 + a2 * v3, v2 = this.ic2 + a2 * this.ic1 + a3 * v3;
      this.ic1 = 2 * v1 - this.ic1; this.ic2 = 2 * v2 - this.ic2; v = v2;
      const delayed = this.delay[this.idx];
      this.delay[this.idx] = Math.max(-2.5, Math.min(2.5, v + delayed * (0.08 + 0.78 * choke)));
      this.idx = (this.idx + 1) % this.delay.length;
      v = v * (1 - 0.4 * (0.08 + 0.86 * choke)) + delayed * (0.08 + 0.86 * choke);
      this.turboPhase = (this.turboPhase + (4000 + 8000 * this.spool) / sr) % 1;
      v += Math.sin(this.turboPhase * tau) * 0.075 * this.spool * this.spool;
      this.bumpPhase = (this.bumpPhase + (48 + 44 * this.env) / sr) % 1;
      v += (Math.sin(this.bumpPhase * tau) * 0.36 + noise * 0.09) * this.env;
      this.env *= Math.exp(-1 / (0.068 * sr));
      this.cabinLow += (v - this.cabinLow) * ca;
      v = (v * (1 - insulation) + this.cabinLow * insulation) * (1 - 0.35 * insulation);
      out[i] = Math.max(-1, Math.min(1, v));
    }
    return true;
  }
}
registerProcessor('aura-engine', AuraEngineProcessor);
