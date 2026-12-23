import { useEffect } from 'react'
import { useChords } from './utils'
import { useChordHistory } from './settings'

export default function BackgroundTask() {
  const [chords, id] = useChords()
  const [, setChordHistory] = useChordHistory()

  useEffect(() => {
    if (!chords.length)
      return
    setChordHistory(chordHistory => {
      let newHistory = [...chordHistory]
      // update
      if (newHistory[newHistory.length - 1] 
        && newHistory[newHistory.length - 1].id === id) {
        newHistory[newHistory.length - 1].chords = chords
        return newHistory
      }
      // shrink
      if (newHistory.length > 10)
        newHistory = newHistory.slice(newHistory.length - 10)
      // add
      return newHistory.concat({chords, id})
    })
  }, [chords, id, setChordHistory])

  return null
}
