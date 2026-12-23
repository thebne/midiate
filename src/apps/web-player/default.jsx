import React from 'react'
import clsx from 'clsx'
import Button from '@material-ui/core/Button'
import Page from '../../ui/page'
import Range from '../../ui/range'
import { isPhone } from '../../utils/device'
import { useInstrumentType, useLoading, useTranspose } from './settings'
import { getInstrumentName, formatTranspose } from './utils'
import styles from './style.module.css'

import allInstrumentTypes from './instruments'

const instruments = allInstrumentTypes
  .map(type => ({ type, name: getInstrumentName(type) }))
  .sort((a, b) => a.name.localeCompare(b.name, 'en', {numeric: true}))

export default function WebPlayer() {
  const [current, setInstrumentType] = useInstrumentType()
  const [loading] = useLoading()

  return (
    <Page
      keyboard="open"
      caption={!current ? 'Sound is off, choose an instrument'
        : isPhone && !loading ? getInstrumentName(current)
        : `${loading ? 'Loading' : 'Playing'} ${getInstrumentName(current).toLowerCase()}`}
      actions={<>
        <TransposeControl />
        <Button onClick={() => setInstrumentType(null)} disabled={!current}>
          Turn off
        </Button>
      </>}
    >
      <div className={styles.scroller}>
        <div className={styles.instruments}>
          {instruments.map(({ type, name }) =>
            <button key={type}
              className={clsx(styles.instrument, type === current && styles.current)}
              aria-pressed={type === current}
              onClick={() => setInstrumentType(type)}
            >
              {name}
            </button>
          )}
        </div>
      </div>
    </Page>
  )
}

const TransposeControl = React.memo(function () {
  const [transpose, setTranspose] = useTranspose()

  return (
    <div className={styles.transpose}>
      <span id="transpose">Transpose</span>
      <Range aria-labelledby="transpose" width={isPhone ? 90 : 140}
        min={-4} max={4} step={.5} value={transpose} onChange={setTranspose} />
      <span className={styles.value}>{formatTranspose(transpose)}</span>
    </div>
  )
})
