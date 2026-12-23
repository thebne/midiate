import React from 'react'
import { connect } from 'react-redux'
import clsx from 'clsx'
import Button from '@material-ui/core/Button'
import AppDefaultIcon from '@material-ui/icons/MusicVideo'
import GitHubIcon from '@material-ui/icons/GitHub'

import { DEFAULT_APP_ID, IO_APP_ID } from '../../constants'
import { 
  switchForegroundApp,
  switchDrawerApp,
} from '../../redux/actions'
import { 
  getApps,
} from '../../redux/selectors'
import { useMidiInputs } from '../../api/midi'
import { useMic } from '../../api/mic'
import { isTouch, hasWebMidi } from '../../utils/device'
import Page from '../../ui/page'
import styles from './style.module.css'

const KEYS_IN_OCTAVE = 7
// there's no black key after E and B
const NO_BLACK_KEY = [2, 6]

// The menu is a piano: every app is a white key
function DefaultApp({apps, switchForegroundApp, switchDrawerApp}) {
  const items = Object.values(apps)
    .filter(app => app.showInMenu !== false && app.openInDrawer !== true)
    .map(app => ({...app, onClick: () => switchForegroundApp(app.id)}))
    .concat({
      id: 'GITHUB',
      name: 'Source code',
      description: 'Build your own app',
      icon: GitHubIcon,
      href: 'https://github.com/thebne/midiate',
    })

  return (
    <Page
      caption={<DeviceStatus />}
      actions={<Button onClick={() => switchDrawerApp(IO_APP_ID)}>Devices</Button>}
    >
      <nav className={styles.piano}>
        {items.map((item, i) =>
          <React.Fragment key={item.id}>
            <Key {...item} />
            {i < items.length - 1 && !NO_BLACK_KEY.includes(i % KEYS_IN_OCTAVE) &&
              <div className={styles.seam}><div className={styles.black} /></div>}
          </React.Fragment>
        )}
      </nav>
    </Page>
  )
}

function Key({name, description, icon: Icon = AppDefaultIcon, href, onClick}) {
  const Component = href ? 'a' : 'button'
  return (
    <Component className={clsx(styles.white)} href={href} onClick={onClick}>
      <Icon />
      <span className={styles.name}>{name}</span>
      {description && <span className={styles.description}>{description}</span>}
    </Component>
  )
}

function DeviceStatus() {
  const names = useMidiInputs().filter(i => i.active).map(i => i.name)
  if (useMic().status === 'on')
    names.unshift('your microphone')
  return names.length
    ? `Listening to ${names.join(', ')}`
    : isTouch ? 'Turn on the microphone, or play on the screen'
    : `${hasWebMidi ? 'Connect a MIDI keyboard, turn' : 'Turn'} on the microphone, or play with your letter keys`
}

export const config = {
  id: DEFAULT_APP_ID,
  showInMenu: false,
}

export default connect(
  state => ({
    apps: getApps(state),
  }),
  { switchForegroundApp, switchDrawerApp }
)(DefaultApp)
