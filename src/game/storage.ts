import {
  ACHIEVEMENTS,
  DEFAULT_APPEARANCE,
  DEFAULT_OWNED_ITEM_IDS,
  DEFAULT_UNLOCKED_POWERS,
  isAchievementUnlocked,
  reconcileUnlockedPowers,
} from './economy';
import { LEVELS } from './levels';
import {
  AvatarPresetId,
  BossStat,
  CoopMissionStat,
  GameSettings,
  GraphicsQuality,
  GravityDir,
  LevelStat,
  PowerId,
  ProfileAvatarMode,
  ProfilePreferences,
  PublicPlayerStats,
  RecentCompletedLevel,
  SaveData,
  ShadowQuality,
} from './types';

const STORAGE_KEY = 'gravity_master_save_v1';

export const VALID_AVATAR_PRESET_IDS: AvatarPresetId[] = [
  'vanguard-crest',
  'nova-core',
  'solaris-crown',
  'spectre-visor',
  'emerald-reactor',
  'omega-star',
];

export const DEFAULT_PROFILE_PREFS: ProfilePreferences = {
  avatarMode: 'google',
  avatarPresetId: 'vanguard-crest',
  nicknameCustomized: false,
};

export const GRAPHICS_PRESET_DEFAULTS: Record<
  GraphicsQuality,
  { shadowQuality: ShadowQuality; renderScale: number }
> = {
  low: { shadowQuality: 'off', renderScale: 0.7 },
  medium: { shadowQuality: 'low', renderScale: 0.85 },
  high: { shadowQuality: 'medium', renderScale: 1.0 },
  ultra: { shadowQuality: 'high', renderScale: 1.0 },
};

export const DEFAULT_SETTINGS: GameSettings = {
  sfxEnabled: true,
  musicEnabled: true,
  sfxVolume: 0.85,
  musicVolume: 0.45,
  graphicsQuality: 'high',
  shadowQuality: 'medium',
  renderScale: 1.0,
  cameraMode: 'world',
  touchControls: 'auto',
  joystickSensitivity: 1.0,
  autoFullscreen: true,
  preferLandscape: true,
};

export const DEFAULT_SAVE: SaveData = {
  coins: 120,
  crystals: 2,
  highestUnlocked: 1,
  levelStats: {},
  bossStats: {},
  coopStats: {},
  defeatedBossIds: [],
  unlockedPowers: [...DEFAULT_UNLOCKED_POWERS],
  settings: { ...DEFAULT_SETTINGS },
  ownedItemIds: [...DEFAULT_OWNED_ITEM_IDS],
  equipped: { ...DEFAULT_APPEARANCE },
  dailyRewards: {
    currentDay: 1,
    lastClaimDate: null,
    claimedDaysInCycle: [],
    totalClaims: 0,
  },
  claimedAchievements: [],
  claimedClearBonuses: [],
  claimedStarRewards: {},
  claimedCoinIds: [],
  claimedCrystalIds: [],
  stats: {
    totalCoinsCollected: 0,
    totalCoinsEarned: 120,
    totalCrystalsCollected: 0,
    totalGravityShifts: 0,
    zeroDeathClears: 0,
    usedGravityDirs: [],
    totalPlayTimeSec: 0,
  },
  recentCompletedLevels: [],
  profilePrefs: { ...DEFAULT_PROFILE_PREFS },
};

function clamp01(val: unknown, fallback: number): number {
  if (typeof val !== 'number' || Number.isNaN(val)) return fallback;
  return Math.max(0, Math.min(1, val));
}

export function clampRenderScale(val: unknown, fallback = 1): number {
  if (typeof val !== 'number' || Number.isNaN(val)) return fallback;
  return Math.round(Math.max(0.6, Math.min(1.0, val)) * 100) / 100;
}

function uniqueStringArray(val: unknown, defaults: string[] = []): string[] {
  const arr = Array.isArray(val) ? val.filter((v): v is string => typeof v === 'string') : [];
  return Array.from(new Set([...defaults, ...arr]));
}

