import { readdirSync, statSync } from 'node:fs'
import { basename, extname, join, resolve } from 'node:path'
import { nativeImage } from 'electron'
import { computeFileContentHash } from '../database/memoriesDb'

export const IMAGE_EXTENSIONS = new Set([
  '.jpg',
  '.jpeg',
  '.png',
  '.webp',
  '.gif',
  '.bmp',
  '.avif',
  '.svg'
])

export const VIDEO_EXTENSIONS = new Set(['.mp4', '.mov', '.m4v', '.webm', '.mkv', '.avi'])

const MIME_BY_EXT: Record<string, string> = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.bmp': 'image/bmp',
  '.avif': 'image/avif',
  '.svg': 'image/svg+xml',
  '.mp4': 'video/mp4',
  '.m4v': 'video/mp4',
  '.mov': 'video/quicktime',
  '.webm': 'video/webm',
  '.mkv': 'video/x-matroska',
  '.avi': 'video/x-msvideo'
}

const FILE_TYPE_LABELS: Record<string, string> = {
  '.jpg': 'JPEG Image',
  '.jpeg': 'JPEG Image',
  '.png': 'PNG Image',
  '.webp': 'WebP Image',
  '.gif': 'GIF Image',
  '.bmp': 'BMP Image',
  '.avif': 'AVIF Image',
  '.svg': 'SVG Image',
  '.mp4': 'MP4 Video',
  '.m4v': 'M4V Video',
  '.mov': 'MOV Video',
  '.webm': 'WebM Video',
  '.mkv': 'MKV Video',
  '.avi': 'AVI Video'
}

export interface ImportedMediaInput {
  filename: string
  title: string
  assetKey?: string
  mediaType: 'photo' | 'video'
  fileType: string
  capturedAt: string
  capturedDateLabel: string
  capturedTimeLabel: string
  dimensions: string
  fileSizeBytes: number
  fileSizeLabel: string
  filePath: string
}

export function getMediaMimeType(filePath: string): string {
  const ext = extname(filePath).toLowerCase()
  return MIME_BY_EXT[ext] ?? 'application/octet-stream'
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  const kb = bytes / 1024
  if (kb < 1024) return `${kb.toFixed(1)} KB`
  const mb = kb / 1024
  if (mb < 1024) return `${mb.toFixed(1)} MB`
  return `${(mb / 1024).toFixed(2)} GB`
}

function isSupportedMediaExt(ext: string): boolean {
  return IMAGE_EXTENSIONS.has(ext) || VIDEO_EXTENSIONS.has(ext)
}

function walkDirectory(dirPath: string, results: string[]): void {
  let entries
  try {
    entries = readdirSync(dirPath, { withFileTypes: true })
  } catch {
    return
  }

  for (const entry of entries) {
    if (entry.name.startsWith('.')) continue
    const fullPath = join(dirPath, entry.name)
    if (entry.isDirectory()) {
      walkDirectory(fullPath, results)
    } else if (entry.isFile()) {
      const ext = extname(entry.name).toLowerCase()
      if (isSupportedMediaExt(ext)) {
        results.push(resolve(fullPath))
      }
    }
  }
}

export function collectSupportedMediaPaths(inputPaths: string[]): string[] {
  const collected: string[] = []
  const seen = new Set<string>()

  for (const rawPath of inputPaths) {
    if (!rawPath || typeof rawPath !== 'string') continue
    const normalized = resolve(rawPath)
    let stats
    try {
      stats = statSync(normalized)
    } catch {
      continue
    }

    if (stats.isDirectory()) {
      const nested: string[] = []
      walkDirectory(normalized, nested)
      for (const file of nested) {
        const key = file.toLowerCase()
        if (!seen.has(key)) {
          seen.add(key)
          collected.push(file)
        }
      }
    } else if (stats.isFile()) {
      const ext = extname(normalized).toLowerCase()
      if (isSupportedMediaExt(ext)) {
        const key = normalized.toLowerCase()
        if (!seen.has(key)) {
          seen.add(key)
          collected.push(normalized)
        }
      }
    }
  }

  return collected
}

export function extractMediaMetadata(filePath: string): ImportedMediaInput | null {
  let stats
  try {
    stats = statSync(filePath)
  } catch {
    return null
  }
  if (!stats.isFile()) return null

  const ext = extname(filePath).toLowerCase()
  const isVideo = VIDEO_EXTENSIONS.has(ext)
  const filename = basename(filePath)
  const title = filename.slice(0, filename.length - ext.length) || filename

  const capturedTimestamp =
    stats.birthtimeMs > 0 && stats.birthtimeMs < stats.mtimeMs ? stats.birthtimeMs : stats.mtimeMs
  const capturedDate = new Date(capturedTimestamp)

  const capturedDateLabel = capturedDate.toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric'
  })
  const capturedTimeLabel = capturedDate.toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit'
  })

  let dimensions = isVideo ? 'Video' : '—'
  if (!isVideo && ext !== '.svg' && ext !== '.avif') {
    try {
      const image = nativeImage.createFromPath(filePath)
      const size = image.getSize()
      if (size.width > 0 && size.height > 0) {
        dimensions = `${size.width} × ${size.height}`
      }
    } catch {
      // keep fallback dimensions label
    }
  }

  return {
    filename,
    title,
    assetKey: computeFileContentHash(filePath),
    mediaType: isVideo ? 'video' : 'photo',
    fileType: FILE_TYPE_LABELS[ext] ?? (isVideo ? 'Video File' : 'Image File'),
    capturedAt: capturedDate.toISOString(),
    capturedDateLabel,
    capturedTimeLabel,
    dimensions,
    fileSizeBytes: stats.size,
    fileSizeLabel: formatBytes(stats.size),
    filePath
  }
}
