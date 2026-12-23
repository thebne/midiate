import { useSetting } from '../../api/settings'

export const useScale = () =>
  useSetting('scale', {})

// on touch screens, keys are big enough for fingers unless this is on
export const useShowAllKeys = () =>
  useSetting('showAllKeys', false)
