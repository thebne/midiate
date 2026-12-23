import React, { useCallback } from 'react'
import Switch from '@material-ui/core/Switch'
import { useSetting } from '../../../api/settings'
import { useMidiOutputs } from '../../../api/midi'
import { SettingGroup, SettingRow, SettingHint } from '../../../ui/settingRow'

export default React.memo(function MidiOutput() {
  const midiOutputs = useMidiOutputs()
  const [activeOutputs, setActiveOutputs] = useActiveOutputs()

  const toggleMidiOutput = useCallback(output => {
    setActiveOutputs(activeOutputs => activeOutputs.includes(output.id)
      ? activeOutputs.filter(id => id !== output.id)
      : [...activeOutputs, output.id])
  }, [setActiveOutputs])

  return (
    <SettingGroup title="Send notes to">
      {midiOutputs.length === 0 &&
        <SettingHint>
          No MIDI output found. Connect a synthesizer or another instrument to play through it.
        </SettingHint>}
      {midiOutputs.map(output => (
        <SettingRow key={output.id} name={output.name}>
          <Switch
            edge="end"
            onChange={() => toggleMidiOutput(output)}
            checked={activeOutputs.includes(output.id)}
          />
        </SettingRow>
      ))}
    </SettingGroup>
  )
})

export const useActiveOutputs = () => 
  useSetting('activeOutputs', [])
