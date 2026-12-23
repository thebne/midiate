import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Midi } from "@tonaljs/tonal"
import Soundfont from 'soundfont-player'
import { useLastEvent } from '../../api/events'
import { useToggleStatusBarVisibility } from '../../api/settings'
import { useInstrumentType, useLoading, useTranspose } from './settings'

// browsers limit the number of contexts, so share one between all instruments
let audioContext = null
const getAudioContext = () => {
  if (!audioContext) {
    audioContext = new AudioContext()
    // play even when a phone is on silent, like other music apps
    if (navigator.audioSession && navigator.audioSession.type === 'auto')
      navigator.audioSession.type = 'playback'
    // browsers don't allow sound before the first touch, and phones stop it when the
    // screen is locked
    const resume = () => audioContext.state !== 'running' && audioContext.resume()
    for (const event of ['pointerdown', 'pointerup', 'touchend', 'keydown']) {
      window.addEventListener(event, resume)
    }
  }
  return audioContext
}

export default function () {
  const lastEvent = useLastEvent()
  const toggleStatusBarVisibility = useToggleStatusBarVisibility()
  const [type] = useInstrumentType()
  const [loading, setLoading] = useLoading()
  const [transpose] = useTranspose()
  const [instrument, setInstrument] = useState(null)
  // mapping of note name to its playing sound
  const playing = useRef({})

  const playSound = useCallback(lastEvent => {
    if (loading || !instrument || !type)
      return

    const note = Midi.midiToNoteName(lastEvent.key + transpose * 2)

    playing.current[note] = instrument.start(note, null, {
      loop: true,
      gain: lastEvent.velocity / 127
    })
  }, [loading, instrument, type, transpose])

  const stopSound = useCallback(lastEvent => {
    if (loading || !instrument || !type)
      return

    const note = Midi.midiToNoteName(lastEvent.key + transpose * 2)

    const node = playing.current[note]
    if (!node) {
      // can't find any specific note, stop everything
      instrument.stop()
      playing.current = {}
      return
    }
    node.stop()
    delete playing.current[note]
  }, [loading, instrument, type, transpose])

  // toggle hide/show status bar
  useEffect(() => {
    toggleStatusBarVisibility(!!type)
  }, [type, toggleStatusBarVisibility])

  // send output to devices
  useEffect(() => {
    setLoading(true)
    if (!type) {
      return
    }
    Soundfont.instrument(getAudioContext(), type).then(function (instrument) {
      setInstrument(instrument)
      setLoading(false)
    })
  }, [type, setInstrument, setLoading])

  // layout effect, so sound doesn't wait for the screen to be painted
  useLayoutEffect(() => {
    // what the microphone hears is already heard by everyone. playing it again would
    // also make the microphone hear it again
    if (!lastEvent || lastEvent.source.type === 'mic')
      return 

    if (lastEvent.messageType === 'noteon') {
      playSound(lastEvent)
    } else if (lastEvent.messageType === 'noteoff') {
      stopSound(lastEvent)
    }
  }, [lastEvent, playSound, stopSound])
  
  return null
}
