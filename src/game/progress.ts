export type LevelNumber = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10;

export const ALL_LEVEL_NUMBERS: readonly LevelNumber[] = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10] as const;
export const MAX_LEVEL_NUMBER: LevelNumber = 10;

export type MedalTier = 'none' | 'bronze' | 'silver' | 'gold';

export type VisorColorId =
  | 'cyan'
  | 'lime'
  | 'gold'
  | 'magenta'
  | 'aurora'
  | 'nebula'
  | 'plasma'
  | 'starlight'
  | 'volcanic'
  | 'prism'
  | 'emperor';

export type UpgradeId = 'armor' | 'jetpackFuel' | 'speed';

export interface UpgradeState {
  armor: number; // 0..5
  jetpackFuel: number; // 0..5
  speed: number; // 0..5
}

export interface UpgradeDef {
  id: UpgradeId;
  name: string;
  icon: string;
  maxLevel: number;
  costs: readonly number[];
  shortDesc: string;
  statPreview: (level: number) => string;
}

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
  superTrophyEarned: boolean;
  coins: number;
  upgrades: UpgradeState;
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
  superTrophyAwardedNow: boolean;
  totalStars: number;
  bonusCoinsAwarded: number;
  firstClearBonus: number;
  medalCoinBonus: number;
}

const PROGRESS_STORAGE_KEY = 'moon_dash_progress_v2';
const LEGACY_LVL1_KEY = 'moon_dash_lvl1_best_v1';

export const UPGRADE_DEFS: readonly UpgradeDef[] = [
  {
    id: 'armor',
    name: 'Armor Plating',
    icon: '🛡️',
    maxLevel: 5,
    costs: [30, 60, 100, 150, 220],
    shortDesc: 'Rechargeable armor hits at run start & every checkpoint!',
    statPreview: (lv: number) => (lv === 0 ? '0 Armor Hits' : `${lv} Armor Hit${lv > 1 ? 's' : ''}`),
  },
  {
    id: 'jetpackFuel',
    name: 'Jetpack Fuel',
    icon: '🚀',
    maxLevel: 5,
    costs: [30, 60, 100, 150, 220],
    shortDesc: '+20% fuel tank & +15% faster recharge per level!',
    statPreview: (lv: number) => `+${lv * 20}% Tank · +${lv * 15}% Recharge`,
  },
  {
    id: 'speed',
    name: 'Turbo Thrusters',
    icon: '⚡',
    maxLevel: 5,
    costs: [30, 60, 100, 150, 220],
    shortDesc: '+7% on-foot sprint & +7% Moon Rover top speed/drift boost!',
    statPreview: (lv: number) => `+${lv * 7}% Foot & Rover Speed`,
  },
] as const;

export function getUpgradeDef(id: UpgradeId): UpgradeDef {
  return UPGRADE_DEFS.find((u) => u.id === id) ?? UPGRADE_DEFS[0];
}

export function getUpgradeCost(id: UpgradeId, currentLevel: number): number | null {
  const def = getUpgradeDef(id);
  if (currentLevel >= def.maxLevel) return null;
  return def.costs[currentLevel] ?? null;
}

