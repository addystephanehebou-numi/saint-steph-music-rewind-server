// The admin API's shapes. Shared with the frontend: keep both copies identical (a server test checks).
import type {
  CardType,
  Hairstyle,
  Position,
  SkinTone,
  ZodiacSign,
} from './rewind.constants.js';
import type { UploadType } from './rewind.types.js';

export const GENDERS = ['male', 'female'] as const;
export const ROLES = ['artist', 'producer', 'songwriter'] as const;

/** Longest text each field takes. Ones the cards fit by shrinking are in LIMITS; these keep the rest sane. */
export const ADMIN_LIMITS = {
  name: 40,
  headline: 60,
  heroLabel: 40,
  heroValue: 12,
  shortText: 30,
  statsNote: 90,
  build: 30,
  height: 8,
  signature: 24,
  signDescription: 24,
  demoTitle: 40,
  demoNote: 80,
} as const;

/** A file as admin sees it: enough to show and replace it. The URL is signed and short-lived. */
export interface AdminFile {
  id: string;
  name: string;
  type: UploadType;
  size: number;
  url: string;
}

export interface AdminDemo {
  fileId: string;
  title: string;
  rank: number;
  note: string | null;
  duration: number;
}

/** POST /api/admin/rewinds and the body of PATCH (where every section, and every field in it, is optional). */
export interface AdminRewindInput {
  artist: {
    name: string;
    gender: (typeof GENDERS)[number];
    role: (typeof ROLES)[number];
    hairstyle: Hairstyle;
    skinTone: SkinTone;
  };
  headline: string;
  coverFileId: string | null;
  stats: {
    heroLabel: string | null;
    heroValue: string | null;
    firstDay: string | null;
    mood: string | null;
    key: string | null;
    tempoStart: number | null;
    tempoEnd: number | null;
    busiestMonth: string | null;
    firstRecordTitle: string | null;
    note: string | null;
  };
  identity: {
    overall: number;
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
    momentCaption: string | null;
    momentFileId: string | null;
  };
  nextChapter: string;
  videoFileId: string | null;
  /** When sent, replaces the whole list. Ranks are 1 to n. */
  demos: AdminDemo[];
}

export type AdminRewindPatch = {
  [K in keyof AdminRewindInput]?: AdminRewindInput[K] extends
    | unknown[]
    | string
    | null
    ? AdminRewindInput[K]
    : Partial<AdminRewindInput[K]>;
};

/** GET /api/admin/rewinds/:id: the form's contents, plus the files to preview. */
export interface AdminRewind extends AdminRewindInput {
  id: string;
  link: string;
  files: Record<string, AdminFile>;
}

/** One row of GET /api/admin/rewinds. */
export interface AdminListItem {
  id: string;
  name: string;
  link: string;
  /** Empty means Ready. */
  missing: string[];
  opened: number;
  furthestCard: CardType | null;
  finished: boolean;
  updatedAt: string;
}