export function sanitizeAvatarMode(val: unknown): ProfileAvatarMode {
  if (val === 'google' || val === 'suit' || val === 'preset') return val;
  return 'google';
}

export function sanitizeAvatarPresetId(val: unknown): AvatarPresetId {
  if (typeof val === 'string' && VALID_AVATAR_PRESET_IDS.includes(val as AvatarPresetId)) {
    return val as AvatarPresetId;
  }
  return 'vanguard-crest';
}

export function sanitizeRecentCompletedLevels(
  raw: unknown,
  limit = 8,
): RecentCompletedLevel[] {
  if (!Array.isArray(raw)) return [];
  const clean: RecentCompletedLevel[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Partial<RecentCompletedLevel>;
    if (
      typeof obj.levelId !== 'string' ||
      !obj.levelId.trim() ||
      typeof obj.levelName !== 'string' ||
      !obj.levelName.trim()
    ) {
      continue;
    }
    const levelNumber =
      typeof obj.levelNumber === 'number' && Number.isFinite(obj.levelNumber)
        ? Math.max(1, Math.min(100, Math.floor(obj.levelNumber)))
        : 1;
    const stars =
      typeof obj.stars === 'number' && Number.isFinite(obj.stars)
        ? Math.max(0, Math.min(3, Math.floor(obj.stars)))
        : 0;
    const clearTime =
      typeof obj.clearTime === 'number' && Number.isFinite(obj.clearTime)
        ? Math.round(Math.max(0, Math.min(86400, obj.clearTime)) * 100) / 100
        : 0;
    const completedAtMs =
      typeof obj.completedAtMs === 'number' && Number.isFinite(obj.completedAtMs)
        ? Math.max(0, Math.floor(obj.completedAtMs))
        : Date.now();
    clean.push({
      levelId: obj.levelId.trim().slice(0, 64),
      levelNumber,
      levelName: obj.levelName.trim().slice(0, 64),
      stars,
      clearTime,
      ...(typeof obj.isBoss === 'boolean' ? { isBoss: obj.isBoss } : {}),
      ...(typeof obj.isCoop === 'boolean' ? { isCoop: obj.isCoop } : {}),
      completedAtMs,
    });
  }
  clean.sort((a, b) => b.completedAtMs - a.completedAtMs);
  return clean.slice(0, limit);
}

export function recordCompletedLevelEntry(
  prev: RecentCompletedLevel[] | undefined,
  entry: RecentCompletedLevel,
  limit = 8,
): RecentCompletedLevel[] {
  const existing = sanitizeRecentCompletedLevels(prev, limit);
  const filtered = existing.filter(
    (item) =>
      !(
        item.levelId === entry.levelId &&
        Math.abs(item.completedAtMs - entry.completedAtMs) < 1500
      ),
  );
  return sanitizeRecentCompletedLevels([entry, ...filtered], limit);
}

export function computeHighestUnlocked(
  levelStats: Record<string, LevelStat>,
  storedHighest?: number,
): number {
  let highest =
    typeof storedHighest === 'number' && storedHighest >= 1 ? Math.floor(storedHighest) : 1;
  for (let i = 0; i < LEVELS.length; i++) {
    const lvl = LEVELS[i];
    if (levelStats[lvl.id]?.completed) {
      highest = Math.max(highest, Math.min(LEVELS.length, lvl.number + 1));
    }
  }
  return Math.min(LEVELS.length, Math.max(1, highest));
}

