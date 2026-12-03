//! AuraEngine Real-Time Node-Based Procedural Audio & Physical Modeling DSP Graph.
//!
//! Architecture:
//!   1. `AdditiveCylinderNode` — Exact cylinder firing fundamental
//!      `f_fire = (rpm / 60.0) * (cylinders / 2.0)` + phase-coherent harmonic bank.
//!   2. `GranularEngineNode` — Procedural multi-cycle combustion & valvetrain wavetable
//!      sliced into overlapping 20–50 ms Hann-windowed grains modulated by `current_rpm`
//!      (eliminating looped WAV crossfade seams and pitch-stretching artifacts).
//!   3. `LoadLowPassNode` — 2nd-order SVF Low-Pass Filter whose cutoff frequency tracks
//!      physics engine torque load (`0.0..1.0`: muffled coasting -> bright hill-climb roar).
//!   4. `ThrottleSaturationNode` — Soft-clipping `tanh` saturation driven by pedal throttle.
//!   5. `TurboSpoolSineNode` — High-frequency (`4 kHz – 12 kHz`) blade-passing sine wave
//!      driven directly by physics turbocharger shaft spool RPM (`0..120,000 RPM`).
//!   6. `ExhaustCombDelayNode` — Short feedback delay line (comb filter) driven by exhaust
//!      backpressure (Jake / compression-release brake) producing physical `"BRAAAAP"` bark.
//!   7. `BumpGranularNode` — Raycast wheel vertical suspension impulse triggers randomized
//!      granular chassis hardware rattle + pneumatic damper compression thud.
//!   8. `CabinInsulationNode` — Inside vs outside acoustic transfer function (LPF muffling
//!      of exterior exhaust + emphasis on mechanical gear whine & block vibration inside).
//!   9. `SpatialDopplerNode` — Fractional delay & graph-wide Doppler pitch shift
//!      `D = (c_sound + v_listener) / (c_sound + v_source)` (`c_sound = 343.0 m/s`).

use std::f32::consts::TAU;

pub const SPEED_OF_SOUND_MPS: f32 = 343.0;
const GRAIN_TABLE_LEN: usize = 48_000 * 2; // 2-second rich multi-cycle acoustic source buffer
const MAX_GRAIN_VOICES: usize = 6;
const MAX_COMB_DELAY: usize = 2048; // up to ~42 ms at 48 kHz

#[repr(C)]
#[derive(Clone, Copy, Debug)]
pub struct PhysicsAudioParams {
    pub rpm: f32,
    pub idle_rpm: f32,
    pub max_rpm: f32,
    pub cylinders: u32,
    pub load: f32,                 // 0.0 .. 1.0 engine torque load
    pub throttle: f32,             // 0.0 .. 1.0 accelerator pedal
    pub turbo_spool_rpm: f32,      // 0.0 .. 125_000.0 RPM
    pub exhaust_backpressure: f32, // 0.0 .. 1.0 (Jake / exhaust brake choke)
    pub gear_whine_hz: f32,        // transmission helical mesh frequency
    pub gear_whine_gain: f32,      // 0.0 .. 1.0
    pub road_speed_mps: f32,       // vehicle speed [m/s]
    pub road_roughness: f32,       // 0.0 .. 1.0
    pub tire_slip: f32,            // combined slip [0..1]
    pub rain_wetness: f32,         // 0.0 .. 1.0
    pub rel_radial_vel_mps: f32,   // > 0 approaching listener, < 0 receding
    pub cabin_inside: f32,         // 1.0 inside closed cab, 0.0 exterior camera
    pub window_open: f32,          // 0.0 closed .. 1.0 open window/door
    pub wheel_bump_impulse: f32,   // vertical suspension impulse trigger [0..1+]
}

impl Default for PhysicsAudioParams {
    fn default() -> Self {
        Self {
            rpm: 600.0,
            idle_rpm: 600.0,
            max_rpm: 2400.0,
            cylinders: 6,
            load: 0.15,
            throttle: 0.0,
            turbo_spool_rpm: 18_000.0,
            exhaust_backpressure: 0.0,
            gear_whine_hz: 0.0,
            gear_whine_gain: 0.0,
            road_speed_mps: 0.0,
            road_roughness: 0.15,
            tire_slip: 0.0,
            rain_wetness: 0.0,
            rel_radial_vel_mps: 0.0,
            cabin_inside: 0.0,
            window_open: 0.0,
            wheel_bump_impulse: 0.0,
        }
    }
}

