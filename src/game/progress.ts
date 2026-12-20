export type LevelNumber = 1 | 2 | 3 | 4;

export type MedalTier = 'none' | 'bronze' | 'silver' | 'gold';

export type VisorColorId = 'cyan' | 'lime' | 'gold' | 'magenta' | 'aurora';

export interface MedalThresholds {
  gold: number;
  silver: number;
  bronze: number;
}

export interface LevelMeta {
  levelNumber: LevelNumber;
  id: string;
  title: string;
  subtitle: string;
  icon: string;
  modeLabel: string;
  totalStars: number;
  medals: MedalThresholds;
}

export interface VisorColorDef {
  id: VisorColorId;
  name: string;
  starsRequired: number;
  primary: string;
  accent: string;
  glowRgba: string;
  borderRgba: string;
  swatchCss: string;
  isAurora?: boolean;
}

export interface LevelProgressRecord {
  completed: boolean;
  bestTime: number | null;
  bestStars: number;
  bestMedal: MedalTier;
}

export interface GameProgressState {
  highestUnlockedLevel: LevelNumber;
  selectedLevelNumber: LevelNumber;
  selectedVisorId: VisorColorId;
  bossTrophyEarned: boolean;
  levels: Record<LevelNumber, LevelProgressRecord>;
}

export interface LevelWinSummary {
  progress: GameProgressState;
  isNewBestTime: boolean;
  medal: MedalTier;
  medalUpgraded: boolean;
  newlyUnlockedLevel: LevelNumber | null;
  newlyUnlockedVisors: VisorColorDef[];
  bossTrophyAwardedNow: boolean;
  totalStars: number;
}

const PROGRESS_STORAGE_KEY = 'moon_dash_progress_v2';
const LEGACY_LVL1_KEY = 'moon_dash_lvl1_best_v1';

export const LEVEL_METADATA: readonly LevelMeta[] = [
  {
    levelNumber: 1,
    id: 'level-1',
    title: 'Neon Crater Run',
    subtitle: 'Jump glowing craters, dodge laser gates & freeze chasing aliens!',
    icon: '🏃',
    modeLabel: 'ON-FOOT',
    totalStars: 20,
    medals: { gold: 45, silver: 65, bronze: 95 },
  },
  {
    levelNumber: 2,
    id: 'level-2',
    title: 'Rover Ridge',
    subtitle: 'Drift the Moon Rover over ramps, turbo pads & outrun alien drones!',
    icon: '🚙',
    modeLabel: 'MOON ROVER',
    totalStars: 20,
    medals: { gold: 42, silver: 62, bronze: 92 },
  },
  {
    levelNumber: 3,
    id: 'level-3',
    title: 'Crystal Laser Caves',
    subtitle: 'Sneak past spotlight aliens, crisscross lasers & jetpack up crystal shafts!',
    icon: '💎',
    modeLabel: 'STEALTH & CLIMB',
    totalStars: 20,
    medals: { gold: 56, silver: 82, bronze: 118 },
  },
  {
    levelNumber: 4,
    id: 'level-4',
    title: 'Mothership Escape',
    subtitle: 'Outrun & freeze-stun the Giant Alien Boss, then rover-sprint to the Launch Rocket!',
    icon: '👾',
    modeLabel: 'BOSS FINALE',
    totalStars: 20,
    medals: { gold: 66, silver: 96, bronze: 138 },
  },
] as const;

export const VISOR_COLORS: readonly VisorColorDef[] = [
  {
    id: 'cyan',
    name: 'Cyan Default',
    starsRequired: 0,
    primary: '#2cf4ff',
    accent: '#6efcff',
    glowRgba: 'rgba(44, 244, 255, 0.22)',
    borderRgba: 'rgba(44, 244, 255, 0.44)',
    swatchCss: 'linear-gradient(135deg, #2cf4ff, #1d8bff)',
  },
  {
    id: 'lime',
    name: 'Electric Lime',
    starsRequired: 10,
    primary: '#66ff44',
    accent: '#b4ff78',
    glowRgba: 'rgba(102, 255, 68, 0.24)',
    borderRgba: 'rgba(102, 255, 68, 0.48)',
    swatchCss: 'linear-gradient(135deg, #66ff44, #00d97e)',
  },
  {
    id: 'gold',
    name: 'Solar Gold',
    starsRequired: 25,
    primary: '#ffcf33',
    accent: '#fff08a',
    glowRgba: 'rgba(255, 207, 51, 0.24)',
    borderRgba: 'rgba(255, 207, 51, 0.5)',
    swatchCss: 'linear-gradient(135deg, #ffe259, #ff8c1a)',
  },
  {
    id: 'magenta',
    name: 'Hyper Magenta',
    starsRequired: 45,
    primary: '#ff3de8',
    accent: '#ff96f4',
    glowRgba: 'rgba(255, 61, 232, 0.24)',
    borderRgba: 'rgba(255, 61, 232, 0.5)',
    swatchCss: 'linear-gradient(135deg, #ff3de8, #9b4dff)',
  },
  {
    id: 'aurora',
    name: 'Cosmic Aurora',
    starsRequired: 65,
    primary: '#56ffd6',
    accent: '#ff69f0',
    glowRgba: 'rgba(120, 255, 214, 0.28)',
    borderRgba: 'rgba(120, 255, 214, 0.58)',
    swatchCss: 'linear-gradient(135deg, #2cf4ff, #66ff44, #ffcf33, #ff3de8)',
    isAurora: true,
  },
] as const;

