import React, { useCallback, useEffect, useMemo, useRef } from 'react'
import { Note, Scale, Midi } from "@tonaljs/tonal"
import { makeStyles } from '@material-ui/core/styles'
import clsx from 'clsx'

// width of a white key, everything else is relative to it. can be set from outside
const KEY_WIDTH = 'var(--piano-key-w, calc(var(--vw) * 1.5))'
const KEY_HEIGHT = `var(--piano-key-h, calc(${KEY_WIDTH} * 6.2))`

const useStyles = makeStyles(theme => ({
  root: {
    height: "100%",
    display: "flex",
    flexDirection: "column",
    justifyContent: "flex-end",
    contain: 'strict',
  },
  pianoContainer: {
    display: "flex",
    justifyContent: "center",
  },
  
  pianoBody: {
    display: "inline-block",
    position: "relative",
  },
  
  notesList: {
    display: "flex",
    height: KEY_HEIGHT,
    margin: 0,
    padding: 0,
  },
  
  // fingers play it, rather than scroll, zoom or select
  playable: {
    touchAction: 'none',
    userSelect: 'none',
    WebkitUserSelect: 'none',
    WebkitTouchCallout: 'none',
  },

  // ivory and ebony. the color is separate from the light that falls on it, so
  // apps can change only the color
  noteRender: {
    height: KEY_HEIGHT,
    width: KEY_WIDTH,
    borderRadius: "2px 2px 4px 4px",
    backgroundColor: "#fdfaf2",
    backgroundImage: "linear-gradient(to right, rgba(80,55,30,.14), transparent 16%, transparent 80%, rgba(80,55,30,.16))",
    boxShadow: "inset 0 1px 0 rgba(255,255,255,.8), inset 0 -6px 5px -3px rgba(70,45,25,.28), inset -1px 0 0 rgba(60,42,30,.4), 0 0 5px rgba(0,0,0,.25)",
    // translate and not transform, which apps use for moving the keys
    transition: "translate .09s ease-out, background-color .15s ease-out",
    contain: 'strict',

    '$white.pressed &': {
      backgroundColor: "#ebe4d8",
      translate: "0 5px",
    },
    
    '$black &': {
      position: 'relative',
      height: `calc(${KEY_HEIGHT} * .62)`,
      width: `calc(${KEY_WIDTH} * .56)`,
      zIndex: 2,
      borderRadius: '2px 2px 3px 3px',
      backgroundColor: "#1d1a1b",
      backgroundImage: "linear-gradient(to right, rgba(0,0,0,.4), rgba(255,255,255,.2) 22%, rgba(255,255,255,.04) 45%, rgba(0,0,0,.45))",
      boxShadow: "inset 0 1px 0 rgba(255,255,255,.35), inset 0 -8px 3px -2px rgba(255,255,255,.14), 3px 4px 6px rgba(0,0,0,.42)",
    },
    '$black.pressed &': {
      backgroundColor: "#3a3536",
      translate: "0 3px",
    }
  },
  
  noteBody: {
    position: "relative",
  },
  black: {
    '& $noteBody': {
      position: "absolute",
      left: `calc(${KEY_WIDTH} * -.28)`,
    },
  },
  white: {},
  
  noteItem: {
    margin: 0,
    padding: 0,
    listStyle: "none",
    position: "relative",
  },
}))

const MIDI_START_NOTE = 0
const MIDI_END_NOTE = 127

