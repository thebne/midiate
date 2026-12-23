import React, { useCallback } from 'react'
import { connect } from 'react-redux'
import Button from '@material-ui/core/Button'
import Modal from '@material-ui/core/Modal'
import Fade from '@material-ui/core/Fade'
import { 
  getIsAnyMidiInputActive,
} from '../redux/selectors'
import { switchForegroundApp, switchDrawerApp } from '../redux/actions'
import Logo from '../logo.svg?react'
import { useSessionStorage } from '../utils/react'
import { IO_APP_ID, DEFAULT_APP_ID } from '../constants'
import styles from './loadingScreen.module.css'

// welcomes whoever has no MIDI device connected
function LoadingScreen({isAnyMidiInputActive, switchForegroundApp, switchDrawerApp}) {
  const [skip, setSkip] = useSessionStorage('skipScreen', false)
  const skipScreen = () => setSkip(true)
  const skipToSettings = useCallback(() => {
    switchDrawerApp(IO_APP_ID)
    setSkip(true)
  }, [switchDrawerApp, setSkip])
  const skipToDefault = useCallback(() => {
    switchForegroundApp(DEFAULT_APP_ID)
    setSkip(true)
  }, [switchForegroundApp, setSkip])

  const showScreen = !isAnyMidiInputActive && !skip
  return (
    <Modal open={showScreen} onClose={skipScreen} closeAfterTransition hideBackdrop>
      <Fade in={showScreen}>
        <div className={styles.screen}>
          <Logo className={styles.logo} />
          <h1>Connect a MIDI keyboard</h1>
          <p>
            It’s recognized as soon as you plug it in.
            No keyboard around? The letters on your computer’s keyboard play notes too.
          </p>
          <div className={styles.actions}>
            <Button variant="contained" color="primary" onClick={skipToDefault}>
              Start without one
            </Button>
            <Button onClick={skipToSettings}>
              Choose a device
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
  {switchForegroundApp, switchDrawerApp},
)(LoadingScreen)
