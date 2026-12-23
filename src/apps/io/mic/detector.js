// Turns the sound of a piano into notes, including chords. Runs off the main thread,
// as an audio worklet (see the end of this file), so it can't import anything.
//
// Every few milliseconds, the spectrum of the last moment is explained as a mix of 88
// known sounds, one for each key (non-negative matrix factorization with a fixed
// dictionary). A note starts when its share in the mix jumps, and ends when it fades.

const LOWEST = 21 // A0
const KEYS = 88

export const DEFAULTS = {
  windowSeconds: .17,
  hopSeconds: .0107,
  maxFreq: 5000,
  // magnitudes are compressed, so quiet harmonics count too
  power: .65,
  iterations: 12,
  sparsity: .02,
  // how loud harmonics are, compared to the previous one. they're weaker in high keys
  decay: .66,
  decaySlope: .014,
  // a note has to be this loud, this many times louder than the room is when nothing
  // plays, and this loud compared to the loudest note
  minLevel: .06,
  minAboveQuiet: 5,
  minShare: .485,
  // notes are made of distinct frequencies. claps, clicks and hiss have all of them, so
  // they're below this
  minPeakiness: 1.3,
  // a note starts when it's this much louder than it was
  rise: 2.1,
  // for how many hops, before it's reported
  confirm: 4,
  // a note ends when it suddenly drops to this part of what it was. pianos fade on
  // their own while a key is held, but much slower than when it's released
  drop: .24,
  // or when almost nothing is left of it
  release: .03,
  // a note that sounds like a harmonic of a stronger one has to be louder than others
  harmonicShare: .5,
  // so does a note that's right next to a louder one, because most of the times it's the
  // same sound, seen by both
  neighborShare: .65,
  // the thump of the hammers sounds like very low notes, so they have to be louder too
  thumpShare: .75,
  thumpBelow: 35,
}

export class NoteDetector {
  constructor(sampleRate, options = {}) {
    const o = this.options = { ...DEFAULTS, ...options }
    this.sampleRate = sampleRate
    this.hop = Math.round(sampleRate * o.hopSeconds)
    this.size = 2 ** Math.round(Math.log2(sampleRate * o.windowSeconds))
    this.ring = new Float32Array(this.size)
    this.position = 0
    this.pending = 0
    this.fft = new FFT(this.size)
    this.re = new Float32Array(this.size)
    this.im = new Float32Array(this.size)

    // rises slowly and falls quickly, so new sounds are noticed sooner
    const peak = Math.floor(this.size * .75)
    this.window = Float32Array.from({ length: this.size }, (_, i) => i < peak
      ? .5 - .5 * Math.cos(Math.PI * i / peak)
      : .5 + .5 * Math.cos(Math.PI * (i - peak) / (this.size - peak)))
    const sum = this.window.reduce((a, b) => a + b)
    this.window = this.window.map(v => v * 2 / sum)

    this.magnitudes = new Float32Array(this.size / 2)
    // how far the piano is from A = 440Hz, in semitones. learned from what's played
    this.tuning = 0
    this.tuningX = 0
    this.tuningY = 0
    this.tuningWeight = 0
    this.tunedAt = -Infinity

    this.createBands()
    this.createLobes()
    this.createTemplates()
    this.setSensitivity(.5)

    this.levels = new Float32Array(KEYS).fill(1e-3)
    this.history = Array.from({ length: 12 }, () => new Float32Array(KEYS))
    this.notes = Array.from({ length: KEYS }, () => ({ on: false, peak: 0, count: 0, drops: 0, age: 0 }))
    this.frame = 0
    this.loudest = 0
    this.quiet = .02
  }

  // low frequencies need all the resolution there is. high ones are grouped
  createBands() {
    const binHz = this.sampleRate / this.size
    this.bandOf = new Int16Array(this.size / 2).fill(-1)
    let band = -1
    let next = 0
    for (let bin = Math.ceil(25 / binHz); bin * binHz < this.options.maxFreq; bin++) {
      if (bin >= next) {
        band++
        next = Math.max(bin + 1, bin * 2 ** (1 / 48))
      }
      this.bandOf[bin] = band
    }
    this.bands = band + 1
    this.spectrum = new Float32Array(this.bands)
    this.floor = new Float32Array(this.bands)
    this.model = new Float32Array(this.bands)
  }