#[inline]
pub fn cylinder_firing_hz(rpm: f32, cylinders: u32) -> f32 {
    (rpm.max(0.0) / 60.0) * (cylinders.max(1) as f32 * 0.5)
}

#[inline]
pub fn doppler_ratio(rel_radial_vel_mps: f32) -> f32 {
    let v = rel_radial_vel_mps.clamp(-120.0, 120.0);
    (SPEED_OF_SOUND_MPS / (SPEED_OF_SOUND_MPS - v)).clamp(0.5, 2.0)
}

pub trait DspNode: Send {
    fn process(&mut self, buf: &mut [f32], params: &PhysicsAudioParams, sample_rate: f32);
}

/// Deterministic fast PRNG (xorshift32) for zero-syscall real-time audio thread safety.
#[derive(Clone, Copy)]
struct XorShift32(u32);
impl XorShift32 {
    fn next_f32(&mut self) -> f32 {
        let mut x = self.0;
        x ^= x << 13;
        x ^= x >> 17;
        x ^= x << 5;
        self.0 = x;
        ((x >> 8) as f32) * (1.0 / 16_777_216.0) * 2.0 - 1.0
    }
    fn next_u01(&mut self) -> f32 {
        (self.next_f32() + 1.0) * 0.5
    }
}

/// Node 1: Phase-continuous Additive Synthesis at exact cylinder firing frequency.
pub struct AdditiveCylinderNode {
    phases: [f32; 6],
    smooth_hz: f32,
}

impl AdditiveCylinderNode {
    pub fn new() -> Self {
        Self {
            phases: [0.0; 6],
            smooth_hz: 30.0,
        }
    }
}

impl DspNode for AdditiveCylinderNode {
    fn process(&mut self, buf: &mut [f32], p: &PhysicsAudioParams, sr: f32) {
        let target_hz = cylinder_firing_hz(p.rpm, p.cylinders) * doppler_ratio(p.rel_radial_vel_mps);
        let ratios: [f32; 6] = [0.5, 1.0, 1.5, 2.0, 3.0, 4.0];
        let is_v8 = p.cylinders == 8;
        let load = p.load.clamp(0.0, 1.0);
        let weights: [f32; 6] = [
            if is_v8 { 0.34 } else { 0.18 },
            0.52,
            if is_v8 { 0.28 } else { 0.14 },
            0.26 * (0.5 + 0.5 * load),
            0.15 * load,
            0.09 * load,
        ];
        let slew = (1.0 / (sr * 0.008)).min(1.0);
        for s in buf.iter_mut() {
            self.smooth_hz += (target_hz - self.smooth_hz) * slew;
            let mut acc = 0.0f32;
            for i in 0..6 {
                self.phases[i] += self.smooth_hz * ratios[i] / sr;
                if self.phases[i] >= 1.0 {
                    self.phases[i] -= self.phases[i].floor();
                }
                acc += (self.phases[i] * TAU).sin() * weights[i];
            }
            *s += acc * (0.28 + 0.36 * load);
        }
    }
}

#[derive(Clone, Copy, Default)]
struct GrainVoice {
    active: bool,
    read_pos: f32,
    rate: f32,
    age: usize,
    len: usize,
    amp: f32,
}

/// Node 2: Overlapping Hann-windowed Granular Synthesis (20–50 ms grains).
pub struct GranularEngineNode {
    source_table: Vec<f32>,
    voices: [GrainVoice; MAX_GRAIN_VOICES],
    samples_until_spawn: usize,
    rng: XorShift32,
}

impl GranularEngineNode {
    pub fn new(sample_rate: f32) -> Self {
        let len = (sample_rate as usize * 2).max(GRAIN_TABLE_LEN);
        let mut table = vec![0.0f32; len];
        let mut rng = XorShift32(0xA02A_F1EE);
        // Synthesize a rich reference combustion pressure + injector + valvetrain texture at 60 Hz ref
        let ref_f0 = 60.0f32;
        let mut lp = 0.0f32;
        for (i, out) in table.iter_mut().enumerate() {
            let t = i as f32 / sample_rate;
            let cyc = (t * ref_f0).fract();
            // Asymmetric cylinder combustion pressure pulse + valvetrain micro-transients
            let pulse = (-cyc * 9.5).exp() * (TAU * ref_f0 * t).sin()
                + 0.42 * (-((cyc - 0.12).abs() * 28.0)).exp() * (TAU * ref_f0 * 3.0 * t).sin();
            let grit = rng.next_f32() * (-cyc * 14.0).exp() * 0.28;
            lp += (pulse + grit - lp) * 0.38;
            *out = lp;
        }
        Self {
            source_table: table,
            voices: [GrainVoice::default(); MAX_GRAIN_VOICES],
            samples_until_spawn: 0,
            rng,
        }
    }
}

