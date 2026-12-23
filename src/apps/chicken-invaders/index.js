import { lazyWithPreload } from '../../utils/react'

export default lazyWithPreload(() => import('./main'))

export const config = {
  id: 'chicken-invaders',
  name: 'C-hicken Invaders',
  description: 'Shoot chickens with the right notes',
  showInMenu: true,
}
