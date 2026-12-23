import React, { useCallback, useMemo, useRef } from 'react'
import Button from '@material-ui/core/Button'
import IconButton from '@material-ui/core/IconButton'
import LowerIcon from '@material-ui/icons/ChevronLeft'
import HigherIcon from '@material-ui/icons/ChevronRight'
import { useNotes } from '../../api/notes'
import { useSetting } from '../../api/settings'
import { useMic } from '../../api/mic'
import Piano from './index'
import useSendNotes from './useSendNotes'
import useFollowNotes from './useFollowNotes'
import styles from './touchKeyboard.module.css'

// Phones have no letter keys to play with, so this is a piano for apps that don't show one
export default function TouchKeyboard({ initiallyOpen }) {
  const { active: isMicActive } = useMic()
  // until it's chosen, show it when there's no other way to play
  const [choice, setChoice] = useSetting('showTouchKeyboard', null)
  const isOpen = choice === null ? initiallyOpen && !isMicActive : choice
  const scroller = useRef(null)

  const move = useCallback(direction => {
    // an octave is 7 white keys
    const key = scroller.current.querySelector('.piano-gadget-white')
    scroller.current.scrollBy({
      left: direction * key.offsetWidth * 7,
      behavior: 'smooth',
    })
  }, [])

  return (
    <div className={styles.root}>
      <div className={styles.bar}>
        {isOpen &&
          <IconButton color="inherit" onClick={() => move(-1)} aria-label="Lower keys">
            <LowerIcon />
          </IconButton>}
        <Button onClick={() => setChoice(!isOpen)}>{isOpen ? 'Hide keys' : 'Show keys'}</Button>
        {isOpen &&
          <IconButton color="inherit" onClick={() => move(1)} aria-label="Higher keys">
            <HigherIcon />
          </IconButton>}
      </div>
      {isOpen && <Keys scroller={scroller} />}
    </div>
  )
}

const Keys = React.memo(function Keys({ scroller }) {
  const notes = useNotes()
  const sendNotes = useSendNotes()
  useFollowNotes(scroller)
  const classNames = useMemo(() =>
    Object.fromEntries(notes.map(n => [n, 'pressed']))
  , [notes])
  return (
    <div className={styles.scroller} ref={scroller}>
      <div className={styles.keys}>
        <Piano startNote="A0" endNote="C8" classNames={classNames} {...sendNotes} />
      </div>
    </div>
  )
})
