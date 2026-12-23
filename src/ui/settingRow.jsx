import React from 'react'
import styles from './settingRow.module.css'

// a titled group of settings
export function SettingGroup({ title, children }) {
  return (
    <div className={styles.group}>
      <h3>{title}</h3>
      {children}
    </div>
  )
}

// a single setting: its name (and an optional explanation), and a control at the end
export function SettingRow({ name, description, children }) {
  return (
    <label className={styles.row}>
      <span className={styles.text}>
        {name}
        {description && <small>{description}</small>}
      </span>
      {children}
    </label>
  )
}

export function SettingHint({ children }) {
  return <p className={styles.hint}>{children}</p>
}
