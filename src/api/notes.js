import { useMemo, useState, useLayoutEffect } from 'react'
import { useLastEvent } from './events'

// get currently-played notes after an event. returns the same array if nothing changed
const reduceNotes = (notes, event) => {
  switch (event.messageType) {
    case 'noteon':
      return notes.some(n => n.key === event.key) ? notes : [...notes, {...event}]
    case 'noteoff':
      return notes.some(n => n.key === event.key)
        ? notes.filter(n => n.key !== event.key) : notes
    default:
      return notes
  }
}

export const useNotes = (config={}) => {
  const {data='simple'} = config
  const lastEvent = useLastEvent()
  const [notes, setNotes] = useState([])

  // layout effect, so notes are updated in the same frame as the event
  useLayoutEffect(() => {
    if (lastEvent) {
      setNotes(notes => reduceNotes(notes, lastEvent))
    }
  }, [lastEvent])

  return useMemo(() => {
    switch (data) {
      case 'simple':
        return notes.map(n => n.note)
      case 'extended':
        return notes
      default:
        throw new Error(`unknown data mode ${data}`)
    }
  }, [data, notes])
}

const reduceSmartNotes = (smartNotes, notes) => {
  // handle alteration of current notes
  if (smartNotes.events.length) {
    if (notes.length === 0) {
      // all notes removed
      return { events: [], id: smartNotes.id + 1 }
    }
    if (isSubset(notes.map(e => e.key), smartNotes.events.map(e => e.key))) {
      // notes were removed, but not all - not a new detection
      return smartNotes
    }
    return { events: [...notes], id: smartNotes.id }
  }
  return { events: [...notes], id: smartNotes.id + 1 }
}

export const useSmartNotes = (config={}) => {
  const {data='simple'} = config
  const lastEvent = useLastEvent()
  // both are kept in one state, so every event causes a single update
  const [{smartNotes}, setState] = useState({notes: [], smartNotes: {id: 0, events: []}})

  useLayoutEffect(() => {
    if (!lastEvent
      || (lastEvent.messageType !== 'noteon' && lastEvent.messageType !== 'noteoff')) {
      return
    }
    setState(state => {
      const notes = reduceNotes(state.notes, lastEvent)
      let smartNotes = reduceSmartNotes(state.smartNotes, state.notes)
      if (notes !== state.notes) {
        smartNotes = reduceSmartNotes(smartNotes, notes)
      }
      return notes === state.notes && smartNotes === state.smartNotes
        ? state : {notes, smartNotes}
    })
  }, [lastEvent])

  return useMemo(() => {
    switch (data) {
      case 'simple':
        return smartNotes.events.map(n => n.note)
      case 'extended':
        return smartNotes
      default:
        throw new Error(`unknown data mode ${data}`)
    }
  }, [data, smartNotes])
}

// is a subset of b - O(n) using Set instead of O(n²)
const isSubset = (a, b) => {
  const setB = new Set(b)
  return a.every(val => setB.has(val))
}