  createLobes() {
    // spectrum of the window around its center
    const lobe = offset => {
      let re = 0
      let im = 0
      for (let i = 0; i < this.size; i += 8) {
        const angle = 2 * Math.PI * offset * i / this.size
        re += this.window[i] * Math.cos(angle)
        im += this.window[i] * Math.sin(angle)
      }
      return Math.hypot(re, im) * 8 / 2
    }
    this.lobes = Float32Array.from({ length: 12 * 16 }, (_, i) => lobe(i / 16))
  }

  // from 0, only what's certainly a note, to 1, anything that might be
  setSensitivity(sensitivity) {
    const { minLevel, minAboveQuiet, minShare, harmonicShare, neighborShare } = this.options
    const strictness = 2 ** (1 - sensitivity * 2)
    const stricter = share => 1 - (1 - share) ** strictness
    this.limits = {
      minLevel: minLevel * strictness,
      minAboveQuiet: minAboveQuiet * strictness,
      minShare: stricter(minShare),
      harmonicShare: stricter(harmonicShare),
      neighborShare: stricter(neighborShare),
    }
  }

  // Most pianos aren't exactly in tune. When a note is between two keys it looks like both
  // of them are played, so follow the piano: find how far the strongest frequencies are
  // from the closest keys
  followTuning() {
    const { magnitudes: m } = this
    const binHz = this.sampleRate / this.size
    const start = Math.ceil(180 / binHz)
    const end = Math.floor(1200 / binHz)
    let max = 0
    for (let bin = start; bin < end; bin++) {
      max = Math.max(max, m[bin])
    }
    // remember about 2 seconds
    this.tuningX *= .995
    this.tuningY *= .995
    this.tuningWeight *= .995
    for (let bin = start; bin < end; bin++) {
      if (m[bin] < max * .15 || m[bin] < m[bin - 1] || m[bin] <= m[bin + 1])
        continue
      // the peak is between bins
      const a = Math.log(m[bin - 1] + 1e-12)
      const b = Math.log(m[bin] + 1e-12)
      const c = Math.log(m[bin + 1] + 1e-12)
      const f = (bin + (a - c) / (a - 2 * b + c) / 2) * binHz
      const angle = 2 * Math.PI * 12 * Math.log2(f / 440)
      const weight = Math.sqrt(m[bin])
      this.tuningX += weight * Math.cos(angle)
      this.tuningY += weight * Math.sin(angle)
      this.tuningWeight += weight
    }

    // don't believe it when frequencies are all over the place, like in speech
    if (Math.hypot(this.tuningX, this.tuningY) < this.tuningWeight * .6)
      return
    const tuning = Math.atan2(this.tuningY, this.tuningX) / (2 * Math.PI)
    if (Math.abs(tuning - this.tuning) > .05 && this.frame - this.tunedAt > 25) {
      this.tuning = tuning
      this.tunedAt = this.frame
      this.createTemplates()
    }
  }

  // what every key sounds like: the frequencies of its harmonics, as seen through the
  // same window
  createTemplates() {
    const { lobes } = this
    const { power, maxFreq } = this.options
    const binHz = this.sampleRate / this.size
    this.templates = []
    for (let key = 0; key < KEYS; key++) {
      const midi = key + LOWEST
      const f0 = 440 * 2 ** ((midi - 69 + this.tuning) / 12)
      // strings are stiff, so their harmonics are a little sharp
      const stiffness = Math.exp(.0926 * midi - 13.64) + Math.exp(-.0847 * midi - 5.82)
      const decay = Math.max(.12,
        this.options.decay - Math.max(0, midi - 58) * this.options.decaySlope)
      const energy = new Float32Array(this.bands)
      for (let h = 1; h <= 24; h++) {
        const f = h * f0 * Math.sqrt((1 + stiffness * h * h) / (1 + stiffness))
        if (f > maxFreq)
          break
        // soundboards and microphones barely carry the lowest frequencies
        const amplitude = decay ** (h - 1) * Math.min(1, (f / 130) ** 1.5)
        const center = f / binHz
        for (let bin = Math.ceil(center - 8); bin < center + 8; bin++) {
          const band = this.bandOf[bin]
          if (band >= 0)
            energy[band] += (amplitude * lobes[Math.round(Math.abs(bin - center) * 16)]) ** 2
        }
      }
      const values = energy.map(e => Math.sqrt(e) ** power)
      const total = values.reduce((a, b) => a + b)
      const bands = []
      values.forEach((v, band) => v / total > 2e-4 && bands.push(band))
      this.templates.push({
        bands: Int16Array.from(bands),
        values: Float32Array.from(bands, b => values[b] / total),
      })
    }
  }

