import { useCallback } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { setAppSpecificPersistentValue } from '../../redux/actions'
import { useSetting, useSessionValue } from '../../api/settings'

const DEFAULT_INSTRUMENT = 'acoustic_grand_piano'

export const useInstrumentType = () =>
  useSetting('instrumentType', DEFAULT_INSTRUMENT)
export const useLoading = () =>
  useSessionValue('loading', true)
export const useTranspose = () => 
  useSetting('transpose', 0)

// for other apps: nothing can be heard when there's no instrument, and nothing is sent to
// other devices
export function useMutedSound() {
  const dispatch = useDispatch()
  const isMuted = useSelector(({ settings, ui }) => {
    const appSpecific = settings.appSpecific || {}
    const { instrumentType } = appSpecific.WEB_PLAYER || {}
    const { activeOutputs = [] } = appSpecific.IO || {}
    return instrumentType === null
      && !(ui.midiOutputs || []).some(o => activeOutputs.includes(o.id))
  })
  const unmute = useCallback(() => dispatch(
    setAppSpecificPersistentValue('WEB_PLAYER', 'instrumentType', DEFAULT_INSTRUMENT)
  ), [dispatch])
  return { isMuted, unmute }
}
