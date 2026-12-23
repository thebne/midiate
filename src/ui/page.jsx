import React from 'react'
import clsx from 'clsx'
import styles from './page.module.css'

// The layout of every app: one quiet line that says what's going on, with actions at
// its end, and the rest of the screen for the content
export default function Page({ caption, actions, className, children }) {
  return (
    <div className={clsx(styles.page, className)}>
      <header className={styles.header}>
        <div className={styles.caption}>{caption}</div>
        {actions && <div className={styles.actions}>{actions}</div>}
      </header>
      <div className={styles.content}>
        {children}
      </div>
    </div>
  )
}
