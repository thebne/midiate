import React, { useCallback, useRef, useState, useEffect } from 'react'
import clsx from 'clsx'
import Button from '@material-ui/core/Button'
import ButtonBase from '@material-ui/core/ButtonBase'
import RecordIcon from '@material-ui/icons/FiberManualRecord'
import PlayIcon from '@material-ui/icons/PlayArrow'
import StopIcon from '@material-ui/icons/Stop'
import { useLastEvent } from '../../api/events'
import { useToggleStatusBarVisibility,
  useSessionValue } from '../../api/settings'
import Page from '../../ui/page'
import { useMutedSound } from '../web-player/settings'
import Roll from './roll'
import usePlayer, { usePlayingSince } from './usePlayer'
import styles from './style.module.css'

const useEventHistory = () => 
  useSessionValue('eventHistory', [])
const useStartTime = () => 
  useSessionValue('startTime', null)
const useShouldRecord = () => 
  useSessionValue('shouldRecord', false)

// milliseconds since the first recorded note, without the time recording was paused
function getTime(history, startTime, now) {
  if (!history.length)
    return 0
  const last = history[history.length - 1]
  return last.time + Math.max(now - Math.max(last.receivedTime, startTime || 0), 0)
}

function saveByteArray(reportName, byte) {
  var blob = new Blob([byte], {type: "audio/midi"});
  var link = document.createElement('a');
  link.href = window.URL.createObjectURL(blob);
  var fileName = reportName;
  link.download = fileName;
  link.click();
}
const dtf = new Intl.DateTimeFormat('en-GB', {
  hour: 'numeric', 
  minute: 'numeric', 
  second: 'numeric',
  year: 'numeric',
  month: 'numeric',
  day: 'numeric',
})
const formatDate = date => dtf.format(date).replace(/(\/|:|, )/g, "-")

export default function () {
  const [eventHistory, setEventHistory] = useEventHistory()
  const [shouldRecord, setShouldRecord] = useShouldRecord()
  const [playingSince, setPlayingSince] = usePlayingSince()
  const isPlaying = playingSince !== null
  const { isMuted, unmute } = useMutedSound()
  const downloadFile = useCallback(async () => {
    const { writeMidi } = await import('midi-file')
    // whole numbers, without collecting rounding errors
    let previous = 0
    const getDelta = e => {
      const time = Math.round(e.time)
      const delta = time - previous
      previous = time
      return delta
    }
    const output = writeMidi({
      header: {
        // 1 tick = 1ms = 1000 microseconds = 500,000 / 500
        //. (default tempo, with no SetTempo message, is 500,000)
        ticksPerBeat: 500,
      },
      tracks: [
        eventHistory.filter(e =>
          e.messageType === 'noteon' || e.messageType === 'noteoff'
        ).map(e => {
          const deltaTime = getDelta(e)
          switch (e.messageType) {
            case 'noteon':
              return {
                type: 'noteOn',
                noteNumber: e.key,
                velocity: e.velocity,
                deltaTime,
              }
            case 'noteoff':
              return {
                type: 'noteOff',
                noteNumber: e.key,
                velocity: e.velocity,
                deltaTime,
              }
            default:
              return null
          }
        }).concat({
          deltaTime: 0,
          meta: true,
          type: 'endOfTrack',
        })
      ]
    })
    // not the time recording started, because it's reset on pause
    const name = `${formatDate(eventHistory[0].receivedTime)}_${formatDate(new Date())}_${eventHistory.length}.mid`
    saveByteArray(name, new Uint8Array(output))

  }, [eventHistory])

  const noteCount = eventHistory.filter(e => e.messageType === 'noteon').length
  const notes = `${noteCount} ${noteCount === 1 ? 'note' : 'notes'}`

  return (
    <Page
      keyboard="open"
      caption={isPlaying ? (isMuted ? 'Replaying, but sound is off' : `Replaying ${notes}`)
        : shouldRecord
        ? (noteCount ? `Recording, ${notes} so far` : 'Recording, play something')
        : (noteCount ? `${notes} recorded` : 'Press record, then play')}
      actions={<>
        {isPlaying && isMuted && <Button onClick={unmute}>Turn on sound</Button>}
        <Button onClick={downloadFile} disabled={!eventHistory.length}>
          Download MIDI
        </Button>
        <Button onClick={() => {
          setPlayingSince(null)
          setEventHistory([])
        }} disabled={!eventHistory.length}>
          Clear
        </Button>
      </>}
    >
      <div className={styles.layout}>
        <Roll events={eventHistory} playingSince={playingSince} className={styles.roll} />
        <div className={styles.controls}>
          <Time events={eventHistory} isRecording={shouldRecord}
            playingSince={playingSince} />
          <div className={styles.buttons}>
            <ButtonBase
              className={clsx(styles.record, shouldRecord && styles.recording)}
              aria-label={shouldRecord ? 'Pause' : 'Record'}
              onClick={() => {
                setPlayingSince(null)
                setShouldRecord(x => !x)
              }}
            />
            <ButtonBase
              className={styles.play}
              aria-label={isPlaying ? 'Stop' : 'Replay'}
              disabled={shouldRecord || !noteCount}
              onClick={() => setPlayingSince(isPlaying ? null : performance.now())}
            >
              {isPlaying ? <StopIcon /> : <PlayIcon />}
            </ButtonBase>
          </div>
        </div>
      </div>
    </Page>
  )
}

