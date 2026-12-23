import React, { useEffect, useLayoutEffect, useCallback, useRef, useState } from 'react'
import Button from '@material-ui/core/Button'
import { useTheme } from '@material-ui/core/styles'
import ToggleButton from '@material-ui/lab/ToggleButton'
import ToggleButtonGroup from '@material-ui/lab/ToggleButtonGroup'
import { Midi, Note } from "@tonaljs/tonal"
import clsx from 'clsx'
import { useLastEvent } from '../../api/events'
import { useNotes } from '../../api/notes'
import { useSetting, useSessionValue } from '../../api/settings'
import Piano from '../../gadgets/piano'
import { IVORY, EBONY, getHotIvory, getHotEbony } from './colors'
import styles from './style.module.css'

const START_NOTE = 'A0'
const END_NOTE = 'C8'
const START_MIDI = Midi.toMidi(START_NOTE)
const END_MIDI = Midi.toMidi(END_NOTE)
const NOTES = Array.from({length: END_MIDI - START_MIDI + 1},
  (_, i) => Note.fromMidi(START_MIDI + i))

const isBlack = note => Note.accidentals(note).length > 0

const KEY_SELECTOR = '.piano-gadget-noteItem'

// number of strikes per note
export const usePressed = () =>
  useSessionValue('pressed', {})
// false: histogram, true: heat map
export const useToggle = () =>
  useSetting('toggle', false)

export function BackgroundTask() {
  const lastEvent = useLastEvent()
  const [,setPressed] = usePressed()
  const pendingUpdates = useRef({})
  const rafId = useRef(null)

  // layout effect, so the update makes it to the very next frame
  useLayoutEffect(() => {
    // count only note presses
    if (!lastEvent || lastEvent.messageType !== 'noteon') {
      return
    }

    // Accumulate updates
    const n = lastEvent.note
    pendingUpdates.current[n] = (pendingUpdates.current[n] || 0) + 1

    // Batch updates using requestAnimationFrame
    if (!rafId.current) {
      rafId.current = requestAnimationFrame(() => {
        const updates = pendingUpdates.current
        pendingUpdates.current = {}
        rafId.current = null

        setPressed(pressed => {
          const newPressed = {...pressed}
          for (const [note, increment] of Object.entries(updates)) {
            newPressed[note] = (newPressed[note] || 0) + increment
          }
          return newPressed
        })
      })
    }
  }, [lastEvent, setPressed])

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (rafId.current) {
        cancelAnimationFrame(rafId.current)
      }
    }
  }, [])

  return null
}

export default function Heatmap() {
  const [showHeat, setShowHeat] = useToggle()
  const isDark = useTheme().palette.type === 'dark'

  const onViewChange = useCallback((e, view) => {
    // null means the selected button was clicked again
    if (view !== null)
      setShowHeat(view === 'heat')
  }, [setShowHeat])

  return (
    <div className={clsx(
      styles.root,
      isDark && styles.dark,
      showHeat && styles.heat,
    )}>
      <header className={styles.header}>
        <Caption />
        <ToggleButtonGroup exclusive size="small" aria-label="View"
          value={showHeat ? 'heat' : 'histogram'} onChange={onViewChange}>
          <ToggleButton value="histogram" className={styles.toggle}>Histogram</ToggleButton>
          <ToggleButton value="heat" className={styles.toggle}>Heat map</ToggleButton>
        </ToggleButtonGroup>
        <ClearButton />
      </header>
      <Keyboard showHeat={showHeat} />
    </div>
  )
}

function Caption() {
  const [pressed] = usePressed()
  return <p className={styles.caption}>{getCaption(summarize(pressed))}</p>
}

function ClearButton() {
  const [pressed, setPressed] = usePressed()
  const clear = useCallback(() => setPressed({}), [setPressed])
  return (
    <Button onClick={clear} disabled={!Object.keys(pressed).length}
      className={styles.toggle}>
      Clear
    </Button>
  )
}

// The piano is rendered once and never again: KeyMotion moves its keys directly
const Keyboard = React.memo(function Keyboard({ showHeat }) {
  // state and not a ref, so children only render once the element exists
  const [stage, setStage] = useState(null)

  return (
    <div className={styles.scroller}>
      <div className={styles.stage} ref={setStage}>
        {!showHeat && <Grid />}
        <Piano startNote={START_NOTE} endNote={END_NOTE}
          NoteEffectComponent={Engraving} />
        {stage && <KeyMotion stage={stage} showHeat={showHeat} />}
        {stage && <Tooltip stage={stage} showHeat={showHeat} />}
      </div>
    </div>
  )
})

function Grid() {
  const [pressed] = usePressed()
  return <GridLines scale={getScale(summarize(pressed).max)} />
}

// only renders when the scale steps up. lines are keyed by their value, so they
// glide to their new place together with the keys
const GridLines = React.memo(({ scale }) => (
  <div className={styles.grid} aria-hidden="true">
    {getTicks(scale).map(tick => (
      <div key={tick} className={styles.gridLine} style={{'--level': tick / scale}}>
        {tick}
      </div>
    ))}
  </div>
))