const MEDAL_RANK: Record<MedalTier, number> = {
  none: 0,
  bronze: 1,
  silver: 2,
  gold: 3,
};

export function getLevelMeta(levelNumber: LevelNumber): LevelMeta {
  return LEVEL_METADATA[levelNumber - 1];
}

export function getVisorColor(id: VisorColorId): VisorColorDef {
  return VISOR_COLORS.find((v) => v.id === id) ?? VISOR_COLORS[0];
}

export function computeMedal(levelNumber: LevelNumber, timeSec: number): MedalTier {
  const { medals } = getLevelMeta(levelNumber);
  if (timeSec <= medals.gold) return 'gold';
  if (timeSec <= medals.silver) return 'silver';
  if (timeSec <= medals.bronze) return 'bronze';
  return 'none';
}

export function medalLabel(medal: MedalTier): string {
  switch (medal) {
    case 'gold':
      return '🥇 GOLD';
    case 'silver':
      return '🥈 SILVER';
    case 'bronze':
      return '🥉 BRONZE';
    default:
      return 'CLEAR';
  }
}

export function medalIcon(medal: MedalTier): string {
  switch (medal) {
    case 'gold':
      return '🥇';
    case 'silver':
      return '🥈';
    case 'bronze':
      return '🥉';
    default:
      return '☆';
  }
}