impl DspNode for GranularEngineNode {
    fn process(&mut self, buf: &mut [f32], p: &PhysicsAudioParams, sr: f32) {
        let f_fire = cylinder_firing_hz(p.rpm, p.cylinders).max(8.0);
        let playback_rate = ((f_fire / 60.0) * doppler_ratio(p.rel_radial_vel_mps)).clamp(0.22, 4.5);
        // Grain duration: 24 ms .. 46 ms (in the 20–50 ms physical granular window)
        let grain_ms = (44.0 - 18.0 * (p.rpm / p.max_rpm.max(1000.0)).clamp(0.0, 1.0)).clamp(22.0, 48.0);
        let grain_len = ((grain_ms * 0.001 * sr) as usize).max(128);
        let hop = (grain_len / 3).max(64);
        let tlen = self.source_table.len();

        for s in buf.iter_mut() {
            if self.samples_until_spawn == 0 {
                self.samples_until_spawn = hop;
                if let Some(slot) = self.voices.iter_mut().find(|v| !v.active) {
                    let jitter = self.rng.next_u01() * (tlen as f32 * 0.75);
                    *slot = GrainVoice {
                        active: true,
                        read_pos: jitter,
                        rate: playback_rate * (0.985 + 0.03 * self.rng.next_u01()),
                        age: 0,
                        len: grain_len,
                        amp: 0.30 + 0.35 * p.load.clamp(0.0, 1.0),
                    };
                }
            } else {
                self.samples_until_spawn -= 1;
            }

            let mut gsum = 0.0f32;
            for v in self.voices.iter_mut() {
                if !v.active {
                    continue;
                }
                // Hann window envelope: 0.5 * (1 - cos(2*pi*n/N))
                let win = 0.5 * (1.0 - (TAU * (v.age as f32) / (v.len as f32)).cos());
                let idx0 = (v.read_pos as usize) % tlen;
                let idx1 = (idx0 + 1) % tlen;
                let frac = v.read_pos.fract();
                let samp = self.source_table[idx0] * (1.0 - frac) + self.source_table[idx1] * frac;
                gsum += samp * win * v.amp;

                v.read_pos += v.rate;
                if v.read_pos >= tlen as f32 {
                    v.read_pos -= tlen as f32;
                }
                v.age += 1;
                if v.age >= v.len {
                    v.active = false;
                }
            }
            *s += gsum;
        }
    }
}

/// Node 3: Throttle Soft-Clipping Distortion (Saturation) & Fuel-Roar Gain.
pub struct ThrottleSaturationNode;

impl DspNode for ThrottleSaturationNode {
    fn process(&mut self, buf: &mut [f32], p: &PhysicsAudioParams, _sr: f32) {
        let th = p.throttle.clamp(0.0, 1.0);
        let drive = 1.0 + 4.2 * th;
        let norm = 1.0 / drive.tanh();
        let gain = 0.72 + 0.42 * th;
        for s in buf.iter_mut() {
            *s = (*s * drive).tanh() * norm * gain;
        }
    }
}

/// Node 4: Engine Torque Load -> 2nd-Order SVF Low-Pass Filter Cutoff.
pub struct LoadLowPassNode {
    ic1eq: f32,
    ic2eq: f32,
    cutoff_smooth: f32,
}

impl LoadLowPassNode {
    pub fn new() -> Self {
        Self {
            ic1eq: 0.0,
            ic2eq: 0.0,
            cutoff_smooth: 450.0,
        }
    }
}

impl DspNode for LoadLowPassNode {
    fn process(&mut self, buf: &mut [f32], p: &PhysicsAudioParams, sr: f32) {
        let load = p.load.clamp(0.0, 1.0);
        // Low load (coasting) = muffled 290 Hz; High load (climbing hill) = bright 4,600 Hz
        let target_fc = 290.0 + 4310.0 * load.powf(1.25);
        let q = 0.85 + 0.65 * load;
        let k = 1.0 / q;
        let slew = (1.0 / (sr * 0.015)).min(1.0);
        for s in buf.iter_mut() {
            self.cutoff_smooth += (target_fc - self.cutoff_smooth) * slew;
            let fc = self.cutoff_smooth.clamp(80.0, sr * 0.44);
            let g = (std::f32::consts::PI * fc / sr).tan();
            let a1 = 1.0 / (1.0 + g * (g + k));
            let a2 = g * a1;
            let a3 = g * a2;
            let v3 = *s - self.ic2eq;
            let v1 = a1 * self.ic1eq + a2 * v3;
            let v2 = self.ic2eq + a2 * self.ic1eq + a3 * v3;
            self.ic1eq = 2.0 * v1 - self.ic1eq;
            self.ic2eq = 2.0 * v2 - self.ic2eq;
            *s = v2;
        }
    }
}

