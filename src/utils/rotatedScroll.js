import { isPhone, isRotated } from './device'

// Browsers scroll by the direction of the finger on the screen, which is wrong when the
// page is rotated (see isPhone). So when it is, scroll here, including the glide after
// the finger is lifted. Native scrolling is turned off in index.css

const FRICTION = .997 // per millisecond

function findScroller(element, isHorizontal) {
  for (let e = element; e && e !== document.body; e = e.parentElement) {
    const style = window.getComputedStyle(e)
    const overflow = isHorizontal ? style.overflowX : style.overflowY
    const hasMore = isHorizontal
      ? e.scrollWidth > e.clientWidth : e.scrollHeight > e.clientHeight
    if (hasMore && (overflow === 'auto' || overflow === 'scroll'))
      return e
  }
  return null
}

function start() {
  let touch = null
  let frame = null

  const glide = ({ scroller, property, velocity }) => {
    let previous = performance.now()
    let position = scroller[property]
    const step = now => {
      const elapsed = Math.max(now - previous, 0)
      previous = now
      velocity *= Math.pow(FRICTION, elapsed)
      position += velocity * elapsed
      scroller[property] = position
      // until it's slow, or reached the end
      if (Math.abs(velocity) > .02 && Math.abs(scroller[property] - position) < 2)
        frame = requestAnimationFrame(step)
    }
    frame = requestAnimationFrame(step)
  }

  document.addEventListener('touchstart', e => {
    cancelAnimationFrame(frame)
    touch = null
    // these handle touches by themselves
    if (!isRotated() || e.touches.length > 1 || e.target.closest('[data-touch]'))
      return
    const { clientX, clientY } = e.touches[0]
    touch = { target: e.target, x: clientY, y: -clientX, velocity: 0 }
  }, { passive: true })

  document.addEventListener('touchmove', e => {
    if (!touch)
      return
    if (e.cancelable)
      e.preventDefault()
    // in the coordinates of the page
    const x = e.touches[0].clientY
    const y = -e.touches[0].clientX
    if (!touch.property) {
      const dx = Math.abs(x - touch.x)
      const dy = Math.abs(y - touch.y)
      if (Math.max(dx, dy) < 6)
        return
      const isHorizontal = dx > dy
      touch.scroller = findScroller(touch.target, isHorizontal)
      touch.axis = isHorizontal ? 'x' : 'y'
      touch.property = isHorizontal ? 'scrollLeft' : 'scrollTop'
      touch.last = isHorizontal ? x : y
      touch.time = e.timeStamp
      return
    }
    if (!touch.scroller)
      return
    const position = touch.axis === 'x' ? x : y
    const moved = touch.last - position
    const elapsed = Math.max(e.timeStamp - touch.time, 1)
    touch.scroller[touch.property] += moved
    touch.velocity = touch.velocity * .4 + moved / elapsed * .6
    touch.last = position
    touch.time = e.timeStamp
  }, { passive: false })

  document.addEventListener('touchend', e => {
    // not if the finger stopped before it was lifted
    if (touch && touch.scroller && e.timeStamp - touch.time < 60)
      glide(touch)
    touch = null
  })
  document.addEventListener('touchcancel', () => { touch = null })
}

if (isPhone)
  start()
