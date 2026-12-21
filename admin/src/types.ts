export interface PlatformCopy {
  platform: string;
  title: string;
  body: string;
  tags: string[];
  tagsText: string;
}

export interface PublishData {
  platforms: PlatformCopy[];
  firstComment: string;
}

export interface EpisodePaths {
  script: string;
  visualScript: string;
  manifest: string;
  video?: string;
}

export type EpisodeStatus = 'rendered' | 'ready' | 'draft';

export interface Episode {
  id: string;
  account: string;
  accountName: string;
  episodeId: string;
  title: string;
  code: string;
  durationSec: number;
  fps: number;
  width: number;
  height: number;
  shotsCount: number;
  captionsCount: number;
  animeShots: number;
  infoShots: number;
  status: EpisodeStatus;
  hasVideo: boolean;
  videoUrl?: string;
  videoSize: number;
  coverUrl?: string;
  updatedAt: string;
  publish: PublishData;
  checklist: string[];
  cacheSegments: number;
  scriptMarkdown: string;
  paths: EpisodePaths;
}

export interface AccountCounts {
  episodes: number;
  rendered: number;
  copyItems: number;
  durationSec: number;
}

export interface Account {
  slug: string;
  name: string;
  typeName: string;
  tagline: string;
  audience: string;
  goal: string;
  platforms: string[];
  canvas: { width: number; height: number; fps: number };
  palette: Record<string, string | undefined>;
  fixedAssets: {
    character: { status: string; id: string; name: string; previewUrl?: string };
    tts: {
      status: string;
      provider: string;
      model: string;
      voiceId: string;
      name: string;
      speed: number;
    };
  };
  episodeIds: string[];
  counts: AccountCounts;
}

export interface DashboardStats {
  accounts: number;
  videos: number;
  rendered: number;
  platformCopies: number;
  firstComments: number;
  copyItems: number;
  totalDurationSec: number;
  totalVideoBytes: number;
}

export interface DashboardData {
  generatedAt: string;
  accounts: Account[];
  videos: Episode[];
  stats: DashboardStats;
}

export type RoutePath = '/overview' | '/accounts' | '/videos' | '/copy';

export interface RouteState {
  path: RoutePath;
  query: Record<string, string>;
}

export type DetailTab = 'preview' | 'copy' | 'script';

export interface OpenVideoOptions {
  tab?: DetailTab;
  platform?: string;
}
