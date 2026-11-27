import { mkdirSync } from 'node:fs'
import { dirname } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import type { ImportedMediaInput } from '../services/mediaImporter'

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
}

export interface AddToAlbumResultDTO {
  albumId: string
  albumName: string
  addedCount: number
  alreadyInAlbumCount: number
  snapshot: LibrarySnapshotDTO
}

export interface ImportMediaResultDTO {
  canceled: boolean
  importedCount: number
  skippedCount: number
  snapshot: LibrarySnapshotDTO
}

export interface CreateAlbumInput {
  name: string
  coverPhotoId?: string | null
  photoIds?: string[]
}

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

      CREATE INDEX IF NOT EXISTS idx_photo_albums_album_id ON photo_albums(album_id);
      CREATE INDEX IF NOT EXISTS idx_photos_trashed ON photos(is_trashed);
      CREATE INDEX IF NOT EXISTS idx_photos_file_path ON photos(file_path);
    `)

    const albumCols = this.db.prepare('PRAGMA table_info(albums)').all() as Array<{ name: string }>
    if (!albumCols.some((col) => col.name === 'is_pinned')) {
      this.db.exec('ALTER TABLE albums ADD COLUMN is_pinned INTEGER NOT NULL DEFAULT 0;')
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

  importMediaFiles(
    items: ImportedMediaInput[],
    targetAlbumId?: string
  ): Omit<ImportMediaResultDTO, 'canceled'> {
    if (items.length === 0) {
      return {
        importedCount: 0,
        skippedCount: 0,
        snapshot: this.getSnapshot()
      }
    }

    const now = new Date().toISOString()
    let importedCount = 0
    let skippedCount = 0

    this.runInTransaction(() => {
      const checkExistingPath = this.db.prepare(
        'SELECT id FROM photos WHERE lower(file_path) = lower(?)'
      )
      const checkDuplicateMedia = this.db.prepare(
        'SELECT id FROM photos WHERE lower(filename) = lower(?) AND file_size_bytes = ? AND is_trashed = 0'
      )
      const insertPhoto = this.db.prepare(`
        INSERT INTO photos (
          id, filename, title, caption, asset_key, media_type, file_type,
          captured_at, captured_date_label, captured_time_label, dimensions,
          file_size_bytes, file_size_label, is_favorite, is_featured_of_day,
          is_recently_added, is_duplicate, is_trashed, trashed_at,
          location_name, file_path, camera, duration_label, created_at, updated_at
        ) VALUES (?, ?, ?, '', '', ?, ?, ?, ?, ?, ?, ?, ?, 0, 0, 1, ?, 0, NULL, NULL, ?, NULL, NULL, ?, ?)
      `)
      const insertAlbumLink = this.db.prepare(
        'INSERT OR IGNORE INTO photo_albums (photo_id, album_id, created_at) VALUES (?, ?, ?)'
      )

      const linkedIds: string[] = []

      for (const item of items) {
        const existing = checkExistingPath.get(item.filePath) as { id: string } | undefined
        if (existing) {
          skippedCount += 1
          if (targetAlbumId) {
            linkedIds.push(existing.id)
          }
          continue
        }

        const possibleDup = checkDuplicateMedia.get(item.filename, item.fileSizeBytes)
        const id = `media-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`

        insertPhoto.run(
          id,
          item.filename,
          item.title,
          item.mediaType,
          item.fileType,
          item.capturedAt,
          item.capturedDateLabel,
          item.capturedTimeLabel,
          item.dimensions,
          item.fileSizeBytes,
          item.fileSizeLabel,
          possibleDup ? 1 : 0,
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
    })

    return {
      importedCount,
      skippedCount,
      snapshot: this.getSnapshot()
    }
  }

  getSnapshot(): LibrarySnapshotDTO {
    const links = this.db
      .prepare('SELECT photo_id, album_id, created_at FROM photo_albums ORDER BY created_at ASC')
      .all() as Array<{ photo_id: string; album_id: string; created_at: string }>

    const photoToAlbums = new Map<string, string[]>()
    for (const link of links) {
      const existing = photoToAlbums.get(link.photo_id) ?? []
      existing.push(link.album_id)
      photoToAlbums.set(link.photo_id, existing)
    }

    const photoRows = this.db
      .prepare('SELECT * FROM photos ORDER BY captured_at DESC')
      .all() as Array<Record<string, unknown>>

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
          a.is_pinned,
          a.created_at,
          a.updated_at,
          COUNT(CASE WHEN p.id IS NOT NULL AND p.is_trashed = 0 AND p.is_duplicate = 0 THEN 1 END) AS photo_count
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

    return { photos, albums, photoAlbums }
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

    this.runInTransaction(() => {
      this.db
        .prepare(
          'INSERT INTO albums (id, name, cover_photo_id, created_at, updated_at) VALUES (?, ?, ?, ?, ?)'
        )
        .run(albumId, trimmedName, validCoverPhotoId, now, now)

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

  movePhotosToTrash(photoIds: string[]): LibrarySnapshotDTO {
    const uniqueIds = Array.from(new Set(photoIds.filter((id) => typeof id === 'string' && id)))
    if (uniqueIds.length === 0) {
      throw new Error('Select at least one photo to move to Trash.')
    }

    const now = new Date().toISOString()
    this.runInTransaction(() => {
      const stmt = this.db.prepare(
        'UPDATE photos SET is_trashed = 1, trashed_at = ?, updated_at = ? WHERE id = ?'
      )
      for (const id of uniqueIds) {
        stmt.run(now, now, id)
      }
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
}
