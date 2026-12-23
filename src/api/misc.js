import { useEffect } from 'react'
import NoSleep from 'nosleep.js'

export function useNoSleep() {
  useEffect(() => {
    const noSleep = new NoSleep()
    noSleep.enable()

    // throws if the lock wasn't given: it's still pending, or the browser refused
    // (for example when the battery is low)
    const disable = () => {
      try {
        noSleep.disable()
        return true
      } catch (e) {
        return false
      }
    }
    return () => {
      if (!disable()) {
        // release it in case it was only pending
        setTimeout(disable, 1000)
      }
    }
  }, [])
}
