import type { CardType, EventType, Hairstyle, Position, SkinTone, ZodiacSign } from './rewind.constants.js';

/** A file the browser can load now. URLs are pre-signed and expire; refetch the Rewind if one fails. */
export type MediaUrl = string;

/** GET /api/rewinds/:rewindId. The only artist data that ever reaches the public client. */
export interface RewindResponse {
  id: string;
  year: number;
  /** When the media URLs stop working, ISO 8601. */
  mediaExpiresAt: string;
  artist: { name: string; hairstyle: Hairstyle; skinTone: SkinTone };
  cover: { headline: string; photoUrl: MediaUrl | null };
  stats: {
    heroLabel: string | null;
    heroValue: string | null;
    /** YYYY-MM-DD. Format in UTC so it never shifts a day. */
    firstDay: string | null;
    mood: string | null;
    key: string | null;
    tempoStart: number | null;
    tempoEnd: number | null;
    busiestMonth: string | null;
    firstRecordTitle: string | null;
    note: string | null;
  };
  /** Sorted by rank. 1 is the favorite. One to eight. */
  demos: { id: string; title: string; rank: number; note: string | null; duration: number; url: MediaUrl }[];
  identity: {
    /** Show only the Zodiac: no picker, no Build, no switch between them. */
    zodiacOnly: boolean;
    overall: number;
    /** Same order as ATTRIBUTES. */
    attributes: [number, number, number, number, number];
    build: string;
    position: Position;
    height: string;
    signature: string;
    sun: { sign: ZodiacSign; description: string };
    moon: { sign: ZodiacSign; description: string };
    rising: { sign: ZodiacSign; description: string };
  };
  favorites: {
    lyric: string | null;
    creativeMoment: string | null;
    funnyMoment: string | null;
    moment: { caption: string | null; photoUrl: MediaUrl | null } | null;
  };
  nextChapter: string;
  video: { url: MediaUrl } | null;
}

/** POST /api/rewinds/:rewindId/events */
export type EventRequest =
  | { type: Extract<EventType, 'card_seen'>; cardType: CardType; sessionId: string }
  | { type: Exclude<EventType, 'card_seen'>; sessionId: string };

export const ALLOWED_UPLOADS = {
  'image/webp': 'webp', 'image/jpeg': 'jpg', 'audio/mp4': 'm4a', 'video/mp4': 'mp4',
} as const;
export type UploadType = keyof typeof ALLOWED_UPLOADS;

/** POST /api/admin/files/upload-url */
export interface UploadUrlRequest { name: string; type: UploadType; size: number }
export interface UploadUrlResponse { fileId: string; uploadUrl: string }
