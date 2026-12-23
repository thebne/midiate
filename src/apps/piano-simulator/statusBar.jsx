import React from 'react'
import { Note } from '@tonaljs/tonal'
import { useLastEvent } from '../../api/events'
import styles from './style.module.css'

export default () => {
  const lastEvent = useLastEvent()
  if (!lastEvent || !lastEvent.note)
    return <span className={styles.placeholder}>Note</span>

  return (
    <div className={[styles.note, styles[lastEvent.messageType]].join(' ')}>
      <span>{Note.pitchClass(lastEvent.note)}</span>
      <span className={styles.octave}>{Note.octave(lastEvent.note)}</span>
    </div>
  )
}
