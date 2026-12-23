const matches = query => !!window.matchMedia && window.matchMedia(query).matches

// played with fingers, and probably has no keyboard
export const isTouch = matches('(pointer: coarse)')

// Phones are always used horizontally: when they're held upright, the whole page is
// rotated (see index.css). It means that coordinates of the screen, like clientX and
// getBoundingClientRect(), don't match the page. Use offsetLeft and such instead
export const isPhone = isTouch && Math.min(window.screen.width, window.screen.height) < 600
if (isPhone)
  document.documentElement.classList.add('phone')

export const isRotated = () => isPhone && matches('(orientation: portrait)')

// iPhones and iPads don't have it, in any browser
export const hasWebMidi = typeof navigator.requestMIDIAccess === 'function'