export function getUpgradeModifiers(upgrades: UpgradeState): {
  armorCharges: number;
  jetpackCapacityMult: number;
  jetpackRegenMult: number;
  speedMult: number;
} {
  return {
    armorCharges: Math.max(0, Math.min(5, upgrades.armor)),
    jetpackCapacityMult: 1 + Math.max(0, Math.min(5, upgrades.jetpackFuel)) * 0.2,
    jetpackRegenMult: 1 + Math.max(0, Math.min(5, upgrades.jetpackFuel)) * 0.15,
    speedMult: 1 + Math.max(0, Math.min(5, upgrades.speed)) * 0.07,
  };
}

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
  {
    levelNumber: 5,
    id: 'level-5',
    title: 'Bouncy Bubble Speedway',
    subtitle: 'Spring bounce pads, Bouncy Jelly Aliens & mid-level Drift Moon Rover bubble canyon!',
    icon: '🫧',
    modeLabel: 'BUBBLE + ROVER',
    totalStars: 20,
    medals: { gold: 58, silver: 84, bronze: 120 },
  },
  {
    levelNumber: 6,
    id: 'level-6',
    title: 'Meteor Storm Highway',
    subtitle: 'Pure high-speed Rover race! Split lanes, smashable barricades & Meteor Drones!',
    icon: '☄️',
    modeLabel: 'ROVER RACE',
    totalStars: 20,
    medals: { gold: 48, silver: 72, bronze: 105 },
  },
  {
    levelNumber: 7,
    id: 'level-7',
    title: 'Warp Maze & Rover Gauntlet',
    subtitle: 'Color-coded Warp Portals, Laser Turrets, Invisibility Cloak & Rover Exit Bridge!',
    icon: '🌀',
    modeLabel: 'WARP + ROVER',
    totalStars: 20,
    medals: { gold: 66, silver: 96, bronze: 136 },
  },
  {
    levelNumber: 8,
    id: 'level-8',
    title: 'Lava Core Turbo Factory',
    subtitle: 'Turbo & hazard Conveyor Belts, pulsing Plasma Pools & a Lava Bridge Rover Drift Race!',
    icon: '🌋',
    modeLabel: 'CONVEYOR + ROVER',
    totalStars: 20,
    medals: { gold: 66, silver: 96, bronze: 136 },
  },
  {
    levelNumber: 9,
    id: 'level-9',
    title: 'Asteroid Sky-Bridge GP',
    subtitle: 'Flickering sky platforms, Warp Portals & an orbital aurora Drift Moon Rover Grand Prix!',
    icon: '🌌',
    modeLabel: 'SKY-BRIDGE GP',
    totalStars: 20,
    medals: { gold: 70, silver: 102, bronze: 144 },
  },
  {
    levelNumber: 10,
    id: 'level-10',
    title: 'Galaxy Emperor Finale',
    subtitle: 'Beat the Twin Mini-Bosses & outrun the Galaxy Emperor in Hyper-Rover to the Golden Rocket!',
    icon: '👑',
    modeLabel: 'EMPEROR FINALE',
    totalStars: 20,
    medals: { gold: 82, silver: 118, bronze: 165 },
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
  {
    id: 'nebula',
    name: 'Nebula Violet',
    starsRequired: 85,
    primary: '#b366ff',
    accent: '#e2b8ff',
    glowRgba: 'rgba(179, 102, 255, 0.28)',
    borderRgba: 'rgba(179, 102, 255, 0.55)',
    swatchCss: 'linear-gradient(135deg, #7c3aff, #e066ff)',
  },
  {
    id: 'plasma',
    name: 'Plasma Sunset',
    starsRequired: 105,
    primary: '#ff6b3d',
    accent: '#ffcf5c',
    glowRgba: 'rgba(255, 107, 61, 0.28)',
    borderRgba: 'rgba(255, 130, 72, 0.55)',
    swatchCss: 'linear-gradient(135deg, #ff416c, #ff8f26, #ffe066)',
  },
  {
    id: 'starlight',
    name: 'Hyper Starlight',
    starsRequired: 125,
    primary: '#99f7ff',
    accent: '#ffe88a',
    glowRgba: 'rgba(180, 245, 255, 0.34)',
    borderRgba: 'rgba(255, 236, 150, 0.62)',
    swatchCss: 'linear-gradient(135deg, #ffffff, #56f4ff, #ff70f0, #ffe055)',
    isAurora: true,
  },
  {
    id: 'volcanic',
    name: 'Volcanic Nova',
    starsRequired: 145,
    primary: '#ff5e2b',
    accent: '#ffd84d',
    glowRgba: 'rgba(255, 94, 43, 0.32)',
    borderRgba: 'rgba(255, 168, 52, 0.62)',
    swatchCss: 'linear-gradient(135deg, #ff2a6d, #ff6a1a, #ffe24a)',
  },
  {
    id: 'prism',
    name: 'Nebula Prism',
    starsRequired: 165,
    primary: '#66f2ff',
    accent: '#d878ff',
    glowRgba: 'rgba(102, 242, 255, 0.34)',
    borderRgba: 'rgba(200, 118, 255, 0.64)',
    swatchCss: 'linear-gradient(135deg, #00f5d4, #4cc9f0, #9b5de5, #f15bb5)',
    isAurora: true,
  },
  {
    id: 'emperor',
    name: 'Emperor Rainbow',
    starsRequired: 185,
    primary: '#ffe047',
    accent: '#5effea',
    glowRgba: 'rgba(255, 224, 71, 0.38)',
    borderRgba: 'rgba(255, 215, 82, 0.72)',
    swatchCss: 'linear-gradient(135deg, #ffe047, #ff3de8, #2cf4ff, #66ff44, #ffe047)',
    isAurora: true,
  },
] as const;

const MEDAL_RANK: Record<MedalTier, number> = {
  none: 0,
  bronze: 1,
  silver: 2,
  gold: 3,
};

function isValidLevelNumber(val: unknown): val is LevelNumber {
  return typeof val === 'number' && Number.isInteger(val) && val >= 1 && val <= MAX_LEVEL_NUMBER;
}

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
    superTrophyEarned: false,
    coins: 0,
    upgrades: {
      armor: 0,
      jetpackFuel: 0,
      speed: 0,
    },
    levels: {
      1: { completed: false, bestTime: null, bestStars: 0, bestMedal: 'none' },
      2: { completed: false, bestTime: null, bestStars: 0, bestMedal: 'none' },
      3: { completed: false, bestTime: null, bestStars: 0, bestMedal: 'none' },
      4: { completed: false, bestTime: null, bestStars: 0, bestMedal: 'none' },
      5: { completed: false, bestTime: null, bestStars: 0, bestMedal: 'none' },
      6: { completed: false, bestTime: null, bestStars: 0, bestMedal: 'none' },
      7: { completed: false, bestTime: null, bestStars: 0, bestMedal: 'none' },
      8: { completed: false, bestTime: null, bestStars: 0, bestMedal: 'none' },
      9: { completed: false, bestTime: null, bestStars: 0, bestMedal: 'none' },
      10: { completed: false, bestTime: null, bestStars: 0, bestMedal: 'none' },
    },
  };
}

