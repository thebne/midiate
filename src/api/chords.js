import { useMemo } from 'react'
import { Midi, Chord, Progression } from "@tonaljs/tonal"
import { useSmartNotes } from './notes'


const defaultFilter = notes => notes.events.map(e => e.note)

// detection is expensive, and several apps detect the same notes on every event
const CACHE_SIZE = 50
const cache = new Map()

// the returned array is shared, don't modify it
export function detect(notes) {
  const current = [...notes].sort((n1, n2) => Midi.toMidi(n1) - Midi.toMidi(n2))
  const key = current.join()
  let chords = cache.get(key)
  if (!chords) {
    // clean capital M for major chords
    chords = Chord.detect(current).map(c => c.replace("M", "")).sort((a, b) => a.length - b.length)
    if (cache.size >= CACHE_SIZE) {
      // remove the oldest
      cache.delete(cache.keys().next().value)
    }
    cache.set(key, chords)
  }
  return chords
}

export const useChords = (filterFunction=defaultFilter) => {
  const notes = useSmartNotes({data: 'extended'})
  const detection = useMemo(() => detect(filterFunction(notes)),
    [notes, filterFunction])

  return [detection, notes.id]
}


export const useRelativeChords = (relativeScale, 
  filterFunction=defaultFilter) => {
  const [chords, id] = useChords(filterFunction)
  const roman = useMemo(() => {
    if (!relativeScale) {
      if (!chords.length) {
        return []
      }
      let [main, ...rest] = chords
      return [main, ...rest.filter(c => c.length <= main.length)] 
    }

    if (chords.length) {
      const numerals = Progression.toRomanNumerals(relativeScale, chords)
      return [numerals[0], chords[0]]
    }
    return []
  }, [chords, relativeScale])
  return [roman, id]
}