export function hydrateSaveObject(parsed: Partial<SaveData> | null | undefined): SaveData {
  if (!parsed || typeof parsed !== 'object') {
    return structuredClone(DEFAULT_SAVE);
  }
  const levelStats =
    parsed.levelStats && typeof parsed.levelStats === 'object' ? parsed.levelStats : {};
  const bossStats: Record<string, BossStat> =
    parsed.bossStats && typeof parsed.bossStats === 'object' ? parsed.bossStats : {};
  const defeatedBossIds = uniqueStringArray(parsed.defeatedBossIds);
  for (const [bId, st] of Object.entries(bossStats)) {
    if (st?.defeated && !defeatedBossIds.includes(bId)) {
      defeatedBossIds.push(bId);
    }
  }

  const VALID_QUALITY: GraphicsQuality[] = ['low', 'medium', 'high', 'ultra'];
  const VALID_SHADOW: ShadowQuality[] = ['off', 'low', 'medium', 'high'];
  const rawQuality = parsed.settings?.graphicsQuality;
  const graphicsQuality: GraphicsQuality = VALID_QUALITY.includes(rawQuality as GraphicsQuality)
    ? (rawQuality as GraphicsQuality)
    : DEFAULT_SETTINGS.graphicsQuality;
  const presetDefaults = GRAPHICS_PRESET_DEFAULTS[graphicsQuality];
  const rawShadow = parsed.settings?.shadowQuality;
  const shadowQuality: ShadowQuality = VALID_SHADOW.includes(rawShadow as ShadowQuality)
    ? (rawShadow as ShadowQuality)
    : presetDefaults.shadowQuality;

  const mergedSettings: GameSettings = {
    ...DEFAULT_SETTINGS,
    ...(parsed.settings ?? {}),
    graphicsQuality,
    shadowQuality,
    renderScale: clampRenderScale(parsed.settings?.renderScale, presetDefaults.renderScale),
    sfxVolume: clamp01(parsed.settings?.sfxVolume, DEFAULT_SETTINGS.sfxVolume),
    musicVolume: clamp01(parsed.settings?.musicVolume, DEFAULT_SETTINGS.musicVolume),
  };

  const ownedItemIds = uniqueStringArray(parsed.ownedItemIds, DEFAULT_OWNED_ITEM_IDS);
  const equipped = {
    ...DEFAULT_APPEARANCE,
    ...(parsed.equipped ?? {}),
  };

  const VALID_POWERS: PowerId[] = ['blast', 'shield', 'freeze', 'dash'];
  const rawPowers = Array.isArray(parsed.unlockedPowers)
    ? parsed.unlockedPowers.filter((p): p is PowerId => VALID_POWERS.includes(p as PowerId))
    : [];
  const unlockedPowers = Array.from(new Set<PowerId>([...DEFAULT_UNLOCKED_POWERS, ...rawPowers]));

  const dailyRaw = parsed.dailyRewards;
  const dailyRewards = {
    currentDay:
      typeof dailyRaw?.currentDay === 'number' &&
      dailyRaw.currentDay >= 1 &&
      dailyRaw.currentDay <= 7
        ? Math.floor(dailyRaw.currentDay)
        : 1,
    lastClaimDate: typeof dailyRaw?.lastClaimDate === 'string' ? dailyRaw.lastClaimDate : null,
    claimedDaysInCycle: Array.isArray(dailyRaw?.claimedDaysInCycle)
      ? dailyRaw.claimedDaysInCycle.filter((d): d is number => typeof d === 'number')
      : [],
    totalClaims: typeof dailyRaw?.totalClaims === 'number' ? Math.max(0, dailyRaw.totalClaims) : 0,
  };

  const VALID_DIRS: GravityDir[] = ['down', 'up', 'left', 'right'];
  const statsRaw = parsed.stats;
  const loadedCoins =
    typeof parsed.coins === 'number' && parsed.coins >= 0
      ? Math.floor(parsed.coins)
      : DEFAULT_SAVE.coins;
  const totalCoinsCollected =
    typeof statsRaw?.totalCoinsCollected === 'number'
      ? Math.max(0, statsRaw.totalCoinsCollected)
      : 0;
  const totalCoinsEarned =
    typeof statsRaw?.totalCoinsEarned === 'number'
      ? Math.max(loadedCoins, statsRaw.totalCoinsEarned)
      : Math.max(loadedCoins, totalCoinsCollected * 15);
  const usedGravityDirs = Array.isArray(statsRaw?.usedGravityDirs)
    ? Array.from(
        new Set(
          statsRaw.usedGravityDirs.filter((d): d is GravityDir => VALID_DIRS.includes(d as GravityDir)),
        ),
      )
    : [];

  const inferredLevelTimeSec = Math.round(
    Object.values(levelStats).reduce(
      (sum, st) => sum + (typeof st?.bestTime === 'number' && st.bestTime > 0 ? st.bestTime : 0),
      0,
    ) +
      Object.values(bossStats).reduce(
        (sum, st) => sum + (typeof st?.bestTime === 'number' && st.bestTime > 0 ? st.bestTime : 0),
        0,
      ),
  );
  const storedPlayTimeSec =
    typeof statsRaw?.totalPlayTimeSec === 'number' && Number.isFinite(statsRaw.totalPlayTimeSec)
      ? Math.max(0, Math.floor(statsRaw.totalPlayTimeSec))
      : 0;

  const stats = {
    totalCoinsCollected,
    totalCoinsEarned,
    totalCrystalsCollected:
      typeof statsRaw?.totalCrystalsCollected === 'number'
        ? Math.max(0, statsRaw.totalCrystalsCollected)
        : 0,
    totalGravityShifts:
      typeof statsRaw?.totalGravityShifts === 'number'
        ? Math.max(0, statsRaw.totalGravityShifts)
        : 0,
    zeroDeathClears:
      typeof statsRaw?.zeroDeathClears === 'number' ? Math.max(0, statsRaw.zeroDeathClears) : 0,
    usedGravityDirs,
    totalPlayTimeSec: Math.max(storedPlayTimeSec, inferredLevelTimeSec),
  };

  const recentCompletedLevels = sanitizeRecentCompletedLevels(parsed.recentCompletedLevels, 8);
  const profilePrefs: ProfilePreferences = {
    avatarMode: sanitizeAvatarMode(parsed.profilePrefs?.avatarMode),
    avatarPresetId: sanitizeAvatarPresetId(parsed.profilePrefs?.avatarPresetId),
    nicknameCustomized: Boolean(parsed.profilePrefs?.nicknameCustomized),
  };

  const hydrated: SaveData = {
    coins: loadedCoins,
    crystals:
      typeof parsed.crystals === 'number' && parsed.crystals >= 0
        ? Math.floor(parsed.crystals)
        : DEFAULT_SAVE.crystals,
    highestUnlocked: computeHighestUnlocked(levelStats, parsed.highestUnlocked),
    levelStats,
    bossStats,
    coopStats:
      parsed.coopStats && typeof parsed.coopStats === 'object' ? parsed.coopStats : {},
    defeatedBossIds,
    unlockedPowers,
    settings: mergedSettings,
    ownedItemIds,
    equipped,
    dailyRewards,
    claimedAchievements: uniqueStringArray(parsed.claimedAchievements),
    claimedClearBonuses: uniqueStringArray(parsed.claimedClearBonuses),
    claimedStarRewards:
      parsed.claimedStarRewards && typeof parsed.claimedStarRewards === 'object'
        ? parsed.claimedStarRewards
        : {},
    claimedCoinIds: uniqueStringArray(parsed.claimedCoinIds),
    claimedCrystalIds: uniqueStringArray(parsed.claimedCrystalIds),
    stats,
    recentCompletedLevels,
    profilePrefs,
  };

  const reconciled = reconcileUnlockedPowers(hydrated);
  hydrated.unlockedPowers = reconciled.unlockedPowers;
  hydrated.ownedItemIds = reconciled.ownedItemIds;

  return hydrated;
}