export function formatTime(seconds: number): string {
  const safe = Math.max(0, seconds);
  const mins = Math.floor(safe / 60);
  const secs = Math.floor(safe % 60);
  const tenths = Math.floor((safe * 10) % 10);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${tenths}`;
}

export function formatShortTarget(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

function createDefaultProgress(): GameProgressState {
  return {
    highestUnlockedLevel: 1,
    selectedLevelNumber: 1,
    selectedVisorId: 'cyan',
    bossTrophyEarned: false,
    levels: {
      1: { completed: false, bestTime: null, bestStars: 0, bestMedal: 'none' },
      2: { completed: false, bestTime: null, bestStars: 0, bestMedal: 'none' },
      3: { completed: false, bestTime: null, bestStars: 0, bestMedal: 'none' },
      4: { completed: false, bestTime: null, bestStars: 0, bestMedal: 'none' },
    },
  };
}

export function getTotalStars(state: GameProgressState): number {
  return (
    state.levels[1].bestStars +
    state.levels[2].bestStars +
    state.levels[3].bestStars +
    state.levels[4].bestStars
  );
}

export function getMaxPossibleStars(): number {
  return LEVEL_METADATA.reduce((acc, m) => acc + m.totalStars, 0);
}

export function isVisorUnlocked(visorId: VisorColorId, totalStars: number): boolean {
  const def = getVisorColor(visorId);
  return totalStars >= def.starsRequired;
}

export function loadProgress(): GameProgressState {
  const base = createDefaultProgress();
  try {
    const raw = window.localStorage.getItem(PROGRESS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<GameProgressState>;
      const highest = parsed.highestUnlockedLevel;
      if (highest === 1 || highest === 2 || highest === 3 || highest === 4) {
        base.highestUnlockedLevel = highest;
      }
      const selected = parsed.selectedLevelNumber;
      if (
        (selected === 1 || selected === 2 || selected === 3 || selected === 4) &&
        selected <= base.highestUnlockedLevel
      ) {
        base.selectedLevelNumber = selected;
      }
      if (parsed.bossTrophyEarned === true) {
        base.bossTrophyEarned = true;
      }
      if (parsed.levels) {
        for (const num of [1, 2, 3, 4] as LevelNumber[]) {
          const rec = parsed.levels[num];
          if (!rec) continue;
          base.levels[num] = {
            completed: Boolean(rec.completed),
            bestTime:
              typeof rec.bestTime === 'number' && Number.isFinite(rec.bestTime)
                ? rec.bestTime
                : null,
            bestStars:
              typeof rec.bestStars === 'number' && Number.isFinite(rec.bestStars)
                ? Math.max(0, Math.min(getLevelMeta(num).totalStars, Math.floor(rec.bestStars)))
                : 0,
            bestMedal:
              rec.bestMedal === 'gold' ||
              rec.bestMedal === 'silver' ||
              rec.bestMedal === 'bronze' ||
              rec.bestMedal === 'none'
                ? rec.bestMedal
                : 'none',
          };
        }
      }
      const totalStars = getTotalStars(base);
      if (
        parsed.selectedVisorId &&
        VISOR_COLORS.some((v) => v.id === parsed.selectedVisorId) &&
        isVisorUnlocked(parsed.selectedVisorId, totalStars)
      ) {
        base.selectedVisorId = parsed.selectedVisorId;
      }
      return base;
    }

    // Migrate legacy Level 1 record cleanly if present
    const legacyRaw = window.localStorage.getItem(LEGACY_LVL1_KEY);
    if (legacyRaw) {
      const legacy = JSON.parse(legacyRaw) as { bestTime?: number | null; bestStars?: number };
      if (typeof legacy.bestTime === 'number' && Number.isFinite(legacy.bestTime)) {
        base.levels[1].completed = true;
        base.levels[1].bestTime = legacy.bestTime;
        base.levels[1].bestStars = Math.max(0, Math.min(20, Math.floor(legacy.bestStars ?? 0)));
        base.levels[1].bestMedal = computeMedal(1, legacy.bestTime);
        base.highestUnlockedLevel = 2;
      }
    }
  } catch {
    // Ignore restricted storage environments
  }
  return base;
}

export function saveProgress(state: GameProgressState): void {
  try {
    window.localStorage.setItem(PROGRESS_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore restricted storage environments
  }
}

export function selectLevelInProgress(levelNumber: LevelNumber): GameProgressState {
  const state = loadProgress();
  if (levelNumber <= state.highestUnlockedLevel) {
    state.selectedLevelNumber = levelNumber;
    saveProgress(state);
  }
  return state;
}

export function selectVisorInProgress(visorId: VisorColorId): GameProgressState {
  const state = loadProgress();
  const totalStars = getTotalStars(state);
  if (isVisorUnlocked(visorId, totalStars)) {
    state.selectedVisorId = visorId;
    saveProgress(state);
  }
  return state;
}

export function recordLevelWin(
  levelNumber: LevelNumber,
  timeSec: number,
  stars: number,
): LevelWinSummary {
  const state = loadProgress();
  const prevStarsTotal = getTotalStars(state);
  const rec = state.levels[levelNumber];

  const isNewBestTime = rec.bestTime === null || timeSec < rec.bestTime;
  const medal = computeMedal(levelNumber, timeSec);
  const medalUpgraded = MEDAL_RANK[medal] > MEDAL_RANK[rec.bestMedal];

  rec.completed = true;
  if (isNewBestTime) {
    rec.bestTime = timeSec;
  }
  rec.bestStars = Math.max(rec.bestStars, Math.min(getLevelMeta(levelNumber).totalStars, stars));
  if (medalUpgraded) {
    rec.bestMedal = medal;
  }

  let newlyUnlockedLevel: LevelNumber | null = null;
  if (levelNumber < 4) {
    const nextLevel = (levelNumber + 1) as LevelNumber;
    if (nextLevel > state.highestUnlockedLevel) {
      state.highestUnlockedLevel = nextLevel;
      newlyUnlockedLevel = nextLevel;
    }
  }

  let bossTrophyAwardedNow = false;
  if (levelNumber === 4 && !state.bossTrophyEarned) {
    state.bossTrophyEarned = true;
    bossTrophyAwardedNow = true;
  }

  const nextStarsTotal = getTotalStars(state);
  const newlyUnlockedVisors = VISOR_COLORS.filter(
    (v) => v.starsRequired > prevStarsTotal && v.starsRequired <= nextStarsTotal,
  );

  saveProgress(state);

  return {
    progress: state,
    isNewBestTime,
    medal,
    medalUpgraded,
    newlyUnlockedLevel,
    newlyUnlockedVisors,
    bossTrophyAwardedNow,
    totalStars: nextStarsTotal,
  };
}

export function applyVisorThemeToDocument(visorId: VisorColorId): void {
  const def = getVisorColor(visorId);
  const root = document.documentElement;
  root.style.setProperty('--visor-primary', def.primary);
  root.style.setProperty('--visor-accent', def.accent);
  root.style.setProperty('--visor-glow', def.glowRgba);
  root.style.setProperty('--visor-border', def.borderRgba);
  document.body.classList.toggle('visor-aurora', Boolean(def.isAurora));
}