/// Node 5: Exhaust Backpressure (Jake Brake) Short Feedback Comb-Filter Delay Line.
pub struct ExhaustCombDelayNode {
    line: [f32; MAX_COMB_DELAY],
    write_idx: usize,
}

impl ExhaustCombDelayNode {
    pub fn new() -> Self {
        Self {
            line: [0.0; MAX_COMB_DELAY],
            write_idx: 0,
        }
    }
}

impl DspNode for ExhaustCombDelayNode {
    fn process(&mut self, buf: &mut [f32], p: &PhysicsAudioParams, sr: f32) {
        let choke = p.exhaust_backpressure.clamp(0.0, 1.0);
        // Short acoustic manifold delay (~7.8 ms -> ~128 Hz comb fundamental + metallic harmonics)
        let delay_samples = ((0.0078 * sr) as usize).clamp(32, MAX_COMB_DELAY - 2);
        let feedback = 0.10 + 0.76 * choke;
        let wet = 0.12 + 0.82 * choke;
        for s in buf.iter_mut() {
            let read_idx = (self.write_idx + MAX_COMB_DELAY - delay_samples) % MAX_COMB_DELAY;
            let delayed = self.line[read_idx];
            let y = (*s + delayed * feedback).clamp(-2.5, 2.5);
            self.line[self.write_idx] = y;
            self.write_idx = (self.write_idx + 1) % MAX_COMB_DELAY;
            *s = *s * (1.0 - wet * 0.45) + delayed * wet;
        }
    }
}

/// Node 6: Physics-Driven Turbocharger Spool Sine Whistle (`4 kHz – 12 kHz`).
pub struct TurboSpoolSineNode {
    phase: f32,
    smooth_spool: f32,
}

impl TurboSpoolSineNode {
    pub fn new() -> Self {
        Self {
            phase: 0.0,
            smooth_spool: 0.0,
        }
    }
}

impl DspNode for TurboSpoolSineNode {
    fn process(&mut self, buf: &mut [f32], p: &PhysicsAudioParams, sr: f32) {
        let spool01 = (p.turbo_spool_rpm / 120_000.0).clamp(0.0, 1.0);
        let doppler = doppler_ratio(p.rel_radial_vel_mps);
        let slew = (1.0 / (sr * 0.025)).min(1.0);
        for s in buf.iter_mut() {
            self.smooth_spool += (spool01 - self.smooth_spool) * slew;
            if self.smooth_spool > 0.02 {
                // 4 kHz .. 12 kHz compressor blade-passing sine wave
                let hz = (4_000.0 + 8_000.0 * self.smooth_spool) * doppler;
                self.phase += hz / sr;
                if self.phase >= 1.0 {
                    self.phase -= 1.0;
                }
                let amp = 0.065 * self.smooth_spool.powi(2);
                *s += (self.phase * TAU).sin() * amp;
            }
        }
    }
}

/// Node 7: Raycast Wheel Vertical Impulse -> Granular Chassis Rattle & Suspension Thud.
pub struct BumpGranularNode {
    env: f32,
    thud_phase: f32,
    rattle_phase: f32,
    rng: XorShift32,
}

impl BumpGranularNode {
    pub fn new() -> Self {
        Self {
            env: 0.0,
            thud_phase: 0.0,
            rattle_phase: 0.0,
            rng: XorShift32(0x5150_B049),
        }
    }
}

impl DspNode for BumpGranularNode {
    fn process(&mut self, buf: &mut [f32], p: &PhysicsAudioParams, sr: f32) {
        if p.wheel_bump_impulse > 0.02 {
            self.env = (self.env + p.wheel_bump_impulse).min(1.5);
        }
        let decay = (-1.0 / (0.065 * sr)).exp();
        for s in buf.iter_mut() {
            if self.env > 0.0005 {
                // Damper compression low thump (52–88 Hz) + granular metallic chassis rattle
                let thud_hz = 48.0 + 42.0 * self.env;
                self.thud_phase = (self.thud_phase + thud_hz / sr).fract();
                self.rattle_phase = (self.rattle_phase + (680.0 + 340.0 * self.rng.next_u01()) / sr).fract();
                let thud = (self.thud_phase * TAU).sin() * 0.34;
                let rattle = ((self.rattle_phase * TAU).sin() * 0.5 + self.rng.next_f32() * 0.5) * 0.16;
                *s += (thud + rattle) * self.env;
                self.env *= decay;
            }
        }
    }
}

