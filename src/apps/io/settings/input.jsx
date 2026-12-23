import React from 'react'
import { connect } from 'react-redux'
import MenuItem from '@material-ui/core/MenuItem'
import Select from '@material-ui/core/Select'
import Switch from '@material-ui/core/Switch'
import { 
  toggleMidiInput, 
} from '../../../redux/actions'
import { useMidiInputs } from '../../../api/midi'
import { useMic, DEFAULT_MIC_SENSITIVITY } from '../../../api/mic'
import { useSetting, useSessionValue } from '../../../api/settings'
import Range from '../../../ui/range'
import Choice from '../../../ui/choice'
import { hasWebMidi, isPhone } from '../../../utils/device'
import { SettingGroup, SettingRow, SettingHint } from '../../../ui/settingRow'

const MIC_DESCRIPTIONS = {
  starting: 'Starting. Allow it if your browser asks',
  on: 'Listening. Works best close to the piano',
  off: 'Hears any piano around you',
  denied: 'Blocked. Allow the microphone for this site in your browser, then try again',
  missing: 'No microphone found. Connect one and try again',
  unsupported: 'It couldn’t be started in this browser',
}

function MicInput() {
  const { active, status, setActive } = useMic()
  const [devices] = useSessionValue('micDevices', [])
  const [deviceId, setDeviceId] = useSetting('micDeviceId', '')
  const [sensitivity, setSensitivity] = useSetting('micSensitivity', DEFAULT_MIC_SENSITIVITY)

  return (
    <>
      <SettingRow name="Microphone" description={MIC_DESCRIPTIONS[status]}>
        <Switch edge="end" checked={active} onChange={e => setActive(e.target.checked)} />
      </SettingRow>
      {active &&
        <SettingRow name="Sensitivity"
          description="Lower it if you see extra notes, raise it if notes are missed">
          <Range aria-label="Sensitivity" min={0} max={1} step={.05}
            value={sensitivity} onChange={setSensitivity} />
        </SettingRow>}
      {active && devices.length > 1 &&
        <SettingRow name="Listen with">
          {isPhone
            ? <Choice label="Microphone" placeholder="Default" value={deviceId}
                options={[{ value: '', label: 'Default' },
                  ...devices.map(d => ({ value: d.deviceId, label: d.label }))]}
                onChange={setDeviceId} />
            : <Select style={{maxWidth: 200}} displayEmpty
                value={devices.some(d => d.deviceId === deviceId) ? deviceId : ''}
                onChange={e => setDeviceId(e.target.value)}>
                <MenuItem value="">Default</MenuItem>
                {devices.map(d =>
                  <MenuItem key={d.deviceId} value={d.deviceId}>{d.label}</MenuItem>)}
              </Select>}
        </SettingRow>}
    </>
  )
}

const MidiInputs = (({toggleMidiInput}) => {
  const midiInputs = useMidiInputs()
  return (
    <SettingGroup title="Listen to">
      <MicInput />
      {midiInputs.length === 0 &&
        <SettingHint>
          {hasWebMidi
            ? 'No MIDI keyboard found. Plug one in and it will show up here.'
            : 'This browser can’t connect to MIDI keyboards. The microphone can listen to one instead.'}
        </SettingHint>}
      {midiInputs.map(input => (
        <SettingRow key={input.id} name={input.name}>
          <Switch
            edge="end"
            onChange={e => toggleMidiInput(input.id, e.target.checked)}
            checked={input.active}
          />
        </SettingRow>
      ))}
    </SettingGroup>
  )
})

export default connect(
  null,
  { toggleMidiInput }
)(MidiInputs)
