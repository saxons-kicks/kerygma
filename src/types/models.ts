export type SermonStatus = 'idea' | 'draft' | 'ready';

export type BlockType =
  | 'opening'
  | 'verse'
  | 'point'
  | 'quote'
  | 'illustration'
  | 'application'
  | 'appeal'
  | 'note';

export interface SermonBlock {
  id: string;
  type: BlockType;
  title: string;
  content: string;
  reference?: string;
  author?: string;
  generateSlide: boolean;
  order: number;
  estimatedSeconds?: number;
}

export type SlideLayout =
  | 'cover'
  | 'title_body'
  | 'verse'
  | 'quote'
  | 'bullets'
  | 'image_full'
  | 'appeal'
  | 'freeform';

export interface SlideElement {
  id: string;
  kind: 'text' | 'image';
  /** Coordinates in percentage (0..100) relative to 16:9 canvas */
  x: number;
  y: number;
  w: number;
  h: number;
  text?: string;
  fontSize?: number; // px on 1920x1080 canvas
  fontWeight?: 'normal' | 'bold';
  fontStyle?: 'normal' | 'italic';
  align?: 'left' | 'center' | 'right';
  color?: string;
  imageDataUrl?: string;
}

export interface Slide {
  id: string;
  blockId?: string;
  layout: SlideLayout;
  title: string;
  subtitle?: string;
  body: string;
  footer?: string;
  speakerNotes?: string;
  backgroundColor?: string;
  backgroundImage?: string;
  imageDataUrl?: string;
  elements?: SlideElement[];
}

export interface SermonVersion {
  id: string;
  label: string;
  notes?: string;
  createdAt: string;
  themeId: string;
  blocksSnapshot: SermonBlock[];
  slidesSnapshot: Slide[];
}

export interface Sermon {
  id: string;
  title: string;
  subtitle?: string;
  status: SermonStatus;
  mainScripture?: string;
  tags: string[];
  seriesId?: string;
  seriesOrder?: number;
  themeId: string;
  authorName: string;
  targetDurationMin: number;
  blocks: SermonBlock[];
  slides: Slide[];
  versions: SermonVersion[];
  activeVersionLabel?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Series {
  id: string;
  title: string;
  description?: string;
  themeTag?: string;
  color: string;
  createdAt: string;
  updatedAt: string;
}

export type ChurchPresetContext = 'iasd' | 'general';

export interface Church {
  id: string;
  name: string;
  city?: string;
  district?: string;
  audienceProfile?: string;
  notes?: string;
  presetContext: ChurchPresetContext;
  createdAt: string;
  updatedAt: string;
}

export interface PreachingLog {
  id: string;
  sermonId: string;
  sermonTitleSnapshot: string;
  versionLabel?: string;
  churchId: string;
  preachedAt: string; // YYYY-MM-DD
  occasion: string;
  durationMinutes?: number;
  postNotes?: string;
  createdAt: string;
}

export type ResourceType = 'quote' | 'illustration' | 'reference';

export interface ResourceItem {
  id: string;
  type: ResourceType;
  title: string;
  content: string;
  source?: string;
  tags: string[];
  createdAt: string;
  updatedAt: string;
}

export interface SlideTheme {
  id: string;
  name: string;
  description: string;
  bgColor: string;
  bgGradientEnd?: string;
  surfaceColor: string;
  titleColor: string;
  bodyColor: string;
  accentColor: string;
  mutedColor: string;
  fontHeading: string;
  fontBody: string;
  isDark: boolean;
}

export interface BibleBook {
  id: number;
  code: string;
  name: string;
  abbrev: string;
  chapters: string[][];
}

export interface BibleDataset {
  id: string;
  name: string;
  abbrev: string;
  language: string;
  license: string;
  books: BibleBook[];
}

export interface AppSettings {
  id: string; // singleton 'default'
  locale: 'pt-BR';
  uiTheme?: 'dark' | 'light';
  preacherName: string;
  defaultContext: ChurchPresetContext;
  wordsPerMinute: number;
  defaultThemeId: string;
  activeBibleId: string;
  occasions: string[];
}

export interface KerygmaBundle {
  format: 'kerygma-sermon-v1';
  exportedAt: string;
  sermon: Sermon;
  seriesTitle?: string;
}

export interface KerygmaFullBackup {
  format: 'kerygma-backup-v1';
  exportedAt: string;
  sermons: Sermon[];
  series: Series[];
  churches: Church[];
  preachingLogs: PreachingLog[];
  resources: ResourceItem[];
  settings?: AppSettings;
}
