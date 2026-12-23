import React, { useEffect, useMemo, useRef, useState } from 'react'
import { useTheme } from '@material-ui/core/styles'
import TextField from '@material-ui/core/TextField'
import Button from '@material-ui/core/Button'
import Autocomplete from '@material-ui/lab/Autocomplete'
import clsx from 'clsx'
import { Note, Scale, Midi } from '@tonaljs/tonal'
import Piano from '../../gadgets/piano'
import { useNotes } from '../../api/notes'
import useFollowNotes from '../../gadgets/piano/useFollowNotes'
import useSendNotes from '../../gadgets/piano/useSendNotes'
import Page from '../../ui/page'
import Choice from '../../ui/choice'
import { isTouch, isPhone } from '../../utils/device'
import { useScale, useShowAllKeys } from './settings'
import styles from './simulator.module.css'

const ANIMATION_DURATION_S = 15

export default function PianoSimulator () {
  const sendNotes = useSendNotes()
  const notes = useNotes()
  const [showAllKeys] = useShowAllKeys()
  const scroller = useRef(null)
  useFollowNotes(scroller, showAllKeys)
  const [scale,] = useScale()

  // mark the notes of the scale, if one is selected
  const scaleClasses = useMemo(() => {
    if (!scale.name || !scale.pitchClass) {
      return {}
    }
    const clss = {}
    Scale.get(`${scale.pitchClass}1 ${scale.name}`).notes.forEach((n, i) =>
      clss[toPitchClass(n)] = clsx(styles.inScale, i === 0 && styles.scaleRoot))
    return clss
  }, [scale])

  // classes and props of each pressed note
  const { pressedClasses, pressedProps } = useMemo(() => {
    const pressedClasses = {}
    const pressedProps = {}
    const hasScale = !!Object.keys(scaleClasses).length
    notes.forEach(n => {
      const isOff = hasScale && !(Note.pitchClass(n) in scaleClasses)
      pressedClasses[n] = clsx('pressed', isOff && styles.off)
      pressedProps[n] = {pressed: true, isOff}
    })
    return { pressedClasses, pressedProps }
  }, [notes, scaleClasses])

  // Memoize merged classNames to avoid creating new object on every render
  const mergedClassNames = useMemo(() =>
    ({...pressedClasses, ...scaleClasses})
  , [pressedClasses, scaleClasses])

  return (
    <Page className={clsx(styles.root, showAllKeys && styles.allKeys)} caption={<ScaleSelect />} actions={<ScaleActions />}>
      <div className={styles.scroller} ref={scroller}>
        <div className={styles.stage}>
          <Piano
            NoteEffectComponent={NoteEffect}
            NoteEffectProps={pressedProps}
            classNames={mergedClassNames}
            startNote="A0" endNote="C8"
            {...sendNotes}
          />
        </div>
      </div>
    </Page>
  )
}

// normalize to the names used by the piano
const toPitchClass = note =>
  Note.pitchClass(Midi.midiToNoteName(Midi.toMidi(note)))

// rendered inside every key: its trails, and octave names on the front of every C
const NoteEffect = React.memo(({note, pressed, isOff}) => (
  <React.Fragment>
    {/* trails are nothing but movement */}
    {!useTheme().easyMode && <Trails pressed={pressed} isOff={isOff} />}
    {/^C\d/.test(note) && <div className={styles.octave}>{note}</div>}
  </React.Fragment>
))

