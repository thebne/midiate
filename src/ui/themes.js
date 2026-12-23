import { createMuiTheme } from '@material-ui/core/styles'
import { isPhone } from '../utils/device'

// The design language: everything is made of what a piano is made of.
// Ivory, ebony, and a single red for whatever is played, active or recorded.
// One typeface. No decoration that doesn't carry information.
//
// Components should use these as CSS variables, e.g. `color: var(--ink-soft)`
const palettes = {
  light: {
    '--page': '#f3f3f1',
    '--surface': '#ffffff',
    '--ink': '#1d1a1b',
    '--ink-soft': 'rgba(29, 26, 27, .62)',
    '--rule': 'rgba(29, 26, 27, .12)',
    '--hover': 'rgba(29, 26, 27, .06)',
    '--red': '#c4262e',
    // notes that aren't in the scale, and what all notes cool down to
    '--off': '#8f8a86',
    '--cooled': '#d0cbc6',
  },
  dark: {
    '--page': '#262324',
    '--surface': '#322e2f',
    '--ink': '#f6f2ea',
    '--ink-soft': 'rgba(246, 242, 234, .62)',
    '--rule': 'rgba(246, 242, 234, .14)',
    '--hover': 'rgba(246, 242, 234, .08)',
    '--red': '#e0434a',
    '--off': '#8b8683',
    '--cooled': '#4b4546',
  },
}

const FONT = "'Jost', 'Futura', 'Century Gothic', sans-serif"

const createTheme = (type, easyMode) => {
  const colors = palettes[type]
  const globals = {
    ':root': {
      ...colors,
      '--ivory': '#fdfaf2',
      '--ebony': '#1d1a1b',
      '--font': FONT,
      colorScheme: type,
    },
    ':focus-visible': {
      outline: `2px solid ${colors['--red']}`,
      outlineOffset: 2,
    },
  }
  if (easyMode) {
    globals['*, *::before, *::after'] = {
      transition: 'none !important',
      animation: 'none !important',
    }
  }

  return createMuiTheme({
    easyMode,
    mixins: { toolbar: { minHeight: isPhone ? 48 : 64 } },
    palette: {
      type,
      primary: { main: colors['--ink'] },
      secondary: { main: colors['--red'] },
      background: { default: colors['--page'], paper: colors['--surface'] },
      text: { primary: colors['--ink'], secondary: colors['--ink-soft'] },
      divider: colors['--rule'],
    },
    shape: { borderRadius: 6 },
    typography: {
      fontFamily: FONT,
      fontSize: 15,
      fontWeightMedium: 500,
      button: { textTransform: 'none', letterSpacing: 0 },
    },
    ...(easyMode ? { transitions: { create: () => 'none' } } : {}),
    props: {
      MuiButtonBase: { disableRipple: true },
      MuiButton: { disableElevation: true },
      MuiAppBar: { elevation: 0 },
      // slides by coordinates of the screen, see isPhone
      MuiDrawer: isPhone ? { transitionDuration: 0 } : {},
      MuiTextField: { InputLabelProps: { shrink: true } },
    },
    overrides: {
      MuiCssBaseline: { '@global': globals },
      MuiAppBar: {
        colorPrimary: { backgroundColor: 'var(--page)', color: 'var(--ink)' },
      },
      MuiButton: {
        root: { padding: '6px 12px', fontSize: '1rem', lineHeight: 1.5 },
        contained: { padding: '8px 20px' },
      },
      MuiToggleButtonGroup: {
        root: { backgroundColor: 'transparent' },
      },
      MuiToggleButton: {
        root: {
          height: 'auto',
          padding: '6px 12px',
          border: 0,
          borderRadius: 6,
          color: 'var(--ink-soft)',
          fontSize: '1rem',
          lineHeight: 1.5,
          textTransform: 'none',
          '&:hover': { backgroundColor: 'var(--hover)' },
          '&$selected, &$selected:hover': {
            backgroundColor: 'var(--hover)',
            color: 'var(--ink)',
          },
        },
        sizeSmall: { height: 'auto', padding: '6px 12px', fontSize: '1rem' },
      },
      MuiInput: {
        underline: {
          '&::before': { borderColor: 'transparent' },
          '&::after': { borderColor: 'var(--red)' },
        },
      },
      MuiSelect: {
        select: { '&:focus': { backgroundColor: 'transparent' } },
      },
      MuiSwitch: {
        colorSecondary: {
          '&$checked': { color: 'var(--red)' },
          '&$checked + $track': { backgroundColor: 'var(--red)' },
        },
      },
      MuiDrawer: {
        paper: { backgroundColor: 'var(--page)' },
        paperAnchorRight: { borderLeft: 0 },
      },
    },
  })
}

// keep the order, because the index is saved in the user's settings.
// see getThemeId
export default [
  { theme: createTheme('light', false) },
  { theme: createTheme('dark', false) },
  { theme: createTheme('light', true) },
  { theme: createTheme('dark', true) },
]

export const getThemeId = (isDark, isEasy) =>
  (isDark ? 1 : 0) + (isEasy ? 2 : 0)