export function loadSaveData(): SaveData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return structuredClone(DEFAULT_SAVE);
    const parsed = JSON.parse(raw) as Partial<SaveData>;
    return hydrateSaveObject(parsed);
  } catch {
    return structuredClone(DEFAULT_SAVE);
  }
}

export function writeSaveData(data: SaveData): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota errors
  }
}

export function mergeSaveData(
  local: SaveData,
  cloudRaw: Partial<SaveData> | null | undefined,
): SaveData {
  if (!cloudRaw || typeof cloudRaw !== 'object') {
    return local;
  }
  const cloud = hydrateSaveObject({
    ...cloudRaw,
    settings: cloudRaw.settings ?? local.settings,
  });

  const mergedLevelStats: Record<string, LevelStat> = { ...local.levelStats };
  for (const [lvlId, cStat] of Object.entries(cloud.levelStats)) {
    const lStat = mergedLevelStats[lvlId];
    if (!lStat) {
      mergedLevelStats[lvlId] = cStat;
    } else {
      const lTime = lStat.bestTime > 0 ? lStat.bestTime : Number.POSITIVE_INFINITY;
      const cTime = cStat.bestTime > 0 ? cStat.bestTime : Number.POSITIVE_INFINITY;
      const minTime = Math.min(lTime, cTime);
      mergedLevelStats[lvlId] = {
        completed: Boolean(lStat.completed || cStat.completed),
        bestScore: Math.max(lStat.bestScore ?? 0, cStat.bestScore ?? 0),
        bestCrystals: Math.max(lStat.bestCrystals ?? 0, cStat.bestCrystals ?? 0),
        bestTime: Number.isFinite(minTime) ? minTime : 0,
        stars: Math.max(lStat.stars ?? 0, cStat.stars ?? 0),
      };
    }
  }

  const mergedBossStats: Record<string, BossStat> = { ...local.bossStats };
  for (const [bId, cBoss] of Object.entries(cloud.bossStats)) {
    const lBoss = mergedBossStats[bId];
    if (!lBoss) {
      mergedBossStats[bId] = cBoss;
    } else {
      const lTime = lBoss.bestTime > 0 ? lBoss.bestTime : Number.POSITIVE_INFINITY;
      const cTime = cBoss.bestTime > 0 ? cBoss.bestTime : Number.POSITIVE_INFINITY;
      const minTime = Math.min(lTime, cTime);
      mergedBossStats[bId] = {
        defeated: Boolean(lBoss.defeated || cBoss.defeated),
        bestScore: Math.max(lBoss.bestScore ?? 0, cBoss.bestScore ?? 0),
        bestTime: Number.isFinite(minTime) ? minTime : 0,
        victories: Math.max(lBoss.victories ?? 0, cBoss.victories ?? 0),
      };
    }
  }

  const mergedCoopStats: Record<string, CoopMissionStat> = { ...(local.coopStats ?? {}) };
  for (const [cId, cCoop] of Object.entries(cloud.coopStats ?? {})) {
    const lCoop = mergedCoopStats[cId];
    if (!lCoop) {
      mergedCoopStats[cId] = cCoop;
    } else {
      const lTime = lCoop.bestTime > 0 ? lCoop.bestTime : Number.POSITIVE_INFINITY;
      const cTime = cCoop.bestTime > 0 ? cCoop.bestTime : Number.POSITIVE_INFINITY;
      const minTime = Math.min(lTime, cTime);
      mergedCoopStats[cId] = {
        completed: Boolean(lCoop.completed || cCoop.completed),
        bestScore: Math.max(lCoop.bestScore ?? 0, cCoop.bestScore ?? 0),
        bestTime: Number.isFinite(minTime) ? minTime : 0,
        stars: Math.max(lCoop.stars ?? 0, cCoop.stars ?? 0),
        completions: Math.max(lCoop.completions ?? 0, cCoop.completions ?? 0),
        revivesTotal: Math.max(lCoop.revivesTotal ?? 0, cCoop.revivesTotal ?? 0),
      };
    }
  }

  const mergedStarRewards: Record<string, number> = { ...local.claimedStarRewards };
  for (const [id, s] of Object.entries(cloud.claimedStarRewards)) {
    mergedStarRewards[id] = Math.max(mergedStarRewards[id] ?? 0, s ?? 0);
  }

  const defeatedBossIds = uniqueStringArray([
    ...local.defeatedBossIds,
    ...cloud.defeatedBossIds,
  ]);
  for (const [bId, st] of Object.entries(mergedBossStats)) {
    if (st?.defeated && !defeatedBossIds.includes(bId)) {
      defeatedBossIds.push(bId);
    }
  }

  const mergedRecent = sanitizeRecentCompletedLevels(
    [...(local.recentCompletedLevels ?? []), ...(cloud.recentCompletedLevels ?? [])],
    8,
  );

  // Deduplicate entries representing same levelId & close timestamp
  const dedupedRecent: RecentCompletedLevel[] = [];
  for (const entry of mergedRecent) {
    if (
      !dedupedRecent.some(
        (existing) =>
          existing.levelId === entry.levelId &&
          Math.abs(existing.completedAtMs - entry.completedAtMs) < 1500,
      )
    ) {
      dedupedRecent.push(entry);
    }
  }

  const localHasProgress =
    Object.keys(local.levelStats).length > 0 ||
    local.defeatedBossIds.length > 0 ||
    local.ownedItemIds.length > DEFAULT_OWNED_ITEM_IDS.length;
  const cloudHasProgress =
    Object.keys(cloud.levelStats).length > 0 ||
    cloud.defeatedBossIds.length > 0 ||
    cloud.ownedItemIds.length > DEFAULT_OWNED_ITEM_IDS.length;

  const dailyRewards =
    cloud.dailyRewards.totalClaims >= local.dailyRewards.totalClaims
      ? cloud.dailyRewards
      : local.dailyRewards;

  const merged: SaveData = {
    coins: Math.max(local.coins, cloud.coins),
    crystals: Math.max(local.crystals, cloud.crystals),
    highestUnlocked: computeHighestUnlocked(
      mergedLevelStats,
      Math.max(local.highestUnlocked, cloud.highestUnlocked),
    ),
    levelStats: mergedLevelStats,
    bossStats: mergedBossStats,
    coopStats: mergedCoopStats,
    defeatedBossIds,
    unlockedPowers: Array.from(
      new Set<PowerId>([...local.unlockedPowers, ...cloud.unlockedPowers]),
    ),
    settings: local.settings,
    ownedItemIds: uniqueStringArray([...local.ownedItemIds, ...cloud.ownedItemIds]),
    equipped:
      !localHasProgress && cloudHasProgress
        ? cloud.equipped
        : local.equipped,
    dailyRewards,
    claimedAchievements: uniqueStringArray([
      ...local.claimedAchievements,
      ...cloud.claimedAchievements,
    ]),
    claimedClearBonuses: uniqueStringArray([
      ...local.claimedClearBonuses,
      ...cloud.claimedClearBonuses,
    ]),
    claimedStarRewards: mergedStarRewards,
    claimedCoinIds: uniqueStringArray([...local.claimedCoinIds, ...cloud.claimedCoinIds]),
    claimedCrystalIds: uniqueStringArray([
      ...local.claimedCrystalIds,
      ...cloud.claimedCrystalIds,
    ]),
    stats: {
      totalCoinsCollected: Math.max(
        local.stats.totalCoinsCollected,
        cloud.stats.totalCoinsCollected,
      ),
      totalCoinsEarned: Math.max(
        local.stats.totalCoinsEarned,
        cloud.stats.totalCoinsEarned,
      ),
      totalCrystalsCollected: Math.max(
        local.stats.totalCrystalsCollected,
        cloud.stats.totalCrystalsCollected,
      ),
      totalGravityShifts: Math.max(
        local.stats.totalGravityShifts,
        cloud.stats.totalGravityShifts,
      ),
      zeroDeathClears: Math.max(
        local.stats.zeroDeathClears,
        cloud.stats.zeroDeathClears,
      ),
      usedGravityDirs: Array.from(
        new Set<GravityDir>([
          ...local.stats.usedGravityDirs,
          ...cloud.stats.usedGravityDirs,
        ]),
      ),
      totalPlayTimeSec: Math.max(
        local.stats.totalPlayTimeSec ?? 0,
        cloud.stats.totalPlayTimeSec ?? 0,
      ),
    },
    recentCompletedLevels: dedupedRecent.slice(0, 8),
    profilePrefs: cloud.profilePrefs && !local.profilePrefs?.nicknameCustomized
      ? {
          ...DEFAULT_PROFILE_PREFS,
          ...cloud.profilePrefs,
        }
      : {
          ...DEFAULT_PROFILE_PREFS,
          ...(local.profilePrefs ?? cloud.profilePrefs ?? {}),
        },
  };

  const reconciled = reconcileUnlockedPowers(merged);
  merged.unlockedPowers = reconciled.unlockedPowers;
  merged.ownedItemIds = reconciled.ownedItemIds;
  return merged;
}