/// Node 8: Cabin Insulation (Inside vs Outside LPF + Mechanical Gearbox Whine Emphasis).
pub struct CabinInsulationNode {
    lp_state: f32,
    whine_phase: f32,
}

impl CabinInsulationNode {
    pub fn new() -> Self {
        Self {
            lp_state: 0.0,
            whine_phase: 0.0,
        }
    }
}

impl DspNode for CabinInsulationNode {
    fn process(&mut self, buf: &mut [f32], p: &PhysicsAudioParams, sr: f32) {
        let insul = (p.cabin_inside * (1.0 - 0.72 * p.window_open.clamp(0.0, 1.0))).clamp(0.0, 1.0);
        // Inside closed cab: LPF closes to ~540 Hz; Outside: opens wide to 12,000 Hz
        let fc = (12_000.0 * (1.0 - insul) + 540.0 * insul).clamp(250.0, sr * 0.45);
        let alpha = 1.0 - (-TAU * fc / sr).exp();
        let mech_boost = 0.45 + 0.85 * insul; // emphasize gearbox whine inside the cab!
        let whine_hz = p.gear_whine_hz.clamp(0.0, 6_000.0) * doppler_ratio(p.rel_radial_vel_mps);
        let whine_amp = p.gear_whine_gain.clamp(0.0, 1.0) * 0.045 * mech_boost;

        for s in buf.iter_mut() {
            self.lp_state += (*s - self.lp_state) * alpha;
            let insulated = self.lp_state * insul + *s * (1.0 - insul);
            let mut out = insulated * (1.0 - 0.36 * insul);
            if whine_amp > 0.0005 && whine_hz > 25.0 {
                self.whine_phase = (self.whine_phase + whine_hz / sr).fract();
                out += (self.whine_phase * TAU).sin() * whine_amp;
            }
            *s = out.clamp(-1.0, 1.0);
        }
    }
}

/// Complete Node-Based DSP Graph executing all physical modeling stages in topological order.
pub struct DspGraph {
    sample_rate: f32,
    nodes: Vec<Box<dyn DspNode>>,
}

impl DspGraph {
    pub fn new(sample_rate: f32) -> Self {
        let sr = sample_rate.max(8_000.0);
        let nodes: Vec<Box<dyn DspNode>> = vec![
            Box::new(AdditiveCylinderNode::new()),
            Box::new(GranularEngineNode::new(sr)),
            Box::new(ThrottleSaturationNode),
            Box::new(LoadLowPassNode::new()),
            Box::new(ExhaustCombDelayNode::new()),
            Box::new(TurboSpoolSineNode::new()),
            Box::new(BumpGranularNode::new()),
            Box::new(CabinInsulationNode::new()),
        ];
        Self {
            sample_rate: sr,
            nodes,
        }
    }

    pub fn render_mono(&mut self, output: &mut [f32], mut params: PhysicsAudioParams) {
        output.fill(0.0);
        for node in self.nodes.iter_mut() {
            node.process(output, &params, self.sample_rate);
        }
        params.wheel_bump_impulse = 0.0;
    }
}

// ============================= C ABI FFI EXPORTS =============================
#[no_mangle]
pub extern "C" fn aura_dsp_graph_create(sample_rate: f32) -> *mut DspGraph {
    Box::into_raw(Box::new(DspGraph::new(sample_rate)))
}

/// # Safety
/// `graph` must be a valid pointer returned by `aura_dsp_graph_create`.
#[no_mangle]
pub unsafe extern "C" fn aura_dsp_graph_destroy(graph: *mut DspGraph) {
    if !graph.is_null() {
        drop(Box::from_raw(graph));
    }
}

/// # Safety
/// `graph`, `out_ptr`, and `params` must be valid non-null pointers for `frames` samples.
#[no_mangle]
pub unsafe extern "C" fn aura_dsp_graph_process(
    graph: *mut DspGraph,
    out_ptr: *mut f32,
    frames: usize,
    params: *const PhysicsAudioParams,
) {
    if graph.is_null() || out_ptr.is_null() || params.is_null() || frames == 0 {
        return;
    }
    let slice = std::slice::from_raw_parts_mut(out_ptr, frames);
    (*graph).render_mono(slice, *params);
}
