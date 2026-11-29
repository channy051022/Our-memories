export interface AlbumColorPreset {
  id: string
  label: string
  hex: string | null
}

export const ALBUM_COLOR_PRESETS: AlbumColorPreset[] = [
  { id: 'default', label: 'Frosted Glass', hex: null },
  { id: 'sky', label: 'Sky Blue', hex: '#38bdf8' },
  { id: 'indigo', label: 'Periwinkle', hex: '#6366f1' },
  { id: 'violet', label: 'Lavender', hex: '#a78bfa' },
  { id: 'rose', label: 'Rose Blush', hex: '#fb7185' },
  { id: 'coral', label: 'Peach Coral', hex: '#fb923c' },
  { id: 'amber', label: 'Warm Amber', hex: '#f59e0b' },
  { id: 'emerald', label: 'Mint Sage', hex: '#34d399' }
]

interface RgbColor {
  r: number
  g: number
  b: number
}

function parseHexColor(hex: string | null | undefined): RgbColor | null {
  if (!hex) return null
  const match = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex.trim())
  if (!match) return null
  return {
    r: Number.parseInt(match[1], 16),
    g: Number.parseInt(match[2], 16),
    b: Number.parseInt(match[3], 16)
  }
}

function blendWithWhite(rgb: RgbColor, whiteWeight: number): RgbColor {
  const factor = 1 - whiteWeight
  return {
    r: Math.round(rgb.r * factor + 255 * whiteWeight),
    g: Math.round(rgb.g * factor + 255 * whiteWeight),
    b: Math.round(rgb.b * factor + 255 * whiteWeight)
  }
}

export interface AlbumGlassStyles {
  tabBackground: string
  bodyBackground: string
  frontBackground: string
  emptyIconColor: string | undefined
}

export function buildAlbumGlassStyles(hex: string | null | undefined): AlbumGlassStyles {
  const rgb = parseHexColor(hex)
  if (!rgb) {
    return {
      tabBackground: 'rgba(207, 212, 220, 0.88)',
      bodyBackground:
        'linear-gradient(180deg, rgba(210, 215, 223, 0.9) 0%, rgba(195, 201, 211, 0.85) 100%)',
      frontBackground:
        'linear-gradient(155deg, rgba(232, 236, 242, 0.78) 0%, rgba(210, 216, 225, 0.64) 52%, rgba(226, 231, 239, 0.82) 100%)',
      emptyIconColor: undefined
    }
  }

  const soft = blendWithWhite(rgb, 0.42)
  const mid = blendWithWhite(rgb, 0.28)
  const highlight = blendWithWhite(rgb, 0.58)

  return {
    tabBackground: `rgba(${soft.r}, ${soft.g}, ${soft.b}, 0.86)`,
    bodyBackground: `linear-gradient(180deg, rgba(${soft.r}, ${soft.g}, ${soft.b}, 0.88) 0%, rgba(${mid.r}, ${mid.g}, ${mid.b}, 0.82) 100%)`,
    frontBackground: `linear-gradient(155deg, rgba(${highlight.r}, ${highlight.g}, ${highlight.b}, 0.8) 0%, rgba(${soft.r}, ${soft.g}, ${soft.b}, 0.62) 52%, rgba(${highlight.r}, ${highlight.g}, ${highlight.b}, 0.82) 100%)`,
    emptyIconColor: `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, 0.8)`
  }
}