  // returns events: {key, velocity, frame}, velocity is 0 when a note ends
  process(samples) {
    const events = []
    for (let i = 0; i < samples.length; i++) {
      this.ring[this.position] = samples[i]
      this.position = (this.position + 1) % this.size
      if (++this.pending === this.hop) {
        this.pending = 0
        this.analyze()
        this.decide(events)
        this.frame++
      }
    }
    return events
  }

  analyze() {
    const { size, re, im, spectrum, floor, model, levels, templates } = this
    const { power, iterations, sparsity } = this.options
    for (let i = 0; i < size; i++) {
      re[i] = this.ring[(this.position + i) % size] * this.window[i]
      im[i] = 0
    }
    this.fft.transform(re, im)

    spectrum.fill(0)
    for (let bin = 0; bin < size / 2; bin++) {
      const band = this.bandOf[bin]
      if (band >= 0) {
        const energy = re[bin] * re[bin] + im[bin] * im[bin]
        this.magnitudes[bin] = Math.sqrt(energy)
        spectrum[band] += energy
      }
    }
    for (let b = 0; b < this.bands; b++) {
      const value = Math.sqrt(spectrum[b]) ** power
      // steady background noise. falls quickly, and rises over many seconds
      floor[b] = this.frame === 0 || value < floor[b]
        ? (this.frame === 0 ? value : floor[b] + (value - floor[b]) * .3)
        : floor[b] + (value - floor[b]) * .0015
      spectrum[b] = Math.max(value - floor[b] * 1.5, 0)
    }

    let sum = 1e-9
    let squares = 0
    for (let b = 0; b < this.bands; b++) {
      sum += spectrum[b]
      squares += spectrum[b] ** 2
    }
    this.peakiness = squares * this.bands / (sum * sum)
    if (this.loudest > this.limits.minLevel && this.peakiness > this.options.minPeakiness)
      this.followTuning()

    for (let k = 0; k < KEYS; k++) {
      levels[k] = Math.max(levels[k], 1e-3)
    }
    for (let i = 0; i < iterations; i++) {
      model.fill(1e-6)
      for (let k = 0; k < KEYS; k++) {
        const { bands, values } = templates[k]
        const level = levels[k]
        for (let j = 0; j < bands.length; j++) {
          model[bands[j]] += values[j] * level
        }
      }
      for (let b = 0; b < this.bands; b++) {
        model[b] = spectrum[b] / model[b]
      }
      for (let k = 0; k < KEYS; k++) {
        const { bands, values } = templates[k]
        let gain = 0
        for (let j = 0; j < bands.length; j++) {
          gain += values[j] * model[bands[j]]
        }
        levels[k] *= gain / (1 + sparsity)
      }
    }
  }

