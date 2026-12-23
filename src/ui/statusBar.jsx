import React, { useCallback } from 'react'
import { connect } from 'react-redux'
import AppBar from '@material-ui/core/AppBar'
import ButtonBase from '@material-ui/core/ButtonBase'
import Toolbar from '@material-ui/core/Toolbar'
import ArrowBackIcon from '@material-ui/icons/ArrowBack'

import { PROGRAM_NAME, DEFAULT_APP_ID } from '../constants'
import Logo from '../logo.svg?react'
import { 
  getForegroundAppId,
  getApp,
  makeGetStatusBarVisiblity
} from '../redux/selectors'
import { 
  switchForegroundApp, 
} from '../redux/actions'
import { isPhone } from '../utils/device'
import Drawer from './drawer'
import MicButton from './micButton'
import styles from './statusBar.module.css'

function StatusBar({foregroundAppConfig, foregroundAppId, 
  statusBarItems, drawerItems, apps, switchForegroundApp}) {
  return (
    <AppBar position="absolute" className="app-bar">
      <Toolbar className={styles.toolbar} disableGutters>
        <AppTitle
          foregroundAppId={foregroundAppId}
          foregroundAppConfig={foregroundAppConfig}
          switchForegroundApp={switchForegroundApp}
        />
        {/* on phones, the header of the page is here. see page.jsx */}
        {isPhone && <div id="page-header" className={styles.pageHeader} />}
        <div className={styles.items}>
          {statusBarItems.map(item =>
            <StatusBarItem key={item.props.config.id}>
              {item}
            </StatusBarItem>
          )}
        </div>
        <MicButton />
        <Drawer apps={apps} items={drawerItems} />
      </Toolbar>
    </AppBar>
  )
}

const StatusBarItem = connect((state, props) => ({
    visibility: makeGetStatusBarVisiblity(props.children.props.config.id)(state),
}), {
  switchForegroundApp
})(function ({visibility, children, switchForegroundApp}) {
  const { config } = children.props
  const onClick = useCallback(() =>
    switchForegroundApp(config.statusBarAction || config.id)
  , [switchForegroundApp, config.statusBarAction, config.id])

  if (!visibility)
    return null

  return (
    <ButtonBase onClick={onClick} className={styles.item} title={config.name}
      data-app={config.id}>
      {children}
    </ButtonBase>
  )
})

const AppTitle = React.memo(
  function AppTitle({foregroundAppId, foregroundAppConfig, switchForegroundApp}) {
  const switchToDefaultApp = useCallback(() => 
    switchForegroundApp(DEFAULT_APP_ID)
  , [switchForegroundApp])

  if (foregroundAppId === DEFAULT_APP_ID) {
    return (
      <h1 className={styles.title}>
        <Logo className={styles.logo} />
        {PROGRAM_NAME}
      </h1>
    )
  }

  return (
    <h1 className={styles.title}>
      <ButtonBase onClick={switchToDefaultApp} className={styles.back}
        aria-label={`Back from ${foregroundAppConfig.name}`}>
        <ArrowBackIcon />
        {!isPhone && foregroundAppConfig.name}
      </ButtonBase>
    </h1>
  )
})

export default connect((state) => ({
    foregroundAppId: getForegroundAppId(state),
    foregroundAppConfig: getApp(state, getForegroundAppId(state)),
}), {
  switchForegroundApp
})(StatusBar)
