import { useCallback } from 'react'
import { Midi } from '@tonaljs/tonal'
import { useSendEvent } from '../../api/events'

// makes a piano playable with the mouse: <Piano {...useSendNotes()} />
export default function useSendNotes() {
  const sendEvent = useSendEvent()
  const onPress = useCallback(note =>
    sendEvent(new Uint8Array([144, Midi.toMidi(note), 64]))
  , [sendEvent])
  const onRelease = useCallback(note =>
    sendEvent(new Uint8Array([144, Midi.toMidi(note), 0]))
  , [sendEvent])
  return { onPress, onRelease }
}
