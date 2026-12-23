import React, { useEffect, useLayoutEffect, useRef } from 'react'
import { useDispatch } from 'react-redux'
import { useMic, DEFAULT_MIC_SENSITIVITY } from '../../../../api/mic'
import { useLastEvent } from '../../../../api/events'
import { useNoSleep } from '../../../../api/misc'
import { useSetting, useSessionValue } from '../../../../api/settings'
import { sendMicEvent, toggleDrawer } from '../../../../redux/actions'

// after another input plays, for how long the microphone might still hear it
const ECHO_MS = 1000

export default function MicHandler() {
  const { active, setActive } = useMic()
  const [, setStatus] = useSessionValue('micStatus', 'off')
  const [, setDevices] = useSessionValue('micDevices', [])
  const [deviceId] = useSetting('micDeviceId', '')
  const [sensitivity] = useSetting('micSensitivity', DEFAULT_MIC_SENSITIVITY)
  const detector = useRef(null)
  const dispatch = useDispatch()
  const others = useOtherInputs()

  // can be changed while listening
  const latestSensitivity = useRef(sensitivity)
  useEffect(() => {
    latestSensitivity.current = sensitivity
    if (detector.current)
      detector.current.postMessage({ sensitivity })
  }, [sensitivity])

  useEffect(() => {
    if (!active)
      return

    let isStopped = false
    let stop = () => {}
    const held = new Set()
    let prevTime = null
    const send = (key, velocity, time) => {
      const deltaTime = prevTime === null ? 0 : Math.max(time - prevTime, 0)
      prevTime = time
      velocity ? held.add(key) : held.delete(key)
      dispatch(sendMicEvent(deltaTime, [144, key, velocity]))
    }
    const onNote = ({ key, velocity, time }) => {
      if (velocity ? !others.current.isPlaying() : held.has(key))
        send(key, velocity, time)
    }
    const fail = status => {
      if (isStopped)
        return
      setStatus(status)
      setActive(false)
      // that's where it's explained
      dispatch(toggleDrawer(true))
    }

    setStatus('starting')
    listen(deviceId, onNote, () => fail('missing')).then(({ port, stop: stopListening }) => {
      if (isStopped)
        return stopListening()
      stop = stopListening
      detector.current = port
      port.postMessage({ sensitivity: latestSensitivity.current })
      setStatus('on')
      // names of devices are available only after there's a permission
      navigator.mediaDevices.enumerateDevices().then(devices =>
        setDevices(devices
          .filter(d => d.kind === 'audioinput' && d.deviceId !== 'default')
          .map(({ deviceId, label }) => ({ deviceId, label }))))
    }).catch(e => {
      console.warn('microphone is unavailable', e)
      fail({ NotAllowedError: 'denied', NotFoundError: 'missing' }[e.name] || 'unsupported')
    })

    return () => {
      isStopped = true
      detector.current = null
      stop()
      held.forEach(key => send(key, 0, prevTime))
      // keep the reason if it failed
      setStatus(status => status === 'on' || status === 'starting' ? 'off' : status)
    }
  }, [active, deviceId, others, dispatch, setActive, setStatus, setDevices])

  return active ? <KeepAwake /> : null
}

// nobody touches the screen while playing another instrument
function KeepAwake() {
  useNoSleep()
  return null
}

// Notes of other inputs are probably heard from the speakers, so without this every one
// of them would be played twice
function useOtherInputs() {
  const lastEvent = useLastEvent()
  const state = useRef(null)
  if (!state.current) {
    const held = new Set()
    let lastTime = -Infinity
    state.current = {
      update: ({ key, messageType }) => {
        messageType === 'noteon' ? held.add(key) : held.delete(key)
        lastTime = performance.now()
      },
      isPlaying: () => held.size > 0 || performance.now() - lastTime < ECHO_MS,
    }
  }
  useLayoutEffect(() => {
    if (lastEvent && lastEvent.source.type !== 'mic'
      && (lastEvent.messageType === 'noteon' || lastEvent.messageType === 'noteoff'))
      state.current.update(lastEvent)
  }, [lastEvent])
  return state
}

// returns the port of the detector, and a function that stops listening
async function listen(deviceId, onNote, onEnded) {
  if (!navigator.mediaDevices || !window.AudioWorkletNode)
    throw new Error('not supported by the browser')

  // iPhones have to know in advance
  const setAudioSession = type => {
    if (navigator.audioSession)
      navigator.audioSession.type = type
  }
  setAudioSession('play-and-record')

  const stream = await navigator.mediaDevices.getUserMedia({
    audio: {
      // a different device is better than none
      deviceId: deviceId || undefined,
      // these are made for speech, and ruin music
      echoCancellation: false,
      noiseSuppression: false,
      autoGainControl: false,
    },
  }).catch(e => {
    setAudioSession('playback')
    throw e
  })
  const context = new AudioContext({ latencyHint: 'interactive' })
  // when it's on since the last visit, browsers might wait for a click. phones also
  // stop it when the screen is locked
  const resume = () => context.state !== 'running' && context.resume()
  const stop = () => {
    window.removeEventListener('pointerdown', resume)
    window.removeEventListener('keydown', resume)
    stream.getTracks().forEach(track => track.stop())
    document.removeEventListener('visibilitychange', resume)
    context.close()
    setAudioSession('playback')
  }

  let detector
  try {
    await context.audioWorklet.addModule(new URL('../../mic/detector.js', import.meta.url))
    detector = new AudioWorkletNode(context, 'note-detector', { numberOfOutputs: 0 })
    detector.port.onmessage = ({ data }) => data.forEach(onNote)
    context.createMediaStreamSource(stream).connect(detector)
    stream.getTracks().forEach(track => track.onended = onEnded)
    window.addEventListener('pointerdown', resume)
    window.addEventListener('keydown', resume)
    document.addEventListener('visibilitychange', resume)
    resume()
  } catch (e) {
    stop()
    throw e
  }
  return { port: detector.port, stop }
}
