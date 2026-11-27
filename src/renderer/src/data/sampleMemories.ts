import goldenCoastImg from '@/assets/samples/golden-coast.jpg'
import sundayCoffeeImg from '@/assets/samples/sunday-coffee.jpg'
import amalfiTerraceImg from '@/assets/samples/amalfi-terrace.jpg'
import kyotoLanternsImg from '@/assets/samples/kyoto-lanterns.svg'
import autumnCabinImg from '@/assets/samples/autumn-cabin.svg'
import meadowPicnicImg from '@/assets/samples/meadow-picnic.svg'
import botanicalGlasshouseImg from '@/assets/samples/botanical-glasshouse.svg'
import fireplaceEveningImg from '@/assets/samples/fireplace-evening.svg'
import type { AlbumItem, MemoryItem, NotificationItem } from '@/types/memory'

export const SAMPLE_ALBUMS: AlbumItem[] = [
  {
    id: 'album-coastal',
    name: 'Golden Hour Coast',
    description: 'Cliffside walks, salt air, and late-afternoon Pacific light.',
    coverSrc: goldenCoastImg,
    photoCount: 3,
    dateRange: 'Oct 2026',
    accentTone: '#c96a4b'
  },
  {
    id: 'album-mornings',
    name: 'Slow Sunday Mornings',
    description: 'Warm pastries, ceramic mugs, and quiet sunlight indoors.',
    coverSrc: sundayCoffeeImg,
    photoCount: 2,
    dateRange: 'Nov 2026',
    accentTone: '#c76d7e'
  },
  {
    id: 'album-amalfi',
    name: 'Amalfi & Kyoto Notes',
    description: 'Terracotta terraces, citrus groves, and lantern-lit alleys.',
    coverSrc: amalfiTerraceImg,
    photoCount: 3,
    dateRange: 'Sep 2026',
    accentTone: '#d4845a'
  },
  {
    id: 'album-autumn',
    name: 'Autumn Sanctuary',
    description: 'Alpine mornings, wildflower picnics, and hearthside evenings.',
    coverSrc: autumnCabinImg,
    photoCount: 2,
    dateRange: 'Aug 2026',
    accentTone: '#a56752'
  }
]

