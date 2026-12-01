import { createHash, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto'
import { closeSync, existsSync, mkdirSync, openSync, readSync } from 'node:fs'
import { dirname } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import type { ImportedMediaInput } from '../services/mediaImporter'

/**
 * Computes a streaming SHA-256 digest for any local photo or video file
 * so identical files are detected automatically even when renamed.
 */
export function computeFileContentHash(filePath: string): string {
  if (!filePath || !existsSync(filePath)) return ''
  let fd: number | null = null
  try {
    fd = openSync(filePath, 'r')
    const hash = createHash('sha256')
    const buffer = Buffer.allocUnsafe(256 * 1024)
    let bytesRead = readSync(fd, buffer, 0, buffer.length, null)
    while (bytesRead > 0) {
      hash.update(buffer.subarray(0, bytesRead))
      bytesRead = readSync(fd, buffer, 0, buffer.length, null)
    }
    return hash.digest('hex')
  } catch {
    return ''
  } finally {
    if (fd !== null) {
      try {
        closeSync(fd)
      } catch {
        // ignore close errors
      }
    }
  }
}

export interface DbPhotoDTO {
  id: string
  filename: string
  title: string
  caption: string
  assetKey: string
  mediaType: 'photo' | 'video'
  fileType: string
  capturedAt: string
  capturedDateLabel: string
  capturedTimeLabel: string
  dimensions: string
  fileSizeBytes: number
  fileSizeLabel: string
  isFavorite: boolean
  isFeaturedOfDay: boolean
  isRecentlyAdded: boolean
  isDuplicate: boolean
  isTrashed: boolean
  isHidden: boolean
  locationName?: string
  filePath: string
  camera?: string
  durationLabel?: string
  albumIds: string[]
}

export interface DbAlbumDTO {
  id: string
  name: string
  coverPhotoId: string | null
  color: string | null
  isPinned: boolean
  createdAt: string
  updatedAt: string
  photoCount: number
}

export interface DbPhotoAlbumLinkDTO {
  photoId: string
  albumId: string
  createdAt: string
}

export interface LibrarySnapshotDTO {
  photos: DbPhotoDTO[]
  albums: DbAlbumDTO[]
  photoAlbums: DbPhotoAlbumLinkDTO[]
  trashLimitBytes: number
}

export interface AddToAlbumResultDTO {
  albumId: string
  albumName: string
  addedCount: number
  alreadyInAlbumCount: number
  snapshot: LibrarySnapshotDTO
}

export interface TrashedImportMatchDTO {
  id: string
  filename: string
}

export interface ImportMediaResultDTO {
  canceled: boolean
  importedCount: number
  skippedCount: number
  trashedMatches: TrashedImportMatchDTO[]
  targetAlbumId?: string
  snapshot: LibrarySnapshotDTO
}

export interface VaultStatusDTO {
  hasPasscode: boolean
  isUnlocked: boolean
}

export interface CreateAlbumInput {
  name: string
  coverPhotoId?: string | null
  color?: string | null
  photoIds?: string[]
}

export const DEFAULT_TRASH_LIMIT_BYTES = 100 * 1024 * 1024

const LEGACY_SAMPLE_PHOTO_IDS = [
  'mem-01',
  'mem-02',
  'mem-03',
  'mem-04',
  'mem-05',
  'mem-06',
  'mem-07',
  'mem-08',
  'mem-09',
  'mem-10'
]

const LEGACY_SAMPLE_ALBUM_IDS = ['album-coastal', 'album-mornings', 'album-amalfi', 'album-autumn']

export class MemoriesDatabase {
  private readonly db: DatabaseSync
  private vaultUnlocked = false

  constructor(dbPath: string) {
    if (dbPath !== ':memory:') {
      mkdirSync(dirname(dbPath), { recursive: true })
    }
    this.db = new DatabaseSync(dbPath)
    this.db.exec('PRAGMA foreign_keys = ON;')
    if (dbPath !== ':memory:') {
      this.db.exec('PRAGMA journal_mode = WAL;')
    }
    this.initSchema()
    this.purgeLegacyDummySeedData()
    this.backfillMissingAssetKeys()
    this.runInTransaction(() => {
      this.reconcileDuplicates()
    })
  }

  close(): void {
    this.db.close()
  }

  private runInTransaction<T>(work: () => T): T {
    this.db.exec('BEGIN IMMEDIATE')
    try {
      const result = work()
      this.db.exec('COMMIT')
      return result
    } catch (error) {
      try {
        this.db.exec('ROLLBACK')
      } catch {
        // ignore rollback error when no transaction is active
      }
      throw error
    }
  }

  private initSchema(): void {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS photos (
        id TEXT PRIMARY KEY,
        filename TEXT NOT NULL,
        title TEXT NOT NULL,
        caption TEXT NOT NULL DEFAULT '',
        asset_key TEXT NOT NULL DEFAULT '',
        media_type TEXT NOT NULL CHECK(media_type IN ('photo', 'video')),
        file_type TEXT NOT NULL,
        captured_at TEXT NOT NULL,
        captured_date_label TEXT NOT NULL,
        captured_time_label TEXT NOT NULL,
        dimensions TEXT NOT NULL,
        file_size_bytes INTEGER NOT NULL,
        file_size_label TEXT NOT NULL,
        is_favorite INTEGER NOT NULL DEFAULT 0,
        is_featured_of_day INTEGER NOT NULL DEFAULT 0,
        is_recently_added INTEGER NOT NULL DEFAULT 0,
        is_duplicate INTEGER NOT NULL DEFAULT 0,
        is_trashed INTEGER NOT NULL DEFAULT 0,
        is_hidden INTEGER NOT NULL DEFAULT 0,
        trashed_at TEXT,
        location_name TEXT,
        file_path TEXT NOT NULL,
        camera TEXT,
        duration_label TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS albums (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL COLLATE NOCASE UNIQUE,
        cover_photo_id TEXT REFERENCES photos(id) ON DELETE SET NULL,
        color TEXT,
        is_pinned INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS photo_albums (
        photo_id TEXT NOT NULL REFERENCES photos(id) ON DELETE CASCADE,
        album_id TEXT NOT NULL REFERENCES albums(id) ON DELETE CASCADE,
        created_at TEXT NOT NULL,
        PRIMARY KEY (photo_id, album_id),
        UNIQUE (photo_id, album_id)
      );

      CREATE TABLE IF NOT EXISTS app_settings (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_photo_albums_album_id ON photo_albums(album_id);
      CREATE INDEX IF NOT EXISTS idx_photos_trashed ON photos(is_trashed);
      CREATE INDEX IF NOT EXISTS idx_photos_file_path ON photos(file_path);
    `)

    const photoCols = this.db.prepare('PRAGMA table_info(photos)').all() as Array<{ name: string }>
    if (!photoCols.some((col) => col.name === 'is_hidden')) {
      this.db.exec('ALTER TABLE photos ADD COLUMN is_hidden INTEGER NOT NULL DEFAULT 0;')
    }
    this.db.exec('CREATE INDEX IF NOT EXISTS idx_photos_hidden ON photos(is_hidden);')
    this.db.exec('CREATE INDEX IF NOT EXISTS idx_photos_asset_key ON photos(asset_key);')

    const albumCols = this.db.prepare('PRAGMA table_info(albums)').all() as Array<{ name: string }>
    if (!albumCols.some((col) => col.name === 'is_pinned')) {
      this.db.exec('ALTER TABLE albums ADD COLUMN is_pinned INTEGER NOT NULL DEFAULT 0;')
    }
    if (!albumCols.some((col) => col.name === 'color')) {
      this.db.exec('ALTER TABLE albums ADD COLUMN color TEXT;')
    }
  }

  private purgeLegacyDummySeedData(): void {
    const placeholders = LEGACY_SAMPLE_PHOTO_IDS.map(() => '?').join(', ')
    const legacyCountRow = this.db
      .prepare(
        `SELECT COUNT(*) AS count FROM photos WHERE id IN (${placeholders}) AND file_path LIKE '~/Pictures/Our Memories/Sample/%'`
      )
      .get(...LEGACY_SAMPLE_PHOTO_IDS) as { count: number }

    if (legacyCountRow.count === 0) {
      return
    }

    this.runInTransaction(() => {
      this.db
        .prepare(
          `DELETE FROM photos WHERE id IN (${placeholders}) AND file_path LIKE '~/Pictures/Our Memories/Sample/%'`
        )
        .run(...LEGACY_SAMPLE_PHOTO_IDS)

      const albumPlaceholders = LEGACY_SAMPLE_ALBUM_IDS.map(() => '?').join(', ')
      this.db
        .prepare(
          `
          DELETE FROM albums
          WHERE id IN (${albumPlaceholders})
            AND NOT EXISTS (SELECT 1 FROM photo_albums pa WHERE pa.album_id = albums.id)
        `
        )
        .run(...LEGACY_SAMPLE_ALBUM_IDS)
    })
  }

  getPhotoFilePath(photoId: string): string | null {
    const row = this.db.prepare('SELECT file_path FROM photos WHERE id = ?').get(photoId) as
      { file_path: string } | undefined
    return row?.file_path ?? null
  }

  getPhotoAccessInfo(photoId: string): { filePath: string; isHidden: boolean } | null {
    const row = this.db
      .prepare('SELECT file_path, is_hidden FROM photos WHERE id = ?')
      .get(photoId) as { file_path: string; is_hidden: number } | undefined
    if (!row) return null
    return {
      filePath: row.file_path,
      isHidden: Number(row.is_hidden ?? 0) === 1
    }
  }

  importMediaFiles(
    items: ImportedMediaInput[],
    targetAlbumId?: string,
    options?: { isHidden?: boolean; includeHiddenInSnapshot?: boolean }
  ): Omit<ImportMediaResultDTO, 'canceled'> {
    const hideOnImport = Boolean(options?.isHidden)
    const includeHidden = options?.includeHiddenInSnapshot ?? this.vaultUnlocked

    if (items.length === 0) {
      return {
        importedCount: 0,
        skippedCount: 0,
        trashedMatches: [],
        targetAlbumId,
        snapshot: this.getSnapshot(includeHidden)
      }
    }

    const now = new Date().toISOString()
    let importedCount = 0
    let skippedCount = 0
    const trashedMatches: TrashedImportMatchDTO[] = []
    const trashedMatchIdSet = new Set<string>()

    this.runInTransaction(() => {
      const checkExistingPath = this.db.prepare(
        'SELECT id, filename, is_trashed, is_hidden FROM photos WHERE lower(file_path) = lower(?)'
      )
      const checkActiveByHash = this.db.prepare(
        "SELECT id FROM photos WHERE asset_key = ? AND asset_key != '' AND is_trashed = 0 AND is_hidden = 0"
      )
      const checkTrashedByHash = this.db.prepare(
        "SELECT id, filename FROM photos WHERE asset_key = ? AND asset_key != '' AND is_trashed = 1 AND is_hidden = 0"
      )
      const insertPhoto = this.db.prepare(`
        INSERT INTO photos (
          id, filename, title, caption, asset_key, media_type, file_type,
          captured_at, captured_date_label, captured_time_label, dimensions,
          file_size_bytes, file_size_label, is_favorite, is_featured_of_day,
          is_recently_added, is_duplicate, is_trashed, is_hidden, trashed_at,
          location_name, file_path, camera, duration_label, created_at, updated_at
        ) VALUES (?, ?, ?, '', ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 0, 1, 0, 0, ?, NULL, NULL, ?, NULL, NULL, ?, ?)
      `)
      const insertAlbumLink = this.db.prepare(
        'INSERT OR IGNORE INTO photo_albums (photo_id, album_id, created_at) VALUES (?, ?, ?)'
      )

      const linkedIds: string[] = []

      for (const item of items) {
        const existing = checkExistingPath.get(item.filePath) as
          { id: string; filename: string; is_trashed: number; is_hidden: number } | undefined
        if (existing) {
          if (hideOnImport) {
            skippedCount += 1
            this.db
              .prepare(
                'UPDATE photos SET is_hidden = 1, is_trashed = 0, trashed_at = NULL, updated_at = ? WHERE id = ?'
              )
              .run(now, existing.id)
            if (targetAlbumId) {
              linkedIds.push(existing.id)
            }
            continue
          }

          if (Number(existing.is_trashed) === 1 && Number(existing.is_hidden) === 0) {
            if (!trashedMatchIdSet.has(existing.id)) {
              trashedMatchIdSet.add(existing.id)
              trashedMatches.push({ id: existing.id, filename: existing.filename })
            }
            continue
          }

          skippedCount += 1
          if (targetAlbumId) {
            linkedIds.push(existing.id)
          }
          continue
        }

        const assetKey = item.assetKey ?? computeFileContentHash(item.filePath)
        if (!hideOnImport && assetKey) {
          const activeHashMatch = checkActiveByHash.get(assetKey) as { id: string } | undefined
          if (!activeHashMatch) {
            const trashedHashMatch = checkTrashedByHash.get(assetKey) as
              { id: string; filename: string } | undefined
            if (trashedHashMatch) {
              if (!trashedMatchIdSet.has(trashedHashMatch.id)) {
                trashedMatchIdSet.add(trashedHashMatch.id)
                trashedMatches.push({
                  id: trashedHashMatch.id,
                  filename: trashedHashMatch.filename
                })
              }
              continue
            }
          }
        }
        const id = `media-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`

        insertPhoto.run(
          id,
          item.filename,
          item.title,
          assetKey,
          item.mediaType,
          item.fileType,
          item.capturedAt,
          item.capturedDateLabel,
          item.capturedTimeLabel,
          item.dimensions,
          item.fileSizeBytes,
          item.fileSizeLabel,
          hideOnImport ? 1 : 0,
          item.filePath,
          now,
          now
        )
        importedCount += 1
        if (targetAlbumId) {
          linkedIds.push(id)
        }
      }

      if (targetAlbumId && linkedIds.length > 0) {
        const albumExists = this.db
          .prepare('SELECT id, cover_photo_id FROM albums WHERE id = ?')
          .get(targetAlbumId) as { id: string; cover_photo_id: string | null } | undefined

        if (albumExists) {
          for (const photoId of linkedIds) {
            insertAlbumLink.run(photoId, targetAlbumId, now)
          }
          if (!albumExists.cover_photo_id) {
            this.db
              .prepare('UPDATE albums SET cover_photo_id = ?, updated_at = ? WHERE id = ?')
              .run(linkedIds[0], now, targetAlbumId)
          } else {
            this.db.prepare('UPDATE albums SET updated_at = ? WHERE id = ?').run(now, targetAlbumId)
          }
        }
      }

      this.reconcileDuplicates()
    })

    return {
      importedCount,
      skippedCount,
      trashedMatches,
      targetAlbumId,
      snapshot: this.getSnapshot(includeHidden)
    }
  }

  setVaultUnlocked(unlocked: boolean): void {
    this.vaultUnlocked = unlocked
  }

  getSnapshot(includeHidden = this.vaultUnlocked): LibrarySnapshotDTO {
    const links = (
      includeHidden
        ? this.db
            .prepare(
              'SELECT photo_id, album_id, created_at FROM photo_albums ORDER BY created_at ASC'
            )
            .all()
        : this.db
            .prepare(
              `
              SELECT pa.photo_id, pa.album_id, pa.created_at
              FROM photo_albums pa
              INNER JOIN photos p ON p.id = pa.photo_id
              WHERE p.is_hidden = 0
              ORDER BY pa.created_at ASC
            `
            )
            .all()
    ) as Array<{ photo_id: string; album_id: string; created_at: string }>

    const photoToAlbums = new Map<string, string[]>()
    for (const link of links) {
      const existing = photoToAlbums.get(link.photo_id) ?? []
      existing.push(link.album_id)
      photoToAlbums.set(link.photo_id, existing)
    }

    const photoRows = (
      includeHidden
        ? this.db.prepare('SELECT * FROM photos ORDER BY captured_at DESC').all()
        : this.db
            .prepare('SELECT * FROM photos WHERE is_hidden = 0 ORDER BY captured_at DESC')
            .all()
    ) as Array<Record<string, unknown>>

    const photos: DbPhotoDTO[] = photoRows.map((row) => ({
      id: String(row.id),
      filename: String(row.filename),
      title: String(row.title),
      caption: String(row.caption ?? ''),
      assetKey: String(row.asset_key ?? ''),
      mediaType: row.media_type === 'video' ? 'video' : 'photo',
      fileType: String(row.file_type),
      capturedAt: String(row.captured_at),
      capturedDateLabel: String(row.captured_date_label),
      capturedTimeLabel: String(row.captured_time_label),
      dimensions: String(row.dimensions),
      fileSizeBytes: Number(row.file_size_bytes),
      fileSizeLabel: String(row.file_size_label),
      isFavorite: Number(row.is_favorite) === 1,
      isFeaturedOfDay: Number(row.is_featured_of_day) === 1,
      isRecentlyAdded: Number(row.is_recently_added) === 1,
      isDuplicate: Number(row.is_duplicate) === 1,
      isTrashed: Number(row.is_trashed) === 1,
      isHidden: Number(row.is_hidden ?? 0) === 1,
      locationName: row.location_name ? String(row.location_name) : undefined,
      filePath: String(row.file_path),
      camera: row.camera ? String(row.camera) : undefined,
      durationLabel: row.duration_label ? String(row.duration_label) : undefined,
      albumIds: photoToAlbums.get(String(row.id)) ?? []
    }))

    const albumRows = this.db
      .prepare(
        `
        SELECT
          a.id,
          a.name,
          a.cover_photo_id,
          a.color,
          a.is_pinned,
          a.created_at,
          a.updated_at,
          COUNT(CASE WHEN p.id IS NOT NULL AND p.is_trashed = 0 AND p.is_duplicate = 0 AND p.is_hidden = 0 THEN 1 END) AS photo_count
        FROM albums a
        LEFT JOIN photo_albums pa ON pa.album_id = a.id
        LEFT JOIN photos p ON p.id = pa.photo_id
        GROUP BY a.id
        ORDER BY a.is_pinned DESC, a.created_at ASC
      `
      )
      .all() as Array<Record<string, unknown>>

    const albums: DbAlbumDTO[] = albumRows.map((row) => ({
      id: String(row.id),
      name: String(row.name),
      coverPhotoId: row.cover_photo_id ? String(row.cover_photo_id) : null,
      color: row.color ? String(row.color) : null,
      isPinned: Number(row.is_pinned ?? 0) === 1,
      createdAt: String(row.created_at),
      updatedAt: String(row.updated_at),
      photoCount: Number(row.photo_count ?? 0)
    }))

    const photoAlbums: DbPhotoAlbumLinkDTO[] = links.map((link) => ({
      photoId: link.photo_id,
      albumId: link.album_id,
      createdAt: link.created_at
    }))

    return { photos, albums, photoAlbums, trashLimitBytes: this.getTrashLimitBytes() }
  }

  setFavorites(photoIds: string[], isFavorite: boolean): LibrarySnapshotDTO {
    const uniqueIds = Array.from(new Set(photoIds.filter((id) => typeof id === 'string' && id)))
    if (uniqueIds.length === 0) {
      throw new Error('No photos selected')
    }

    const now = new Date().toISOString()
    this.runInTransaction(() => {
      const stmt = this.db.prepare('UPDATE photos SET is_favorite = ?, updated_at = ? WHERE id = ?')
      for (const id of uniqueIds) {
        stmt.run(isFavorite ? 1 : 0, now, id)
      }
    })

    return this.getSnapshot()
  }

  createAlbum(input: CreateAlbumInput): { album: DbAlbumDTO; snapshot: LibrarySnapshotDTO } {
    const trimmedName = input.name.trim()
    if (!trimmedName) {
      throw new Error('Album name is required.')
    }

    const duplicate = this.db
      .prepare('SELECT id FROM albums WHERE lower(name) = lower(?)')
      .get(trimmedName) as { id: string } | undefined

    if (duplicate) {
      throw new Error(`An album named “${trimmedName}” already exists.`)
    }

    const now = new Date().toISOString()
    const albumId = `album-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
    const uniquePhotoIds = Array.from(
      new Set((input.photoIds ?? []).filter((id) => typeof id === 'string' && id))
    )

    let validCoverPhotoId: string | null = null
    if (input.coverPhotoId) {
      const coverExists = this.db
        .prepare('SELECT id FROM photos WHERE id = ? AND is_trashed = 0')
        .get(input.coverPhotoId) as { id: string } | undefined
      if (coverExists) {
        validCoverPhotoId = coverExists.id
      }
    } else if (uniquePhotoIds.length > 0) {
      validCoverPhotoId = uniquePhotoIds[0]
    }

    const trimmedColor = input.color?.trim() ?? ''
    const validColor = /^#[0-9a-f]{6}$/i.test(trimmedColor) ? trimmedColor.toLowerCase() : null

    this.runInTransaction(() => {
      this.db
        .prepare(
          'INSERT INTO albums (id, name, cover_photo_id, color, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)'
        )
        .run(albumId, trimmedName, validCoverPhotoId, validColor, now, now)

      if (uniquePhotoIds.length > 0) {
        const insertLink = this.db.prepare(
          'INSERT OR IGNORE INTO photo_albums (photo_id, album_id, created_at) VALUES (?, ?, ?)'
        )
        for (const photoId of uniquePhotoIds) {
          insertLink.run(photoId, albumId, now)
        }
      }
    })

    const snapshot = this.getSnapshot()
    const album = snapshot.albums.find((item) => item.id === albumId)
    if (!album) {
      throw new Error('Failed to load newly created album.')
    }

    return { album, snapshot }
  }

  addPhotosToAlbum(photoIds: string[], albumId: string): AddToAlbumResultDTO {
    const uniqueIds = Array.from(new Set(photoIds.filter((id) => typeof id === 'string' && id)))
    if (uniqueIds.length === 0) {
      throw new Error('Select at least one photo to add.')
    }

    const albumRow = this.db
      .prepare('SELECT id, name, cover_photo_id FROM albums WHERE id = ?')
      .get(albumId) as { id: string; name: string; cover_photo_id: string | null } | undefined

    if (!albumRow) {
      throw new Error('Selected album does not exist.')
    }

    const now = new Date().toISOString()
    let addedCount = 0
    let alreadyInAlbumCount = 0

    this.runInTransaction(() => {
      const checkPhoto = this.db.prepare('SELECT id FROM photos WHERE id = ?')
      const insertLink = this.db.prepare(
        'INSERT OR IGNORE INTO photo_albums (photo_id, album_id, created_at) VALUES (?, ?, ?)'
      )

      for (const photoId of uniqueIds) {
        const photoExists = checkPhoto.get(photoId)
        if (!photoExists) continue

        const res = insertLink.run(photoId, albumId, now)
        if (Number(res.changes) > 0) {
          addedCount += 1
        } else {
          alreadyInAlbumCount += 1
        }
      }

      if (!albumRow.cover_photo_id && uniqueIds.length > 0) {
        this.db
          .prepare('UPDATE albums SET cover_photo_id = ?, updated_at = ? WHERE id = ?')
          .run(uniqueIds[0], now, albumId)
      } else {
        this.db.prepare('UPDATE albums SET updated_at = ? WHERE id = ?').run(now, albumId)
      }
    })

    return {
      albumId: albumRow.id,
      albumName: albumRow.name,
      addedCount,
      alreadyInAlbumCount,
      snapshot: this.getSnapshot()
    }
  }

  private backfillMissingAssetKeys(): void {
    const missingRows = this.db
      .prepare("SELECT id, file_path FROM photos WHERE asset_key = ''")
      .all() as Array<{ id: string; file_path: string }>

    if (missingRows.length === 0) return

    const updateKey = this.db.prepare('UPDATE photos SET asset_key = ? WHERE id = ?')
    this.runInTransaction(() => {
      for (const row of missingRows) {
        const digest = computeFileContentHash(row.file_path)
        if (digest) {
          updateKey.run(digest, row.id)
        }
      }
    })
  }

  private reconcileDuplicates(): void {
    const rows = this.db
      .prepare(
        `
        SELECT id, filename, file_size_bytes, asset_key, is_duplicate, is_trashed, is_hidden
        FROM photos
        ORDER BY created_at ASC, id ASC
      `
      )
      .all() as Array<{
      id: string
      filename: string
      file_size_bytes: number
      asset_key: string
      is_duplicate: number
      is_trashed: number
      is_hidden: number
    }>

    const seenKeys = new Set<string>()
    const updateDup = this.db.prepare('UPDATE photos SET is_duplicate = ? WHERE id = ?')

    for (const row of rows) {
      let expectedDup = 0
      if (row.is_trashed === 0 && row.is_hidden === 0) {
        const dedupKey = row.asset_key
          ? `sha256:${row.asset_key}`
          : `meta:${row.filename.toLowerCase()}:${row.file_size_bytes}`
        if (seenKeys.has(dedupKey)) {
          expectedDup = 1
        } else {
          seenKeys.add(dedupKey)
        }
      }

      if (Number(row.is_duplicate) !== expectedDup) {
        updateDup.run(expectedDup, row.id)
      }
    }
  }

  movePhotosToTrash(photoIds: string[]): LibrarySnapshotDTO {
    const uniqueIds = Array.from(new Set(photoIds.filter((id) => typeof id === 'string' && id)))
    if (uniqueIds.length === 0) {
      throw new Error('Select at least one photo to move to Trash.')
    }

    const now = new Date().toISOString()
    this.runInTransaction(() => {
      const stmt = this.db.prepare(
        'UPDATE photos SET is_trashed = 1, is_hidden = 0, trashed_at = ?, updated_at = ? WHERE id = ?'
      )
      for (const id of uniqueIds) {
        stmt.run(now, now, id)
      }
      this.reconcileDuplicates()
    })

    return this.getSnapshot()
  }

  restorePhotosFromTrash(photoIds: string[]): LibrarySnapshotDTO {
    const uniqueIds = Array.from(new Set(photoIds.filter((id) => typeof id === 'string' && id)))
    if (uniqueIds.length === 0) {
      throw new Error('Select at least one photo to restore.')
    }

    const now = new Date().toISOString()
    this.runInTransaction(() => {
      const stmt = this.db.prepare(
        'UPDATE photos SET is_trashed = 0, trashed_at = NULL, updated_at = ? WHERE id = ?'
      )
      for (const id of uniqueIds) {
        stmt.run(now, id)
      }
      this.reconcileDuplicates()
    })

    return this.getSnapshot()
  }

  getTrashLimitBytes(): number {
    const row = this.db
      .prepare("SELECT value FROM app_settings WHERE key = 'trash_limit_bytes'")
      .get() as { value: string } | undefined
    const parsed = row ? Number(row.value) : Number.NaN
    if (Number.isFinite(parsed) && parsed > 0) {
      return parsed
    }
    return DEFAULT_TRASH_LIMIT_BYTES
  }

  setTrashLimitBytes(limitBytes: number): LibrarySnapshotDTO {
    if (!Number.isFinite(limitBytes) || limitBytes < 1024 * 1024) {
      throw new Error('Trash limit must be at least 1 MB.')
    }
    const normalized = Math.round(limitBytes)
    const now = new Date().toISOString()
    this.db
      .prepare(
        `
        INSERT INTO app_settings (key, value, updated_at)
        VALUES ('trash_limit_bytes', ?, ?)
        ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at
      `
      )
      .run(String(normalized), now)

    return this.getSnapshot()
  }

  permanentlyDeletePhotos(photoIds: string[]): LibrarySnapshotDTO {
    const uniqueIds = Array.from(new Set(photoIds.filter((id) => typeof id === 'string' && id)))
    if (uniqueIds.length === 0) {
      throw new Error('Select at least one item to delete permanently.')
    }

    this.runInTransaction(() => {
      const stmt = this.db.prepare('DELETE FROM photos WHERE id = ?')
      for (const id of uniqueIds) {
        stmt.run(id)
      }
      this.reconcileDuplicates()
    })

    return this.getSnapshot()
  }

  renameAlbum(
    albumId: string,
    newName: string
  ): { album: DbAlbumDTO; snapshot: LibrarySnapshotDTO } {
    const trimmed = newName.trim()
    if (!trimmed) {
      throw new Error('Album name is required.')
    }

    const existing = this.db.prepare('SELECT id FROM albums WHERE id = ?').get(albumId) as
      { id: string } | undefined
    if (!existing) {
      throw new Error('Album not found.')
    }

    const duplicate = this.db
      .prepare('SELECT id FROM albums WHERE lower(name) = lower(?) AND id != ?')
      .get(trimmed, albumId) as { id: string } | undefined
    if (duplicate) {
      throw new Error(`An album named “${trimmed}” already exists.`)
    }

    const now = new Date().toISOString()
    this.runInTransaction(() => {
      this.db
        .prepare('UPDATE albums SET name = ?, updated_at = ? WHERE id = ?')
        .run(trimmed, now, albumId)
    })

    const snapshot = this.getSnapshot()
    const album = snapshot.albums.find((item) => item.id === albumId)
    if (!album) {
      throw new Error('Failed to load renamed album.')
    }

    return { album, snapshot }
  }

  deleteAlbum(albumId: string): LibrarySnapshotDTO {
    const existing = this.db.prepare('SELECT id FROM albums WHERE id = ?').get(albumId) as
      { id: string } | undefined
    if (!existing) {
      throw new Error('Album not found.')
    }

    this.runInTransaction(() => {
      this.db.prepare('DELETE FROM albums WHERE id = ?').run(albumId)
    })

    return this.getSnapshot()
  }

  setAlbumPinned(albumId: string, isPinned: boolean): LibrarySnapshotDTO {
    const existing = this.db.prepare('SELECT id FROM albums WHERE id = ?').get(albumId) as
      { id: string } | undefined
    if (!existing) {
      throw new Error('Album not found.')
    }

    const now = new Date().toISOString()
    this.runInTransaction(() => {
      this.db
        .prepare('UPDATE albums SET is_pinned = ?, updated_at = ? WHERE id = ?')
        .run(isPinned ? 1 : 0, now, albumId)
    })

    return this.getSnapshot()
  }

  private hashPasscode(passcode: string): string {
    const salt = randomBytes(16).toString('hex')
    const derived = scryptSync(passcode, salt, 64).toString('hex')
    return `${salt}:${derived}`
  }

  private verifyPasscodeHash(passcode: string, stored: string): boolean {
    const [salt, hashHex] = stored.split(':')
    if (!salt || !hashHex) return false
    const expected = Buffer.from(hashHex, 'hex')
    const actual = scryptSync(passcode, salt, 64)
    if (expected.length !== actual.length) return false
    return timingSafeEqual(expected, actual)
  }

  hasVaultPasscode(): boolean {
    const row = this.db
      .prepare("SELECT value FROM app_settings WHERE key = 'hidden_vault_passcode'")
      .get() as { value: string } | undefined
    return Boolean(row?.value)
  }

  setupVaultPasscode(passcode: string): LibrarySnapshotDTO {
    const normalized = passcode.trim()
    if (normalized.length < 4) {
      throw new Error('Passcode must be at least 4 characters.')
    }
    if (this.hasVaultPasscode()) {
      throw new Error('Passcode is already set.')
    }
    const now = new Date().toISOString()
    const hashed = this.hashPasscode(normalized)
    this.db
      .prepare(
        `
        INSERT INTO app_settings (key, value, updated_at)
        VALUES ('hidden_vault_passcode', ?, ?)
      `
      )
      .run(hashed, now)
    this.vaultUnlocked = true
    return this.getSnapshot(true)
  }

  verifyVaultPasscode(passcode: string): boolean {
    const row = this.db
      .prepare("SELECT value FROM app_settings WHERE key = 'hidden_vault_passcode'")
      .get() as { value: string } | undefined
    if (!row?.value) return false
    return this.verifyPasscodeHash(passcode.trim(), row.value)
  }

  changeVaultPasscode(currentPasscode: string, newPasscode: string): void {
    if (!this.verifyVaultPasscode(currentPasscode)) {
      throw new Error('Current passcode is incorrect.')
    }
    const normalized = newPasscode.trim()
    if (normalized.length < 4) {
      throw new Error('New passcode must be at least 4 characters.')
    }
    const now = new Date().toISOString()
    const hashed = this.hashPasscode(normalized)
    this.db
      .prepare(
        "UPDATE app_settings SET value = ?, updated_at = ? WHERE key = 'hidden_vault_passcode'"
      )
      .run(hashed, now)
  }

  setPhotosHidden(
    photoIds: string[],
    isHidden: boolean,
    includeHiddenInSnapshot = this.vaultUnlocked
  ): LibrarySnapshotDTO {
    const uniqueIds = Array.from(new Set(photoIds.filter((id) => typeof id === 'string' && id)))
    if (uniqueIds.length === 0) {
      throw new Error('Select at least one photo or video.')
    }

    const now = new Date().toISOString()
    this.runInTransaction(() => {
      const stmt = isHidden
        ? this.db.prepare(
            'UPDATE photos SET is_hidden = 1, is_trashed = 0, trashed_at = NULL, updated_at = ? WHERE id = ?'
          )
        : this.db.prepare('UPDATE photos SET is_hidden = 0, updated_at = ? WHERE id = ?')

      for (const id of uniqueIds) {
        stmt.run(now, id)
      }
      this.reconcileDuplicates()
    })

    return this.getSnapshot(includeHiddenInSnapshot)
  }
}