// if singleOctave is a note name, create only a single octave starting from this name
export default function Piano({classNames={}, styles={}, singleOctave,
  startNote, endNote, onPress=null, onRelease=null,
  NoteEffectComponent, NoteEffectProps={}}) {
  const classes = useStyles()
  const list = useRef(null)
  usePointers(list, onPress, onRelease)

  // Memoize getClass to prevent recreation on every render
  const getClass = useCallback(
    name => `${classes[name] || ''} piano-gadget-${name}`,
    [classes]
  )

  // Memoize notes array - only recalculate when range changes
  const notes = useMemo(() => {
    if (singleOctave) {
      // aggregate notes, ignore different octaves (use 1 as the octave)
      for (const [note, cls] in Object.entries(classNames)) {
        classNames[`${Note.pitchClass(note)}1`] = cls
      }
      // create a chromatic scale (including blacks and whites) from root
      return Scale.get(`${singleOctave}1 chromatic`).notes
    } else {
      // convert textual note (e.g. Ab4) to midi numbers, check range and return to text
      const startMidi = Midi.toMidi(startNote) || MIDI_START_NOTE
      const endMidi = Midi.toMidi(endNote) || MIDI_END_NOTE
      if (startMidi > endMidi)
        throw new Error(`start > end: ${startNote} > ${endNote}`)
      if (endMidi > MIDI_END_NOTE || startMidi < MIDI_START_NOTE)
        throw new Error(`start or end out of bounds: `
          `${startNote} < ${MIDI_START_NOTE} ||  ${endNote} > ${MIDI_END_NOTE}`)

      // translate range back from midi numbers to textual notes
      return [...Array(endMidi - startMidi + 1).keys()].map(m => Note.fromMidi(startMidi + m))
    }
    // classNames are only used by singleOctave
  }, [singleOctave, startNote, endNote, singleOctave && classNames])
	
	return (
    <div className={getClass('root')}>
      <div className={getClass('pianoContainer')}>
        <div className={getClass('pianoBody')}>
          <ul className={clsx(getClass('notesList'), onPress && classes.playable)}
            ref={list} data-touch={onPress && true}>
            {notes.map(n => 			
              <PianoKey 
                key={n} 
                note={n} 
                className={clsx(classNames[n], classNames[Note.pitchClass(n)])} 
                style={styles[n]}
                getClass={getClass}
                NoteEffectComponent={NoteEffectComponent}
                NoteEffectProps={NoteEffectProps[n]}
              />

            )}
          </ul>
        </div>
      </div>
    </div>
  )
}

// Play with the mouse or with any number of fingers. Sliding to another key plays it
function usePointers(list, onPress, onRelease) {
  useEffect(() => {
    if (!onPress)
      return
    const element = list.current
    // which key each finger is on
    const pointers = new Map()
    const move = (id, note) => {
      const previous = pointers.get(id)
      if (note === previous)
        return
      pointers.delete(id)
      // another finger might be on the same key
      const isHeld = n => Array.from(pointers.values()).includes(n)
      if (previous && !isHeld(previous) && onRelease)
        onRelease(previous)
      if (note && !isHeld(note))
        onPress(note)
      if (note !== undefined)
        pointers.set(id, note)
    }
    // null when it's not on a key
    const getNote = e => {
      const target = document.elementFromPoint(e.clientX, e.clientY)
      const key = target && target.closest('[data-note]')
      return key && element.contains(key) ? key.getAttribute('data-note') : null
    }

    const onDown = e => {
      if (e.button === 0)
        move(e.pointerId, getNote(e))
    }
    const onMove = e => pointers.has(e.pointerId) && move(e.pointerId, getNote(e))
    const onUp = e => pointers.has(e.pointerId) && move(e.pointerId, undefined)
    // opens on a long touch
    const onContextMenu = e => e.preventDefault()

    element.addEventListener('pointerdown', onDown)
    element.addEventListener('contextmenu', onContextMenu)
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
    window.addEventListener('pointercancel', onUp)
    return () => {
      element.removeEventListener('pointerdown', onDown)
      element.removeEventListener('contextmenu', onContextMenu)
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
      window.removeEventListener('pointercancel', onUp)
      Array.from(pointers.keys()).forEach(id => move(id, undefined))
    }
  }, [list, onPress, onRelease])
}

const PianoKey = React.memo(({note, className, style, getClass,
  NoteEffectComponent, NoteEffectProps}) => { 

  const type = Note.accidentals(Note.simplify(note)).length ? "black" : "white"

  return (
    <li className={clsx(
      // generic styling
      getClass('noteItem'), 
      // className from props.classNames[note]
      className, 
      // black / white
      getClass(type), 
    )}
    data-note={note}
    >
      <div className={getClass('noteBody')}>
        <div className={getClass('noteRender')} style={style} />
        {NoteEffectComponent && 
          <NoteEffectComponent 
            note={note}
            {...(NoteEffectProps || {})}
          />
        }
      </div>
    </li>
  )
}, (prevProps, nextProps) => {
  // Shallow equality check - much faster than JSON.stringify
  const shallowEqual = (a, b) => {
    if (a === b) return true
    if (!a || !b) return a === b
    const keysA = Object.keys(a)
    const keysB = Object.keys(b)
    if (keysA.length !== keysB.length) return false
    return keysA.every(key => a[key] === b[key])
  }

  return prevProps.className === nextProps.className
    && shallowEqual(prevProps.style, nextProps.style)
    && shallowEqual(prevProps.NoteEffectProps, nextProps.NoteEffectProps)
})
