import { useCallback } from 'react'
import { useSelector, useDispatch } from 'react-redux'
import { IO_APP_ID } from '../constants'
import { setAppSpecificPersistentValue } from '../redux/actions'

const NO_VALUES = {}

// from 0 to 1
export const DEFAULT_MIC_SENSITIVITY = .4

export const getIsMicActive = store =>
  !!((store.settings.appSpecific || NO_VALUES)[IO_APP_ID] || NO_VALUES).micActive
// 'off', 'starting', 'on', 'denied', 'missing' or 'unsupported'
export const getMicStatus = store =>
  (store.ui.appSpecific[IO_APP_ID] || NO_VALUES).micStatus || 'off'

// the microphone as an input: whatever it hears is sent as MIDI events
export function useMic() {
  const active = useSelector(getIsMicActive)
  const status = useSelector(getMicStatus)
  const dispatch = useDispatch()
  const setActive = useCallback(active =>
    dispatch(setAppSpecificPersistentValue(IO_APP_ID, 'micActive', active))
  , [dispatch])
  return { active, status, setActive }
}
