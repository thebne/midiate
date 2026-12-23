import React, { useState } from 'react'
import clsx from 'clsx'
import Button from '@material-ui/core/Button'
import Dialog from '@material-ui/core/Dialog'
import ArrowIcon from '@material-ui/icons/ArrowDropDown'
import styles from './choice.module.css'

// Choose one of many on a phone: all options at once, instead of a small menu or typing.
// options are [{value, label}]
export default function Choice({ label, placeholder, value, options, onChange }) {
  const [isOpen, setIsOpen] = useState(false)
  const current = options.find(o => o.value === value)

  return (
    <>
      <Button className={clsx(styles.button, !current && styles.empty)}
        aria-label={label} onClick={() => setIsOpen(true)}>
        <span>{current ? current.label : placeholder}</span>
        <ArrowIcon />
      </Button>
      <Dialog open={isOpen} onClose={() => setIsOpen(false)} fullWidth maxWidth="md"
        aria-label={label}>
        <div className={styles.options}>
          {options.map(o =>
            <button key={String(o.value)}
              className={clsx(styles.option, o === current && styles.current)}
              onClick={() => {
                onChange(o.value)
                setIsOpen(false)
              }}>
              {o.label}
            </button>)}
        </div>
      </Dialog>
    </>
  )
}