const Trails = React.memo(({pressed, isOff}) => {
  const [trails, setTrails] = useState([])
  const nextId = useRef(0)
  const activeTrailId = useRef(null)

  // Add new trail when pressed, mark as released when unpressed
  React.useEffect(() => {
    if (pressed) {
      const id = nextId.current++
      activeTrailId.current = id
      setTrails(t => [...t, { id, isOff, startTime: Date.now(), released: false }])
    } else if (activeTrailId.current !== null) {
      const releasedId = activeTrailId.current
      activeTrailId.current = null
      setTrails(t => t.map(trail =>
        trail.id === releasedId
          ? { ...trail, released: true, releaseTime: Date.now() }
          : trail
      ))
    }
    // isOff is only relevant when the note starts
  }, [pressed])

  // Clean up old trails after they finish animating
  React.useEffect(() => {
    const releasedTrails = trails.filter(t => t.released)
    if (releasedTrails.length === 0) return
    const timeout = setTimeout(() => {
      const now = Date.now()
      setTrails(t => t.filter(trail =>
        !trail.released || now - trail.releaseTime < ANIMATION_DURATION_S * 1000
      ))
    }, ANIMATION_DURATION_S * 1000)
    return () => clearTimeout(timeout)
  }, [trails])

  return (
    <>
      {trails.map(trail => (
        <div
          key={trail.id}
          className={clsx(
            styles.lane,
            trail.released ? styles.releasing : styles.growing
          )}
          style={{'--duration': `${ANIMATION_DURATION_S}s`}}
        >
          <div className={styles.track}>
            <div
              className={clsx(styles.trail, trail.isOff && styles.offTrail)}
              style={trail.released ? {
                height: `${Math.min((trail.releaseTime - trail.startTime) / 1000 / ANIMATION_DURATION_S * 100, 100)}em`
              } : undefined}
            />
          </div>
        </div>
      ))}
    </>
  )
}, (prev, next) => prev.pressed === next.pressed)

// all scales are simply way too much...
//const allScales = Scale.names().sort((a, b) => a.localeCompare(b))
const allScales = [
  'major',
  'minor',
  'blues', 
  'harmonic minor',
  'melodic minor',
  'pentatonic',
  'minor pentatonic',
  'dorian',
  'lydian',
  'mixolydian',
  'locrian',
]
const allNotes = Scale.get('a chromatic').notes

const toOption = value => ({ value, label: value })

const ScaleSelect = React.memo(function () {
  const [scale, setScale] = useScale()

  if (isPhone)
    return (
      <>
        <Choice label="Key" placeholder="Key" value={scale.pitchClass}
          options={allNotes.map(toOption)}
          onChange={v => setScale(scale => ({...scale, pitchClass: v}))} />
        <Choice label="Scale" placeholder="Scale" value={scale.name}
          options={allScales.map(toOption)}
          onChange={v => setScale(scale => ({...scale, name: v}))} />
      </>
    )

  return (
    <>
      <Autocomplete
        value={scale.pitchClass || null}
        options={allNotes}
        className={styles.pitchClass}
        renderInput={(params) => <TextField {...params} placeholder="Key" />}
        onChange={(e, v) => {
          if (!v || allNotes.indexOf(v) !== -1)
            setScale(scale => ({...scale, pitchClass: v}))
        }}
      />
      <Autocomplete
        value={scale.name || null}
        options={allScales}
        className={styles.scale}
        renderInput={(params) => <TextField {...params} placeholder="Scale" />}
        onChange={(e, v) => {
          if (!v || allScales.indexOf(v) !== -1)
            setScale(scale => ({...scale, name: v}))
        }}
      />
    </>
  )
})

const getRandomScale = () => ({
  pitchClass: allNotes[Math.floor(Math.random() * allNotes.length)],
  name: allScales[Math.floor(Math.random() * allScales.length)],
})

const ScaleActions = React.memo(function () {
  const [scale, setScale] = useScale()
  const [random, setRandom] = useState(getRandomScale)
  const [showAllKeys, setShowAllKeys] = useShowAllKeys()

  return (
    <>
      {isTouch &&
        <Button onClick={() => setShowAllKeys(!showAllKeys)}>
          {showAllKeys ? 'Bigger keys' : 'All keys'}
        </Button>}
      <Button onClick={() => {
        setScale(random)
        setRandom(getRandomScale())
      }}>
        {isPhone ? 'Random' : `Try ${random.pitchClass} ${random.name}`}
      </Button>
      <Button onClick={() => setScale({})} disabled={!scale.pitchClass && !scale.name}>
        Clear
      </Button>
    </>
  )
})
