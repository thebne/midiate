import React from 'react'
import { connect } from 'react-redux'
import Switch from '@material-ui/core/Switch'
import { 
  toggleMidiInput, 
} from '../../../redux/actions'
import { useMidiInputs } from '../../../api/midi'
import { SettingGroup, SettingRow, SettingHint } from '../../../ui/settingRow'

const MidiInputs = (({toggleMidiInput}) => {
  const midiInputs = useMidiInputs()
  return (
    <SettingGroup title="Listen to">
      {midiInputs.length === 0 &&
        <SettingHint>
          No MIDI keyboard found. Plug one in and it will show up here.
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
