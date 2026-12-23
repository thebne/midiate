import React, { useCallback } from 'react'
import clsx from 'clsx'
import Button from '@material-ui/core/Button'
import Slider from '@material-ui/core/Slider'
import Page from '../../ui/page'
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
      caption={!current ? 'Sound is off, choose an instrument'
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
  const onTransposeChange = useCallback(
    (e, v) => setTranspose(v),
    [setTranspose])

  return (
    <div className={styles.transpose}>
      <span id="transpose">Transpose</span>
      <Slider
        aria-labelledby="transpose"
        value={transpose}
        step={0.5}
        marks={[{value: 0}]}
        min={-4}
        max={4}
        track={false}
        onChange={onTransposeChange}
      />
      <span className={styles.value}>{formatTranspose(transpose)}</span>
    </div>
  )
})
