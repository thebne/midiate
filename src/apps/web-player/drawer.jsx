import React from 'react'
import ListItemIcon from '@material-ui/core/ListItemIcon'
import ListItemText from '@material-ui/core/ListItemText'
import PlayCircleFilledIcon from '@material-ui/icons/PlayCircleFilled'
import { useInstrumentType, useLoading, useTranspose } from './settings'
import { getInstrumentName, formatTranspose } from './utils'
import styles from './style.module.css'

export default function DrawerItem() {
  const [loading] = useLoading()
  const [type] = useInstrumentType()
  const [transpose] = useTranspose()
  
  if (!type)
    return null

  return (
    <React.Fragment>
      <ListItemIcon>
        <PlayCircleFilledIcon className={loading ? undefined : styles.playing} />
      </ListItemIcon>
      <ListItemText primary={getInstrumentName(type)}
        secondary={(loading ? 'Loading sound' : 'Playing')
          + (transpose ? `, transposed ${formatTranspose(transpose)}` : '')} />
    </React.Fragment>
  )
}
