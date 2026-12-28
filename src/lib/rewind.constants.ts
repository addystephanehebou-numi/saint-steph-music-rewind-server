// Fixed values shared by the API, admin and cards.
export const HAIRSTYLES = {
  waves: "Waves + fade",
  twists: "Sponge twists",
  cornrows: "Cornrows",
  locs: "Locs",
  taper: "Curly taper",
  crop: "Straight crop",
  afro: "Afro",
  puffs: "Two puffs",
  braids: "Box braids",
  bob: "Curly bob",
  silk: "Silk press",
  lwaves: "Loose waves",
} as const;
export type Hairstyle = keyof typeof HAIRSTYLES;

export const SKIN_TONES = {
  tone1: { skin: '#3D2419', shade: '#30190F' },
  tone2: { skin: '#56331F', shade: '#442313' },
  tone3: { skin: '#74462B', shade: '#5B311B' },
  tone4: { skin: '#8F5A38', shade: '#713F23' },
  tone5: { skin: '#AC7550', shade: '#885232' },
  tone6: { skin: '#C6946B', shade: '#9C6843' },
  tone7: { skin: '#DDB48E', shade: '#AF7F59' },
  tone8: { skin: '#F0D3B8', shade: '#BE9474' },
} as const;
export type SkinTone = keyof typeof SKIN_TONES;

export const ZODIAC_SIGNS = [
  'aries', 'taurus', 'gemini', 'cancer', 'leo', 'virgo',
  'libra', 'scorpio', 'sagittarius', 'capricorn', 'aquarius', 'pisces',
] as const;
export type ZodiacSign = (typeof ZODIAC_SIGNS)[number];

export const POSITIONS = ['PG', 'SG', 'SF', 'PF', 'C'] as const;
export type Position = (typeof POSITIONS)[number];

export const BUILDS = [
  'Floor General', 'Clutch Finisher', 'Dimer', '2-Way Slasher', 'Catch-and-Shoot Sharpshooter',
  'All-Around Triple Threat', 'Turbo Burner', 'Accelerator',
] as const;

// Order matters: index 0 is attribute1Rating, index 4 is attribute5Rating. Same score, two names.
export const ATTRIBUTES = [
  { build: 'Studio General', zodiac: 'Vibe Anchor' },
  { build: 'Record Finishing', zodiac: 'Record Patience' },
  { build: 'Demo Kickstarter', zodiac: 'Intuitive Spark' },
  { build: 'Talent Assists', zodiac: 'Muse Magnetism' },
  { build: 'Turbo Stamina', zodiac: 'Passionate Devotion' },
] as const;

export const HEADLINES = [
  'The year we got to explore your sound',
  'We locked tf in',
  "We're just getting started",
] as const;

export const CARDS = ['cover', 'stats', 'demos', 'identity', 'favorites', 'next_chapter', 'video'] as const;
export type CardType = (typeof CARDS)[number];

export const EVENT_TYPES = ['opened', 'card_seen', 'finished'] as const;
export type EventType = (typeof EVENT_TYPES)[number];

export const LIMITS = {
  overallMin: 92, attributeMin: 88, ratingMax: 99,
  demosMax: 8, clipSecondsMax: 60,
  favoriteLyric: 60, favoriteCreativeMoment: 50, funnyMoment: 50, photoCaption: 25, nextChapterCTA: 70,
} as const;

/** Bar fill from 0 to 1. Starts at 70 so an 88 still looks strong and scores still differ. */
export const barFill = (rating: number) => Math.min(1, Math.max(0, (rating - 70) / 29));
