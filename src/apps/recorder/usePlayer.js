import { useEffect } from 'react'
import { useSendEvent } from '../../api/events'
import { useSessionValue } from '../../api/settings'

const NOTE_OFF = 0x80
const CONTROL_CHANGE = 0xb0
const SUSTAIN_PEDAL = 64

// when the replay started, on the clock of performance.now(). null when it's not playing
export const usePlayingSince = () =>
  useSessionValue('playingSince', null)

// Plays a recording by sending its events again, so every app reacts to them, and they
// sound like any other note
export default function usePlayer(events) {
  const sendEvent = useSendEvent()
  const [playingSince, setPlayingSince] = usePlayingSince()

  useEffect(() => {
    if (playingSince === null)
      return

    let next = 0
    let timeout = null
    // what to send to release everything that's pressed
    const releases = new Map()

    const send = data => {
      const [status, key, value] = data
      const type = status & 0xf0
      const channel = status & 0x0f
      if (type === 0x90 && value > 0)
        releases.set(`${channel}-${key}`, [NOTE_OFF | channel, key, 0])
      else if (type === 0x90 || type === NOTE_OFF)
        releases.delete(`${channel}-${key}`)
      else if (type === CONTROL_CHANGE && key === SUSTAIN_PEDAL)
        releases.set(`${channel}-pedal`, [status, key, 0])
      sendEvent(new Uint8Array(data))
    }

    const play = () => {
      const position = performance.now() - playingSince
      while (next < events.length && events[next].time <= position) {
        send(events[next++]._data)
      }
      if (next < events.length)
        timeout = setTimeout(play, events[next].time - position)
      else
        setPlayingSince(null)
    }
    timeout = setTimeout(play, 0)

    return () => {
      clearTimeout(timeout)
      // not immediately, because React would combine all events to one
      setTimeout(() => releases.forEach(data => sendEvent(new Uint8Array(data))), 0)
    }
  }, [playingSince, setPlayingSince, events, sendEvent])
}