  decide(events) {
    const { minPeakiness, rise, confirm, drop, release, thumpShare, thumpBelow } = this.options
    const { minShare, harmonicShare, neighborShare } = this.limits
    const { levels, history, notes, frame } = this
    const now = Math.max(...levels)
    // music isn't noise, so it's only measured between notes
    if (now < this.quiet)
      this.quiet += (now - this.quiet) * .05
    else if (!notes.some(note => note.on))
      this.quiet += (now - this.quiet) * .001
    const minLevel = Math.min(
      Math.max(this.limits.minLevel, this.quiet * this.limits.minAboveQuiet), .4)

    // fades over about a second, so what's left of a note isn't mistaken for a new one
    const loudest = this.loudest = Math.max(this.loudest * .985, now)

    for (let k = 0; k < KEYS; k++) {
      const note = notes[k]
      const level = levels[k]
      let before = Infinity
      let recent = 0
      for (let i = 0; i < history.length; i++) {
        before = Math.min(before, history[i][k])
        recent = Math.max(recent, history[i][k])
      }

      // is there a stronger note that this one is a harmonic of?
      let share = k + LOWEST < thumpBelow ? thumpShare : minShare
      for (const interval of [12, 19, 24, 28]) {
        if (k >= interval && levels[k - interval] > level)
          share = Math.max(share, harmonicShare)
      }

      const neighbor = Math.max(k > 0 ? levels[k - 1] : 0, k < KEYS - 1 ? levels[k + 1] : 0)

      const isStarting = this.peakiness > minPeakiness
        && level > minLevel && level > loudest * share
        && level > neighbor * neighborShare
        && level > before * rise + minLevel * .5
      note.age++
      if (isStarting && (!note.on || note.age > 12)) {
        note.count++
        if (note.count >= confirm) {
          if (note.on)
            events.push({ key: k + LOWEST, velocity: 0, frame })
          events.push({ key: k + LOWEST, velocity: this.getVelocity(level), frame })
          note.on = true
          note.peak = level
          note.age = 0
          note.count = 0
          note.drops = 0
        }
      } else {
        note.count = 0
      }

      if (note.on) {
        note.peak = Math.max(note.peak, level)
        note.drops = level < recent * drop && level < note.peak * .7 ? note.drops + 1 : 0
        if (note.drops > 1 || level < note.peak * release || level < minLevel * .25
          // the next key turned out to be the real one
          || (note.age < 20 && level < neighbor * neighborShare * .6)) {
          note.on = false
          events.push({ key: k + LOWEST, velocity: 0, frame })
        }
      }
    }
    history[frame % history.length].set(levels)
  }

  getVelocity(level) {
    return Math.round(Math.min(Math.max(level * 200, 20), 127))
  }
}

class FFT {
  constructor(size) {
    this.size = size
    const bits = Math.log2(size)
    this.cos = Float32Array.from({ length: size / 2 }, (_, i) => Math.cos(2 * Math.PI * i / size))
    this.sin = Float32Array.from({ length: size / 2 }, (_, i) => Math.sin(2 * Math.PI * i / size))
    this.reversed = Uint32Array.from({ length: size }, (_, i) => {
      let r = 0
      for (let b = 0; b < bits; b++) {
        r = (r << 1) | ((i >> b) & 1)
      }
      return r
    })
  }

  transform(re, im) {
    const { size, cos, sin, reversed } = this
    for (let i = 0; i < size; i++) {
      const j = reversed[i]
      if (j > i) {
        [re[i], re[j]] = [re[j], re[i]];
        [im[i], im[j]] = [im[j], im[i]]
      }
    }
    for (let half = 1; half < size; half *= 2) {
      const step = size / half / 2
      for (let start = 0; start < size; start += half * 2) {
        for (let i = 0; i < half; i++) {
          const a = start + i
          const b = a + half
          const c = cos[i * step]
          const s = sin[i * step]
          const x = re[b] * c + im[b] * s
          const y = im[b] * c - re[b] * s
          re[b] = re[a] - x
          im[b] = im[a] - y
          re[a] += x
          im[a] += y
        }
      }
    }
  }
}

// when loaded as an audio worklet
if (typeof registerProcessor !== 'undefined') {
  registerProcessor('note-detector', class extends AudioWorkletProcessor {
    constructor() {
      super()
      this.detector = new NoteDetector(sampleRate)
      this.port.onmessage = ({ data }) => this.detector.setSensitivity(data.sensitivity)
    }

    process([[samples]]) {
      if (samples) {
        const events = this.detector.process(samples)
        if (events.length)
          this.port.postMessage(events.map(({ key, velocity }) =>
            ({ key, velocity, time: currentTime * 1000 })))
      }
      return true
    }
  })
}
