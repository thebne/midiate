import { createStore } from "redux";
import rootReducer from "./reducers";
import { saveState, loadState } from "./localStorage";

const store = createStore(rootReducer,
  loadState(),
  // the extension records every MIDI event, so use it only for development
  import.meta.env.DEV && window.__REDUX_DEVTOOLS_EXTENSION__
    ? window.__REDUX_DEVTOOLS_EXTENSION__() : undefined
)

// Debounce localStorage writes to prevent UI jank during rapid MIDI input
let saveTimeout = null
let savedSettings = store.getState().settings
store.subscribe(() => {
  // most events don't change any setting
  if (store.getState().settings === savedSettings) {
    return
  }
  if (saveTimeout) {
    clearTimeout(saveTimeout)
  }
  saveTimeout = setTimeout(() => {
    savedSettings = store.getState().settings
    saveState({
      settings: savedSettings
    })
    saveTimeout = null
  }, 1000)
})

export default store