export function getLevelStat(save: SaveData, levelId: string): LevelStat {
  return (
    save.levelStats[levelId] ?? {
      completed: false,
      bestScore: 0,
      bestCrystals: 0,
      bestTime: 0,
      stars: 0,
    }
  );
}

export function isLevelUnlocked(save: SaveData, levelNumber: number): boolean {
  if (levelNumber <= 1) return true;
  if (levelNumber <= save.highestUnlocked) return true;
  const prev = LEVELS.find((l) => l.number === levelNumber - 1);
  return prev ? Boolean(save.levelStats[prev.id]?.completed) : false;
}

export function getTotalStars(save: SaveData): number {
  let stars = 0;
  for (const lvl of LEVELS) {
    stars += save.levelStats[lvl.id]?.stars ?? 0;
  }
  return stars;
}

export function getCompletedCount(save: SaveData): number {
  let count = 0;
  for (const lvl of LEVELS) {
    if (save.levelStats[lvl.id]?.completed) count++;
  }
  return count;
}

export function getDefeatedBossesCount(save: SaveData): number {
  const set = new Set<string>(save.defeatedBossIds);
  for (const [id, st] of Object.entries(save.bossStats ?? {})) {
    if (st?.defeated) set.add(id);
  }
  return Math.min(10, set.size);
}

