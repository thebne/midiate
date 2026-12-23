import React, { useCallback } from 'react'
import { connect } from 'react-redux'
import Button from '@material-ui/core/Button'
import Modal from '@material-ui/core/Modal'
import Fade from '@material-ui/core/Fade'
import { 
  getIsAnyMidiInputActive,
} from '../redux/selectors'
import { switchForegroundApp } from '../redux/actions'
import { useMic } from '../api/mic'
import Logo from '../logo.svg?react'
import { useSessionStorage } from '../utils/react'
import { isTouch, hasWebMidi } from '../utils/device'
import { DEFAULT_APP_ID } from '../constants'
import styles from './loadingScreen.module.css'

// welcomes whoever has no MIDI device connected
function LoadingScreen({isAnyMidiInputActive, switchForegroundApp}) {
  const [skip, setSkip] = useSessionStorage('skipScreen', false)
  const skipScreen = () => setSkip(true)
  const { active: isMicActive, setActive: setMicActive } = useMic()
  const skipToDefault = useCallback(() => {
    switchForegroundApp(DEFAULT_APP_ID)
    setSkip(true)
  }, [switchForegroundApp, setSkip])

  const showScreen = !isAnyMidiInputActive && !isMicActive && !skip
  return (
    <Modal open={showScreen} onClose={skipScreen} closeAfterTransition hideBackdrop>
      <Fade in={showScreen}>
        <div className={styles.screen}>
          <Logo className={styles.logo} />
          <h1>Bring any piano</h1>
          <p>
            Let the microphone listen to a real one
            {hasWebMidi && ', or plug in a MIDI keyboard and it will be recognized right away'}.
            {' '}
            {isTouch ? 'You can also play on the screen.'
              : 'The letters on your computer’s keyboard play notes too.'}
          </p>
          <div className={styles.actions}>
            <Button variant="contained" color="primary" onClick={() => {
              setMicActive(true)
              skipToDefault()
            }}>
              Use the microphone
            </Button>
            <Button onClick={skipToDefault}>
              Start without it
            </Button>
          </div>
        </div>
      </Fade>
    </Modal>
  )
}

export default connect(
  (state, ownProps) => ({
    isAnyMidiInputActive: getIsAnyMidiInputActive(state),
  }),
  {switchForegroundApp},
)(LoadingScreen)
