import { useSelector } from 'react-redux'
import { createSelector } from 'reselect'

const getUiState = store => store.ui

const getMidiOutputs = createSelector(
  [getUiState],
  (ui) => ui.midiOutputs || []
)
export const useMidiOutputs = () => useSelector(getMidiOutputs)

const getMidiInputs = createSelector(
  // not the whole UI state, because it changes on every note
  [store => store.ui.midiInputs, store => store.settings.midiInputsActive],
  (midiInputs, midiInputsActive) => (midiInputs || []).map(i => {
    i.active = midiInputsActive[i.id] !== undefined 
      ? midiInputsActive[i.id] : true
    return i
  })
)

export const useMidiInputs = () => useSelector(getMidiInputs)
export const useMidiInput = (name) => useSelector(createSelector(
  [getMidiInputs],
  (inputs) => inputs.filter(i => i.name === name)[0]
))