export const SAMPLE_MEMORIES: MemoryItem[] = [
  {
    id: 'mem-01',
    filename: 'IMG_4821_BigSur_Sunset.jpg',
    title: 'Big Sur Cliffside at Dusk',
    caption:
      'We paused halfway down the ridge just as the fog rolled beneath the peach horizon. Everything went quiet except the surf below.',
    src: goldenCoastImg,
    mediaType: 'photo',
    fileType: 'JPEG Image',
    capturedAt: '2026-10-18T18:14:00',
    capturedDateLabel: 'October 18, 2026',
    capturedTimeLabel: '6:14 PM',
    dimensions: '4032 × 3024',
    fileSizeBytes: 4_820_000,
    fileSizeLabel: '4.8 MB',
    albumId: 'album-coastal',
    albumName: 'Golden Hour Coast',
    isFavorite: true,
    isFeaturedOfDay: true,
    isRecentlyAdded: true,
    locationName: 'Big Sur, California',
    filePath: '~/Pictures/Our Memories/Sample/2026/Oct/IMG_4821_BigSur_Sunset.jpg',
    camera: 'Fujifilm X100VI · 23mm f/2'
  },
  {
    id: 'mem-02',
    filename: 'IMG_5104_Sunday_Latte.jpg',
    title: 'Linen & Morning Espresso',
    caption:
      'Two oat lattes and still-warm croissants by the corner window before the street woke up.',
    src: sundayCoffeeImg,
    mediaType: 'photo',
    fileType: 'JPEG Image',
    capturedAt: '2026-11-15T09:32:00',
    capturedDateLabel: 'November 15, 2026',
    capturedTimeLabel: '9:32 AM',
    dimensions: '3840 × 2880',
    fileSizeBytes: 3_640_000,
    fileSizeLabel: '3.6 MB',
    albumId: 'album-mornings',
    albumName: 'Slow Sunday Mornings',
    isFavorite: true,
    isRecentlyAdded: true,
    locationName: 'San Francisco, CA',
    filePath: '~/Pictures/Our Memories/Sample/2026/Nov/IMG_5104_Sunday_Latte.jpg',
    camera: 'Leica Q3 · 28mm f/1.7'
  },
  {
    id: 'mem-03',
    filename: 'IMG_3912_Amalfi_Lemons.jpg',
    title: 'Lemon Terrace Over the Sea',
    caption:
      'Terracotta pots warmed by four-o-clock sun, with citrus scent drifting across the stone railing.',
    src: amalfiTerraceImg,
    mediaType: 'photo',
    fileType: 'JPEG Image',
    capturedAt: '2026-09-22T16:45:00',
    capturedDateLabel: 'September 22, 2026',
    capturedTimeLabel: '4:45 PM',
    dimensions: '4608 × 3456',
    fileSizeBytes: 5_410_000,
    fileSizeLabel: '5.4 MB',
    albumId: 'album-amalfi',
    albumName: 'Amalfi & Kyoto Notes',
    isFavorite: true,
    isRecentlyAdded: false,
    locationName: 'Ravello, Italy',
    filePath: '~/Pictures/Our Memories/Sample/2026/Sep/IMG_3912_Amalfi_Lemons.jpg',
    camera: 'Sony A7C II · 35mm f/1.8'
  },
  {
    id: 'mem-04',
    filename: 'MVI_3884_Kyoto_Lanterns.mov',
    title: 'Lantern Walk After Rain',
    caption:
      'Paper lanterns flickering along wet cobblestones in Gion while evening bells echoed down the lane.',
    src: kyotoLanternsImg,
    mediaType: 'video',
    fileType: 'MOV Video (Sample)',
    capturedAt: '2026-09-09T19:28:00',
    capturedDateLabel: 'September 9, 2026',
    capturedTimeLabel: '7:28 PM',
    dimensions: '3840 × 2160',
    fileSizeBytes: 42_500_000,
    fileSizeLabel: '42.5 MB',
    albumId: 'album-amalfi',
    albumName: 'Amalfi & Kyoto Notes',
    isFavorite: false,
    isRecentlyAdded: true,
    locationName: 'Kyoto, Japan',
    filePath: '~/Pictures/Our Memories/Sample/2026/Sep/MVI_3884_Kyoto_Lanterns.mov',
    camera: 'iPhone 16 Pro · 4K 24fps',
    durationLabel: '0:24'
  },
  {
    id: 'mem-05',
    filename: 'IMG_3408_Alpine_Cabin.png',
    title: 'Misty Larch Cabin Morning',
    caption: 'Waking up to woodsmoke and amber larch trees tucked beneath the ridge mist.',
    src: autumnCabinImg,
    mediaType: 'photo',
    fileType: 'PNG Illustration (Sample)',
    capturedAt: '2026-08-29T07:50:00',
    capturedDateLabel: 'August 29, 2026',
    capturedTimeLabel: '7:50 AM',
    dimensions: '3600 × 2700',
    fileSizeBytes: 6_180_000,
    fileSizeLabel: '6.2 MB',
    albumId: 'album-autumn',
    albumName: 'Autumn Sanctuary',
    isFavorite: false,
    isRecentlyAdded: false,
    locationName: 'Dolomites, Italy',
    filePath: '~/Pictures/Our Memories/Sample/2026/Aug/IMG_3408_Alpine_Cabin.png',
    camera: 'Fujifilm X100VI · 23mm f/2'
  },
  {
    id: 'mem-06',
    filename: 'IMG_4210_Wildflower_Picnic.png',
    title: 'Wildflowers & Film Roll #12',
    caption:
      'Spread the linen blanket before sunset with an extra roll of Portra 400 and ripe figs.',
    src: meadowPicnicImg,
    mediaType: 'photo',
    fileType: 'PNG Illustration (Sample)',
    capturedAt: '2026-10-04T17:38:00',
    capturedDateLabel: 'October 4, 2026',
    capturedTimeLabel: '5:38 PM',
    dimensions: '4000 × 3000',
    fileSizeBytes: 4_120_000,
    fileSizeLabel: '4.1 MB',
    albumId: 'album-coastal',
    albumName: 'Golden Hour Coast',
    isFavorite: true,
    isRecentlyAdded: true,
    locationName: 'Point Reyes, CA',
    filePath: '~/Pictures/Our Memories/Sample/2026/Oct/IMG_4210_Wildflower_Picnic.png',
    camera: 'Contax T2 · 38mm'
  },
  {
    id: 'mem-07',
    filename: 'IMG_5019_Glasshouse_Light.png',
    title: 'Conservatory Afternoon Sun',
    caption:
      'Warm glasshouse air filled with camellias and long diagonal shadows across terracotta.',
    src: botanicalGlasshouseImg,
    mediaType: 'photo',
    fileType: 'PNG Illustration (Sample)',
    capturedAt: '2026-11-02T14:15:00',
    capturedDateLabel: 'November 2, 2026',
    capturedTimeLabel: '2:15 PM',
    dimensions: '3600 × 2700',
    fileSizeBytes: 3_950_000,
    fileSizeLabel: '3.9 MB',
    albumId: 'album-mornings',
    albumName: 'Slow Sunday Mornings',
    isFavorite: false,
    isRecentlyAdded: true,
    locationName: 'Golden Gate Park',
    filePath: '~/Pictures/Our Memories/Sample/2026/Nov/IMG_5019_Glasshouse_Light.png',
    camera: 'Leica Q3 · 28mm f/2'
  },
  {
    id: 'mem-08',
    filename: 'MVI_5180_Hearth_Vinyl.mp4',
    title: 'Fireplace & Evening Vinyl',
    caption:
      'Crackling cedar logs, beeswax candles, and our favorite Sunday acoustic record spinning.',
    src: fireplaceEveningImg,
    mediaType: 'video',
    fileType: 'MP4 Video (Sample)',
    capturedAt: '2026-11-20T21:10:00',
    capturedDateLabel: 'November 20, 2026',
    capturedTimeLabel: '9:10 PM',
    dimensions: '3840 × 2160',
    fileSizeBytes: 28_700_000,
    fileSizeLabel: '28.7 MB',
    albumId: 'album-autumn',
    albumName: 'Autumn Sanctuary',
    isFavorite: true,
    isRecentlyAdded: true,
    locationName: 'Home Studio',
    filePath: '~/Pictures/Our Memories/Sample/2026/Nov/MVI_5180_Hearth_Vinyl.mp4',
    camera: 'iPhone 16 Pro · 4K 30fps',
    durationLabel: '0:18'
  },
  {
    id: 'mem-09',
    filename: 'IMG_4821_BigSur_Copy.jpg',
    title: 'Big Sur Cliffside (Export Copy)',
    caption: 'High-resolution export copy matching the Big Sur sunset ridge capture.',
    src: goldenCoastImg,
    mediaType: 'photo',
    fileType: 'JPEG Image',
    capturedAt: '2026-10-18T18:14:05',
    capturedDateLabel: 'October 18, 2026',
    capturedTimeLabel: '6:14 PM',
    dimensions: '4032 × 3024',
    fileSizeBytes: 4_790_000,
    fileSizeLabel: '4.8 MB',
    albumId: 'album-coastal',
    albumName: 'Golden Hour Coast',
    isFavorite: false,
    isDuplicate: true,
    locationName: 'Big Sur, California',
    filePath: '~/Pictures/Our Memories/Sample/Exports/IMG_4821_BigSur_Copy.jpg',
    camera: 'Fujifilm X100VI · 23mm f/2'
  },
  {
    id: 'mem-10',
    filename: 'IMG_3905_Terrace_Test.jpg',
    title: 'Terrace Exposure Test',
    caption: 'Test frame taken before adjusting highlights on the Amalfi terrace.',
    src: amalfiTerraceImg,
    mediaType: 'photo',
    fileType: 'JPEG Image',
    capturedAt: '2026-09-22T16:40:00',
    capturedDateLabel: 'September 22, 2026',
    capturedTimeLabel: '4:40 PM',
    dimensions: '4608 × 3456',
    fileSizeBytes: 5_100_000,
    fileSizeLabel: '5.1 MB',
    albumId: 'album-amalfi',
    albumName: 'Amalfi & Kyoto Notes',
    isFavorite: false,
    isTrashed: true,
    locationName: 'Ravello, Italy',
    filePath: '~/Pictures/Our Memories/Sample/Trash/IMG_3905_Terrace_Test.jpg',
    camera: 'Sony A7C II · 35mm f/1.8'
  }
]

export const SAMPLE_NOTIFICATIONS: NotificationItem[] = [
  {
    id: 'notif-1',
    title: 'Memory of the Day',
    description: '“Big Sur Cliffside at Dusk” is featured from your sample collection.',
    timeAgo: 'Just now',
    unread: true
  },
  {
    id: 'notif-2',
    title: 'Duplicate candidate spotted',
    description: '1 potential matching frame found in Golden Hour Coast.',
    timeAgo: '2h ago',
    unread: true
  },
  {
    id: 'notif-3',
    title: 'Sample preview mode',
    description:
      'Displaying curated sample memories. Local disk import will connect in a later step.',
    timeAgo: 'Today',
    unread: false
  }
]
