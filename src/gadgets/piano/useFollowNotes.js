import { useCallback, useEffect, useLayoutEffect } from 'react'
import { useLastEvent } from '../../api/events'

// For pianos that are wider than the screen. Starts from the middle of the piano, and
// moves when another instrument plays something that isn't visible. Pass a different
// `zoom` whenever the size of keys changes
export default function useFollowNotes(scroller, zoom) {
  const lastEvent = useLastEvent()

  const scrollTo = useCallback((note, isStart) => {
    const element = scroller.current
    const key = element && element.querySelector(`[data-note="${note}"]`)
    if (!key || element.scrollWidth <= element.clientWidth)
      return
    const left = key.offsetLeft + key.firstChild.offsetLeft
    const right = left + key.firstChild.offsetWidth
    const { scrollLeft, clientWidth } = element
    if (isStart)
      element.scrollLeft = left
    else if (left < scrollLeft || right > scrollLeft + clientWidth)
      element.scrollTo({ left: left - clientWidth / 3, behavior: 'smooth' })
  }, [scroller])

  useLayoutEffect(() => scrollTo('C4', true), [scrollTo, zoom])

  useEffect(() => {
    // keys shouldn't move under the fingers that play them
    if (lastEvent && lastEvent.messageType === 'noteon' && lastEvent.source.type !== 'app')
      scrollTo(lastEvent.note)
  }, [scrollTo, lastEvent])
}
