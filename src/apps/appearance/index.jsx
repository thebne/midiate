import React from 'react'
import { connect } from 'react-redux'
import Switch from '@material-ui/core/Switch'
import BrushIcon from '@material-ui/icons/Brush'
import { useTheme } from '@material-ui/core/styles'
import { SettingGroup, SettingRow } from '../../ui/settingRow'
import { getThemeId } from '../../ui/themes'
import { 
  setThemeId, 
} from '../../redux/actions'

export default connect(
  null,
  { setThemeId }
)(({setThemeId}) => {
  const { palette, easyMode } = useTheme()
  const isDark = palette.type === 'dark'

  return (
    <SettingGroup title="Appearance">
      <SettingRow name="Dark theme">
        <Switch edge="end" checked={isDark}
          onChange={e => setThemeId(getThemeId(e.target.checked, easyMode))} />
      </SettingRow>
      <SettingRow name="Reduce animations" description="For slower computers">
        <Switch edge="end" checked={easyMode}
          onChange={e => setThemeId(getThemeId(isDark, e.target.checked))} />
      </SettingRow>
    </SettingGroup>
  )
})

export const config = {
  id: 'APPEARANCE',
  name: 'Appearance',
  description: "Color themes and animations",
  icon: BrushIcon,
  openInDrawer: true,
}
