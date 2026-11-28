import type { NavSectionId } from '@/types/memory'

export interface AppRouteMeta {
  id: NavSectionId
  label: string
}

export const APP_ROUTES: AppRouteMeta[] = [
  { id: 'library', label: 'Library' },
  { id: 'albums', label: 'Albums' },
  { id: 'recently-added', label: 'Recently Added' },
  { id: 'favorites', label: 'Favorites' },
  { id: 'videos', label: 'Videos' },
  { id: 'duplicates', label: 'Duplicates' },
  { id: 'trash', label: 'Trash' },
  { id: 'hidden', label: 'Hidden Vault' }
]

export function getRouteMeta(id: NavSectionId): AppRouteMeta {
  return APP_ROUTES.find((route) => route.id === id) ?? APP_ROUTES[0]
}
