import { lazyWithPreload } from '../../utils/react'

export default lazyWithPreload(() => import('./main'))
export { default as config } from './config'
export { default as StatusBar } from './statusBar'
export { default as BackgroundTask } from './backgroundTask'
