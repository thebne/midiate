import React, { useLayoutEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import clsx from 'clsx'
import { isTouch, isPhone } from '../utils/device'
import TouchKeyboard from '../gadgets/piano/touchKeyboard'
import styles from './page.module.css'

// The layout of every app: one quiet line that says what's going on, with actions at
// its end, and the rest of the screen for the content.
// Apps that need notes and don't show a playable piano should set `keyboard`: 'open' or
// 'closed' is how it starts. It's only for touch screens
export default function Page({ caption, actions, keyboard, className, children }) {
  const header = (
    <header className={styles.header}>
      <div className={styles.caption}>{caption}</div>
      {actions && <div className={styles.actions}>{actions}</div>}
    </header>
  )
  return (
    <div className={clsx(styles.page, className)}>
      {isPhone ? <InStatusBar>{header}</InStatusBar> : header}
      <div className={styles.content}>
        {children}
      </div>
      {isTouch && keyboard && <TouchKeyboard initiallyOpen={keyboard === 'open'} />}
    </div>
  )
}

// phones are too short for two bars
function InStatusBar({ children }) {
  const [element, setElement] = useState(null)
  useLayoutEffect(() => setElement(document.getElementById('page-header')), [])
  return element && createPortal(children, element)
}
