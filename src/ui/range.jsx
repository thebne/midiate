import React, { useCallback } from 'react'
import { isPhone, isRotated } from '../utils/device'
import styles from './range.module.css'

const THUMB = isPhone ? 24 : 16

// A slider. The native one ignores fingers when the page is rotated on phones, so this
// handles touches by itself, and leaves the keyboard and looks to the native one
export default function Range({ onChange, width = 120, min, max, step, ...props }) {
  const onPointer = useCallback(e => {
    if (e.type === 'pointerdown')
      e.currentTarget.setPointerCapture(e.pointerId)
    else if (!e.currentTarget.hasPointerCapture(e.pointerId))
      return
    const rect = e.currentTarget.getBoundingClientRect()
    const [position, size] = isRotated()
      ? [e.clientY - rect.top, rect.height]
      : [e.clientX - rect.left, rect.width]
    const ratio = Math.min(Math.max((position - THUMB / 2) / (size - THUMB), 0), 1)
    const steps = Math.round(ratio * (max - min) / step)
    onChange(Number((min + steps * step).toFixed(4)))
  }, [onChange, min, max, step])

  return (
    <span className={styles.root} style={{ width }} data-touch
      onPointerDown={onPointer} onPointerMove={onPointer}>
      <input type="range" className={styles.range} min={min} max={max} step={step}
        onChange={e => onChange(Number(e.target.value))} {...props} />
    </span>
  )
}
