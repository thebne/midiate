import React, { useCallback } from 'react'
import { useSelector, useDispatch } from 'react-redux'
import Drawer from '@material-ui/core/Drawer'
import ListItem from '@material-ui/core/ListItem'
import TuneIcon from '@material-ui/icons/Tune'
import IconButton from '@material-ui/core/IconButton'
import CloseIcon from '@material-ui/icons/Close'

import { 
  getApps,
  getDrawerOpen,
} from '../redux/selectors'
import { 
  switchForegroundApp,
  toggleDrawer, 
} from '../redux/actions'
import styles from './drawer.module.css'

// all settings in one place: a section for every app that opens in the drawer
function SideDrawer({ apps, items }) {
  const drawerOpen = useSelector(getDrawerOpen)
  const appConfigs = Object.values(useSelector(getApps))
  const dispatch = useDispatch()

  const open = useCallback(() => dispatch(toggleDrawer(true)), [dispatch])
  const close = useCallback(() => dispatch(toggleDrawer(false)), [dispatch])

  return (
    <React.Fragment>
      <IconButton color="inherit" onClick={open} aria-label="Settings">
        <TuneIcon />
      </IconButton> 
      <Drawer anchor='right' open={!!drawerOpen} onClose={close}>
        <div className={styles.drawer} role="dialog" aria-label="Settings">
          <header className={styles.header}>
            <h2>Settings</h2>
            <IconButton color="inherit" onClick={close} aria-label="Close settings">
              <CloseIcon />
            </IconButton>
          </header>
          {items.map(item =>
            <ListItem key={item.props.config.id} button className={styles.item}
              onClick={() => {
                dispatch(switchForegroundApp(item.props.config.id))
                close()
              }}>
              {item}
            </ListItem>
          )}
          {appConfigs.filter(app => app.openInDrawer === true).map(app =>
            <section key={app.id} className={styles.section}>
              {React.createElement(apps[app.id], {config: app})}
            </section>
          )}
        </div>
      </Drawer>
    </React.Fragment>
  )
}

export default SideDrawer
