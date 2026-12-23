import React, { useState } from 'react'
import { TransitionGroup, CSSTransition } from 'react-transition-group'
import Dialog from '@material-ui/core/Dialog'
import DialogTitle from '@material-ui/core/DialogTitle'
import DialogContent from '@material-ui/core/DialogContent'
import DialogActions from '@material-ui/core/DialogActions'
import Select from '@material-ui/core/Select'
import MenuItem from '@material-ui/core/MenuItem'
import TextField from '@material-ui/core/TextField'
import Button from '@material-ui/core/Button'
import { Scale, Midi } from '@tonaljs/tonal'
import { useChords, arePropsEqual } from './utils'
import { useChordHistory } from './settings'
import { useSetting } from '../../api/settings'
import { useNoSleep } from '../../api/misc'
import Page from '../../ui/page'
import Choice from '../../ui/choice'
import { isPhone } from '../../utils/device'
import { SettingRow } from '../../ui/settingRow'
import styles from './style.module.css'

export default function App() {
  const [showOptions, setShowOptions] = useState(false)
  const [chords, id] = useChords()
  const [history, setHistory] = useChordHistory()
  useNoSleep()

  return (
    <Page
      keyboard="open"
      caption={<Caption />}
      actions={<>
        <Button onClick={() => setShowOptions(true)}>Options</Button>
        <Button onClick={() => setHistory([])} disabled={!history.length}>Clear</Button>
      </>}
    >
      <div className={styles.stage}>
        {!history.length && !chords.length &&
          <p className={styles.welcome}>Play a chord</p>}
        <Animations chords={chords} id={id} />
      </div>
      <ol className={styles.history} aria-label="Recent chords">
        {history.map(({chords, id}) => <li key={id}>{chords[0]}</li>)}
      </ol>
      <OptionsDialog open={showOptions} onClose={() => setShowOptions(false)} />
    </Page>
  )
}

function Caption() {
  const [[start, end]] = useDetectionRange()
  const [relativeScale] = useRelativeScale()

  const range = typeof start === 'number' && typeof end === 'number'
    ? `between ${Midi.midiToNoteName(start)} and ${Midi.midiToNoteName(end)}`
    : typeof start === 'number' ? `from ${Midi.midiToNoteName(start)} up`
    : typeof end === 'number' ? `up to ${Midi.midiToNoteName(end)}`
    : 'on all keys'
  return `Listening ${range}${relativeScale ? `, relative to ${relativeScale}` : ''}`
}

// the played chord is in the center, and floats away when it's released
const Animations = React.memo(function({chords, id}) {
  const [main, ...rest] = chords

  return (
    <TransitionGroup enter component={null}>
      {chords.length > 0 &&
        <CSSTransition
          key={id}
          timeout={900}
          classNames={{
            enter: styles.enter,
            enterActive: styles.enterActive,
            exit: styles.exit,
            exitActive: styles.exitActive,
          }}
        >
          <div className={styles.chord}>
            <div className={styles.name} style={{'--length': Math.max(main.length, 3)}}>
              {main}
            </div>
            <div className={styles.others}>
              {rest.length > 0 && `or ${rest.join(', ')}`}
            </div>
          </div>
        </CSSTransition>}
    </TransitionGroup>
  )
}, arePropsEqual)

const useDetectionRange = () =>
  useSetting('chordDetectionRange', [null, null])
const useRelativeScale = () =>
  useSetting('relativeScale', false)

function OptionsDialog({ open, onClose }) {
  const [[start, end], setRange] = useDetectionRange()
  const [relativeScale, setRelativeScale] = useRelativeScale()

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="xs">
      <DialogTitle>Chord options</DialogTitle>
      <DialogContent>
        <SettingRow name="Lowest key" description="Ignore everything below it">
          <NoteField value={start} placeholder="Any"
            onChange={note => setRange(([, end]) => [note, end])} />
        </SettingRow>
        <SettingRow name="Highest key" description="Ignore everything above it">
          <NoteField value={end} placeholder="Any"
            onChange={note => setRange(([start]) => [start, note])} />
        </SettingRow>
        <SettingRow name="Name chords" description="By their notes, or by their role in a key">
          {isPhone
            ? <Choice label="Name chords" value={relativeScale} onChange={setRelativeScale}
                options={[{ value: false, label: 'By notes' },
                  ...Scale.get('a chromatic').notes.map(n => ({ value: n, label: `In ${n}` }))]} />
            : <Select
                value={relativeScale}
                onChange={e => setRelativeScale(e.target.value)}
              >
                <MenuItem value={false}>By notes</MenuItem>
                {Scale.get('a chromatic').notes.map(n => (
                  <MenuItem key={n} value={n}>In {n}</MenuItem>
                ))}
              </Select>}
        </SettingRow>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Done</Button>
      </DialogActions>
    </Dialog>
  )
}

const KEY_OPTIONS = [{ value: null, label: 'Any' }]
for (let midi = 21; midi <= 108; midi++) {
  KEY_OPTIONS.push({ value: midi, label: Midi.midiToNoteName(midi) })
}

// edits a MIDI number by its note name. only valid names are saved
function NoteField({ value, onChange, placeholder }) {
  const [text, setText] = useState(
    typeof value === 'number' ? Midi.midiToNoteName(value) : '')
  const isValid = !text || Midi.toMidi(text) !== null

  if (isPhone)
    return <Choice label="Key" placeholder={placeholder} value={value} options={KEY_OPTIONS}
      onChange={onChange} />

  return (
    <TextField
      className={styles.noteField}
      value={text}
      placeholder={placeholder}
      error={!isValid}
      helperText={isValid ? '' : 'Try A1 or C4'}
      // letters also play notes
      onKeyDown={e => e.stopPropagation()}
      onChange={e => {
        const text = e.target.value
        setText(text)
        const midi = text ? Midi.toMidi(text) : null
        if (!text || midi !== null)
          onChange(midi)
      }}
    />
  )
}