// Runs on every note, so it skips React and touches only the keys that changed.
// CSS animates the result on the compositor.
function KeyMotion({ stage, showHeat }) {
  const [pressed] = usePressed()
  const heldNotes = useNotes()
  const keys = useRef(null)

  useLayoutEffect(() => {
    if (!keys.current) {
      keys.current = Array.from(stage.querySelectorAll(KEY_SELECTOR), item => ({
        item,
        body: item.querySelector('.piano-gadget-noteRender'),
      }))
    }

    const scale = getScale(summarize(pressed).max)
    NOTES.forEach((note, i) => {
      const key = keys.current[i]
      const count = pressed[note] || 0
      // histogram: strikes stretch the key. heat map: strikes heat it up
      const level = showHeat ? 0 : count / scale
      const heat = showHeat && count ? getHeat(count, scale) : null
      const color = heat === null
        ? (isBlack(note) ? EBONY : IVORY)
        : (isBlack(note) ? getHotEbony : getHotIvory)(heat)

      if (key.level !== level) {
        key.level = level
        key.body.style.setProperty('--level', level)
      }
      if (key.color !== color) {
        key.color = color
        key.body.style.backgroundColor = color
        key.item.toggleAttribute('data-hot', heat > .4)
      }
    })
  }, [stage, pressed, showHeat])

  useLayoutEffect(() => {
    const held = new Set(heldNotes)
    NOTES.forEach((note, i) => {
      const key = keys.current[i]
      if (!!key.held !== held.has(note)) {
        key.held = held.has(note)
        key.item.toggleAttribute('data-held', key.held)
      }
    })
  }, [heldNotes])

  return null
}

function Tooltip({ stage, showHeat }) {
  // {note, x} of the hovered key
  const [hovered, setHovered] = useState(null)

  useEffect(() => {
    const onMouseOver = e => {
      const item = e.target.closest(KEY_SELECTOR)
      if (!item)
        return setHovered(null)
      const note = NOTES[Array.from(item.parentNode.children).indexOf(item)]
      const key = item.querySelector('.piano-gadget-noteRender').getBoundingClientRect()
      const x = key.left + key.width / 2 - stage.getBoundingClientRect().left
      setHovered(hovered => hovered && hovered.note === note ? hovered : {note, x})
    }
    const onMouseLeave = () => setHovered(null)
    stage.addEventListener('mouseover', onMouseOver)
    stage.addEventListener('mouseleave', onMouseLeave)
    return () => {
      stage.removeEventListener('mouseover', onMouseOver)
      stage.removeEventListener('mouseleave', onMouseLeave)
    }
  }, [stage])

  return hovered && <TooltipContent {...hovered} showHeat={showHeat} />
}

// separate, so counts are only followed while a key is hovered
function TooltipContent({ note, x, showHeat }) {
  const [pressed] = usePressed()
  const { total, max } = summarize(pressed)
  const count = pressed[note] || 0

  return (
    <div className={styles.tip}
      style={{'--x': `${x}px`, '--level': showHeat ? 0 : count / getScale(max)}}>
      <strong>{note}</strong>
      {count > 0
        ? <span>{count} {count === 1 ? 'strike' : 'strikes'}, {formatShare(count / total)}</span>
        : <span>Not played yet</span>}
    </div>
  )
}

// octave names, on the front of every C
const Engraving = React.memo(({ note }) =>
  /^C\d/.test(note) ? <div className={styles.engraving}>{note}</div> : null)


// only counts keys that exist on the displayed piano
function summarize(pressed) {
  let total = 0
  let max = 0
  let leaders = []
  for (const note of NOTES) {
    const count = pressed[note] || 0
    total += count
    if (count > max) {
      max = count
      leaders = [note]
    } else if (count && count === max) {
      leaders.push(note)
    }
  }
  return { total, max, leaders }
}

// how many strikes make a full-length key. it grows in steps, so usually only the
// played key moves, rather than all the others shrinking to make room for it
function getScale(max) {
  let scale = 5
  while (scale < max) {
    scale = Math.ceil(scale * 1.25)
  }
  return scale
}

// a single strike is the palest shade, a full scale of them is the deepest
const getHeat = (count, scale) => (count - 1) / (scale - 1)

// round numbers (steps of 1, 2, 5, 10, 20, 50...), at most 5 of them
function getTicks(scale) {
  let step = 1
  for (let i = 1; scale / step > 5; i++) {
    step = [1, 2, 5][i % 3] * 10 ** Math.floor(i / 3)
  }
  return Array.from({length: Math.floor(scale / step)}, (_, i) => (i + 1) * step)
}

function getCaption({ total, max, leaders }) {
  if (!total)
    return 'Play something'
  const strikes = `${max} of ${total} ${total === 1 ? 'strike' : 'strikes'}`
  if (leaders.length === 1)
    return `${leaders[0]} leads with ${strikes}`
  if (leaders.length === 2)
    return `${leaders[0]} and ${leaders[1]} lead with ${strikes} each`
  return `${total} strikes, ${leaders.length} keys in the lead`
}

function formatShare(share) {
  const percent = share * 100
  return percent < 1 ? 'under 1%' : `${Math.round(percent)}% of all`
}

export { default as config } from './config'
