import React, { useCallback, useState, useEffect } from 'react'
import clsx from 'clsx'
import Button from '@material-ui/core/Button'
import ButtonBase from '@material-ui/core/ButtonBase'
import RecordIcon from '@material-ui/icons/FiberManualRecord'
import { useLastEvent } from '../../api/events'
import { useToggleStatusBarVisibility,
  useSessionValue } from '../../api/settings'
import Page from '../../ui/page'
import Roll from './roll'
import styles from './style.module.css'

const useEventHistory = () => 
  useSessionValue('eventHistory', [])
const useStartTime = () => 
  useSessionValue('startTime', null)
const useShouldRecord = () => 
  useSessionValue('shouldRecord', false)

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
  const downloadFile = useCallback(async () => {
    const { writeMidi } = await import('midi-file')
    const output = writeMidi({
      header: {
        // 1 tick = 1ms = 1000 microseconds = 500,000 / 500
        //. (default tempo, with no SetTempo message, is 500,000)
        ticksPerBeat: 500,
      },
      tracks: [
        eventHistory.map(e => {
          switch (e.messageType) {
            case 'noteon':
              return {
                type: 'noteOn',
                noteNumber: e.key,
                velocity: e.velocity,
                deltaTime: e.deltaTime,
              }
            case 'noteoff':
              return {
                type: 'noteOff',
                noteNumber: e.key,
                velocity: e.velocity,
                deltaTime: e.deltaTime,
              }
            default:
              console.warn('currently support only note-on and note-off')
              return null
          }
        }).filter(x => x !== null).concat({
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
      caption={shouldRecord
        ? (noteCount ? `Recording, ${notes} so far` : 'Recording, play something')
        : (noteCount ? `${notes} recorded` : 'Press record, then play')}
      actions={<>
        <Button onClick={downloadFile} disabled={!eventHistory.length}>
          Download MIDI
        </Button>
        <Button onClick={() => setEventHistory([])} disabled={!eventHistory.length}>
          Clear
        </Button>
      </>}
    >
      <div className={styles.layout}>
        <Roll events={eventHistory} className={styles.roll} />
        <div className={styles.controls}>
          <Time events={eventHistory} isRecording={shouldRecord} />
          <ButtonBase
            className={clsx(styles.record, shouldRecord && styles.recording)}
            aria-label={shouldRecord ? 'Pause' : 'Record'}
            onClick={() => setShouldRecord(x => !x)}
          />
        </div>
      </div>
    </Page>
  )
}

// time since the first recorded note. it's also the length of the file
function Time({ events, isRecording }) {
  // refresh every second
  const [,setTick] = useState({})
  useEffect(() => {
    if (!isRecording)
      return
    const interval = setInterval(() => setTick({}), 1000)
    return () => clearInterval(interval)
  }, [isRecording])

  let seconds = 0
  if (events.length) {
    const end = isRecording ? Date.now() : events[events.length - 1].receivedTime
    seconds = Math.floor((end - events[0].receivedTime) / 1000)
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
  useEffect(() => {
    if (!lastEvent || !shouldRecord || !startTime
      || startTime >= lastEvent.receivedTime)
      return

    setEventHistory(eventHistory => eventHistory.concat(lastEvent))
  }, [lastEvent, setEventHistory, shouldRecord, startTime])

  return null
}

export function StatusBar() {
  const [eventHistory,] = useEventHistory()
  const [shouldRecord,] = useShouldRecord()
  if (!shouldRecord && !eventHistory.length)
    return null

  return (
    <span className={clsx(styles.status, shouldRecord && styles.recording)}>
      <RecordIcon />
    </span>
  )
}

export const config = {
  id: "RECORDER",
  name: "Recorder",
  description: "Save what you play as MIDI",
  icon: RecordIcon,
}