export function getTotalStars(state: GameProgressState): number {
  let sum = 0;
  for (const num of ALL_LEVEL_NUMBERS) {
    sum += state.levels[num]?.bestStars ?? 0;
  }
  return sum;
}

export function getMaxPossibleStars(): number {
  return LEVEL_METADATA.reduce((acc, m) => acc + m.totalStars, 0);
}

export function isVisorUnlocked(visorId: VisorColorId, totalStars: number): boolean {
  const def = getVisorColor(visorId);
  return totalStars >= def.starsRequired;
}

function clampUpgradeLevel(v: unknown): number {
  if (typeof v !== 'number' || !Number.isFinite(v)) return 0;
  return Math.max(0, Math.min(5, Math.floor(v)));
}

export function loadProgress(): GameProgressState {
  const base = createDefaultProgress();
  try {
    const raw = window.localStorage.getItem(PROGRESS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<GameProgressState>;
      if (isValidLevelNumber(parsed.highestUnlockedLevel)) {
        base.highestUnlockedLevel = parsed.highestUnlockedLevel;
      }
      if (parsed.bossTrophyEarned === true) {
        base.bossTrophyEarned = true;
      }
      if (parsed.superTrophyEarned === true) {
        base.superTrophyEarned = true;
      }
      if (typeof parsed.coins === 'number' && Number.isFinite(parsed.coins) && parsed.coins >= 0) {
        base.coins = Math.floor(parsed.coins);
      }
      if (parsed.upgrades && typeof parsed.upgrades === 'object') {
        base.upgrades = {
          armor: clampUpgradeLevel((parsed.upgrades as Partial<UpgradeState>).armor),
          jetpackFuel: clampUpgradeLevel((parsed.upgrades as Partial<UpgradeState>).jetpackFuel),
          speed: clampUpgradeLevel((parsed.upgrades as Partial<UpgradeState>).speed),
        };
      }
      if (parsed.levels) {
        for (const num of ALL_LEVEL_NUMBERS) {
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
      // Backwards compatibility: auto-unlock next batch levels for returning players!
      if (base.levels[4].completed && base.highestUnlockedLevel < 5) {
        base.highestUnlockedLevel = 5;
      }
      if (base.levels[7].completed && base.highestUnlockedLevel < 8) {
        base.highestUnlockedLevel = 8;
      }
      if (
        isValidLevelNumber(parsed.selectedLevelNumber) &&
        parsed.selectedLevelNumber <= base.highestUnlockedLevel
      ) {
        base.selectedLevelNumber = parsed.selectedLevelNumber;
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

export function addCoinsInProgress(amount: number): GameProgressState {
  const state = loadProgress();
  if (amount > 0 && Number.isFinite(amount)) {
    state.coins += Math.floor(amount);
    saveProgress(state);
  }
  return state;
}

export function purchaseUpgradeInProgress(
  upgradeId: UpgradeId,
): { success: boolean; progress: GameProgressState; newLevel: number; costPaid: number } {
  const state = loadProgress();
  const currentLv = state.upgrades[upgradeId];
  const cost = getUpgradeCost(upgradeId, currentLv);
  if (cost === null || state.coins < cost) {
    return { success: false, progress: state, newLevel: currentLv, costPaid: 0 };
  }
  state.coins -= cost;
  state.upgrades[upgradeId] = currentLv + 1;
  saveProgress(state);
  return {
    success: true,
    progress: state,
    newLevel: state.upgrades[upgradeId],
    costPaid: cost,
  };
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

  const wasFirstClear = !rec.completed;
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

  // Generous completion & medal coin bonuses!
  const medalCoinBonus =
    medal === 'gold' ? 40 : medal === 'silver' ? 25 : medal === 'bronze' ? 15 : 10;
  const firstClearBonus = wasFirstClear ? 25 : 0;
  const bonusCoinsAwarded = medalCoinBonus + firstClearBonus;
  state.coins += bonusCoinsAwarded;

  let newlyUnlockedLevel: LevelNumber | null = null;
  if (levelNumber < MAX_LEVEL_NUMBER) {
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

  let superTrophyAwardedNow = false;
  if (levelNumber === 10 && !state.superTrophyEarned) {
    state.superTrophyEarned = true;
    superTrophyAwardedNow = true;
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
    superTrophyAwardedNow,
    totalStars: nextStarsTotal,
    bonusCoinsAwarded,
    firstClearBonus,
    medalCoinBonus,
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