// time since the first recorded note. it's also the length of the file
function Time({ events, isRecording, playingSince }) {
  const [startTime] = useStartTime()
  const isPlaying = playingSince !== null
  // refresh while it's running
  const [,setTick] = useState({})
  useEffect(() => {
    if (!isRecording && !isPlaying)
      return
    const interval = setInterval(() => setTick({}), 200)
    return () => clearInterval(interval)
  }, [isRecording, isPlaying])

  let seconds = 0
  if (events.length) {
    const time = isPlaying ? performance.now() - playingSince
      : isRecording ? getTime(events, startTime, Date.now())
      : events[events.length - 1].time
    seconds = Math.floor(time / 1000)
  }
  return (
    <div className={styles.time} role="timer">
      {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, '0')}
    </div>
  )
}

/* collect notes even when not on main app view */
export function BackgroundTask() {
  const lastEvent = useLastEvent()
  const toggleStatusBarVisibility = useToggleStatusBarVisibility()
  const [shouldRecord,] = useShouldRecord()
  const [eventHistory, setEventHistory] = useEventHistory()
  const [startTime, setStartTime] = useStartTime()

  // toggle hide/show status bar
  useEffect(() => {
    toggleStatusBarVisibility(shouldRecord || eventHistory.length)
  }, [shouldRecord, eventHistory.length, toggleStatusBarVisibility])

  // set start time 
  useEffect(() => {
    if (!shouldRecord) {
      setStartTime(null) 
      return
    }
    setStartTime(new Date().getTime())
  }, [setStartTime, shouldRecord])

  // add to history whenever a new event is sent 
  const held = useRef(new Map())
  useEffect(() => {
    if (!lastEvent || !shouldRecord || !startTime
      || startTime >= lastEvent.receivedTime)
      return

    const { messageType, key } = lastEvent
    if (messageType === 'noteon')
      held.current.set(key, lastEvent)
    // it was pressed before recording started
    else if (messageType === 'noteoff' && !held.current.delete(key))
      return

    setEventHistory(history => history.concat({
      ...lastEvent,
      time: getTime(history, startTime, lastEvent.receivedTime),
    }))
  }, [lastEvent, setEventHistory, shouldRecord, startTime])

  // release whatever is still held when recording is paused
  useEffect(() => {
    if (shouldRecord || !held.current.size)
      return
    const events = Array.from(held.current.values())
    held.current.clear()
    const receivedTime = Date.now()
    setEventHistory(history => {
      // cleared while recording
      if (!history.length)
        return history
      const time = getTime(history, 0, receivedTime)
      return history.concat(events.map(e => ({
        ...e,
        messageType: 'noteoff',
        velocity: 0,
        _data: new Uint8Array([0x80 | (e._data[0] & 0x0f), e.key, 0]),
        receivedTime,
        time,
      })))
    })
  }, [shouldRecord, setEventHistory])

  usePlayer(eventHistory)

  return null
}

export function StatusBar() {
  const [eventHistory,] = useEventHistory()
  const [shouldRecord,] = useShouldRecord()
  const [playingSince] = usePlayingSince()
  const isPlaying = playingSince !== null
  if (!shouldRecord && !eventHistory.length)
    return null

  return (
    <span className={clsx(styles.status, (shouldRecord || isPlaying) && styles.recording)}>
      {isPlaying ? <PlayIcon /> : <RecordIcon />}
    </span>
  )
}

export const config = {
  id: "RECORDER",
  name: "Recorder",
  description: "Replay what you play, or save it as MIDI",
  icon: RecordIcon,
}
