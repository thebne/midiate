export const IVORY = '#fdfaf2'
export const EBONY = '#1d1a1b'

// Shades of red: ivory deepens and ebony lights up, both towards the same red.
// The first shade is already distinct from a key that wasn't played.
const makeRamp = stops => {
  const rgb = stops.map(hex =>
    [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)))
  // heat is between 0 and 1
  return heat => {
    const position = Math.min(Math.max(heat, 0), 1) * (rgb.length - 1)
    const i = Math.min(Math.floor(position), rgb.length - 2)
    const mixed = rgb[i].map((from, channel) =>
      Math.round(from + (rgb[i + 1][channel] - from) * (position - i)))
    return `rgb(${mixed.join(', ')})`
  }
}

export const getHotIvory = makeRamp(['#fad3cc', '#f0625c', '#d3121e'])
export const getHotEbony = makeRamp(['#4d1519', '#93161f', '#dd1c28'])
