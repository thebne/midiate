import { lazyWithPreload } from '../../utils/react'
import PlayCircleFilledIcon from '@material-ui/icons/PlayCircleFilled'

export const config = {
  id: "WEB_PLAYER",
  name: "Web Player",
  icon: PlayCircleFilledIcon,
}

export default lazyWithPreload(() => import('./default'))
export { default as Drawer } from './drawer'
export { default as BackgroundTask } from './backgroundTask'
