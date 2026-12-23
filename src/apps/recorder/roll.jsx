import React, { useEffect, useRef, useState } from 'react'
import { useTheme } from '@material-ui/core/styles'

// at least this much time and this many keys are always in view
const MIN_MS = 10000
const MIN_KEYS = 24
const PADDING = 24

// The recording as a piano roll: time goes right, pitch goes up. It's a canvas since
// recordings can have thousands of notes
export default React.memo(function Roll({ events, className }) {
  const canvas = useRef(null)
  const { palette } = useTheme()
  const [size, setSize] = useState(null)

  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect
      setSize({ width, height })
    })
    observer.observe(canvas.current)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    if (!size)
      return
    const { width, height } = size
    const ratio = window.devicePixelRatio || 1
    canvas.current.width = width * ratio
    canvas.current.height = height * ratio
    const ctx = canvas.current.getContext('2d')
    ctx.scale(ratio, ratio)

    const { notes, duration } = getNotes(events)
    if (!notes.length)
      return

    const keys = notes.map(n => n.key)
    const low = keys.reduce((a, b) => Math.min(a, b))
    const high = keys.reduce((a, b) => Math.max(a, b))
    const keyCount = Math.max(high - low + 1, MIN_KEYS)
    // keep the notes in the middle
    const bottom = low - (keyCount - (high - low + 1)) / 2
    const keyHeight = (height - PADDING * 2) / keyCount
    const msWidth = (width - PADDING * 2) / Math.max(duration, MIN_MS)
    const barHeight = Math.min(Math.max(keyHeight * .7, 2), 14)

    for (const { key, start, end } of notes) {
      // still held
      ctx.fillStyle = end === null ? palette.secondary.main : palette.text.primary
      ctx.fillRect(
        PADDING + start * msWidth,
        height - PADDING - (key - bottom + .5) * keyHeight - barHeight / 2,
        Math.max(((end === null ? duration : end) - start) * msWidth, 3),
        barHeight)
    }
  }, [events, size, palette])

  return <div className={className} style={{position: 'relative'}}>
    <canvas ref={canvas} role="img" aria-label="Recorded notes"
      style={{position: 'absolute', width: '100%', height: '100%'}} />
  </div>
})

// match every press with its release
function getNotes(events) {
  const notes = []
  const held = {}
  const origin = events.length ? events[0].receivedTime : 0
  let duration = 0
  for (const { messageType, key, receivedTime } of events) {
    duration = receivedTime - origin
    if (messageType !== 'noteon' && messageType !== 'noteoff')
      continue
    if (held[key]) {
      held[key].end = duration
      delete held[key]
    }
    if (messageType === 'noteon') {
      held[key] = { key, start: duration, end: null }
      notes.push(held[key])
    }
  }
  return { notes, duration }
}
