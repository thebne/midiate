import React from 'react'
import IconButton from '@material-ui/core/IconButton'
import MicIcon from '@material-ui/icons/Mic'
import MicOffIcon from '@material-ui/icons/MicOff'
import { useMic } from '../api/mic'

// always visible, so it's clear when the microphone is on
export default function MicButton() {
  const { active, status, setActive } = useMic()
  const label = active ? 'Stop listening with the microphone' : 'Listen with the microphone'
  return (
    <IconButton onClick={() => setActive(!active)} aria-label={label} title={label}
      aria-pressed={active}
      style={{color: status === 'on' ? 'var(--red)' : 'inherit'}}>
      {active ? <MicIcon /> : <MicOffIcon />}
    </IconButton>
  )
}
