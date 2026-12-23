import React from 'react'
import { useChords, arePropsEqual } from './utils'

const Detection = React.memo(function ({chords}) {
  return chords.length
    ? <span style={{color: 'var(--red)'}}>{chords[0]}</span>
    : <span style={{color: 'var(--ink-soft)', fontWeight: 400}}>Chord</span>
}, arePropsEqual)

export default function StatusBar() {
  const [chords, id] = useChords()
  return <Detection chords={chords} id={id} />
}