export function getUnlockedAchievementsCount(save: SaveData): number {
  return ACHIEVEMENTS.filter(
    (ach) => isAchievementUnlocked(ach, save) || save.claimedAchievements.includes(ach.id),
  ).length;
}

export function buildPublicStatsSnapshot(save: SaveData): PublicPlayerStats {
  return {
    levelsCompleted: Math.max(0, Math.min(100, getCompletedCount(save))),
    highestUnlocked: Math.max(1, Math.min(100, save.highestUnlocked)),
    totalStars: Math.max(0, Math.min(300, getTotalStars(save))),
    coins: Math.max(0, Math.min(100_000_000, Math.floor(save.coins))),
    crystals: Math.max(0, Math.min(10_000_000, Math.floor(save.crystals))),
    bossesDefeated: Math.max(0, Math.min(10, getDefeatedBossesCount(save))),
    achievementsUnlocked: Math.max(0, Math.min(100, getUnlockedAchievementsCount(save))),
    totalPlayTimeSec: Math.max(0, Math.min(100_000_000, Math.floor(save.stats.totalPlayTimeSec ?? 0))),
    recentCompleted: sanitizeRecentCompletedLevels(save.recentCompletedLevels, 6),
  };
}

export function formatPlayTime(totalSeconds: number): string {
  const sec = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(sec / 3600);
  const mins = Math.floor((sec % 3600) / 60);
  const remSec = sec % 60;
  if (hours > 0) {
    return `${hours}h ${mins}m`;
  }
  if (mins > 0) {
    return `${mins}m ${remSec}s`;
  }
  return `${remSec}s`;
}

