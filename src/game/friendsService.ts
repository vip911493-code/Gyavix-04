import { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import { DEFAULT_APPEARANCE } from './economy';
import { multiplayerClient } from './multiplayerClient';
import {
  buildPublicStatsSnapshot,
  DEFAULT_PROFILE_PREFS,
  hydrateSaveObject,
  sanitizeAvatarMode,
  sanitizeAvatarPresetId,
  sanitizeRecentCompletedLevels,
} from './storage';
import {
  AccentFinishId,
  ArmorSetId,
  AvatarPresetId,
  CharacterSkinId,
  ColorFinishId,
  EnergyEffectId,
  PlayerAppearance,
  ProfileAvatarMode,
  PublicPlayerStats,
  SaveData,
} from './types';

export const PLAYER_ID_REGEX = /^GRV-[A-Z0-9]{6}$/;
export const VALID_ID_REGEX = /^[a-zA-Z0-9_\-]+$/;
export const ROOM_CODE_REGEX = /^[0-9]{6}$/;
export const CALLSIGN_MAX_LEN = 18;
export const GOOGLE_DISPLAY_NAME_MAX_LEN = 48;
export const AVATAR_URL_MAX_LEN = 512;
export const SKIN_ID_MAX_LEN = 64;

const PLAYER_ID_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

let rulesDeploymentPendingFlag = false;

export function isFirestoreRulesDeploymentPending(): boolean {
  return rulesDeploymentPendingFlag;
}

function isPermissionDeniedError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const code = (err as { code?: string }).code ?? '';
  const msg = (err as { message?: string }).message ?? '';
  return code === 'permission-denied' || msg.includes('Missing or insufficient permissions');
}

export interface PlayerProfile {
  uid: string;
  playerId: string;
  callsign: string;
  googleDisplayName?: string;
  avatarMode?: ProfileAvatarMode;
  avatarUrl?: string;
  avatarPresetId?: AvatarPresetId;
  equippedSkinId: string;
  appearance?: PlayerAppearance;
  publicStats?: PublicPlayerStats;
  createdAt?: number;
  updatedAt?: number;
}

export interface PlayerDirectoryEntry {
  uid: string;
  playerId: string;
  callsign: string;
  googleDisplayName?: string;
  avatarMode?: ProfileAvatarMode;
  avatarUrl?: string;
  avatarPresetId?: AvatarPresetId;
  equippedSkinId: string;
}

export interface FriendRequestRecord {
  pairId: string;
  uidA: string;
  uidB: string;
  fromUid: string;
  toUid: string;
  fromPlayerId: string;
  fromCallsign: string;
  toPlayerId: string;
  toCallsign: string;
  status: 'pending';
  createdAtMs: number;
}

export interface FriendshipRecord {
  pairId: string;
  friendUid: string;
  friendPlayerId: string;
  friendCallsign: string;
  friendGoogleDisplayName?: string;
  friendAvatarMode?: ProfileAvatarMode;
  friendAvatarUrl?: string;
  friendAvatarPresetId?: AvatarPresetId;
  friendSkinId?: string;
  createdAtMs: number;
}

export interface GameInviteRecord {
  inviteId: string;
  pairId: string;
  fromUid: string;
  toUid: string;
  fromPlayerId: string;
  fromCallsign: string;
  roomCode: string;
  levelNumber: number;
  status: 'pending' | 'accepted' | 'declined' | 'cancelled';
  createdAtMs: number;
}

export interface RecentPlayerRecord {
  peerUid: string;
  peerPlayerId: string;
  peerCallsign: string;
  peerSkinId: string;
  lastLevelNumber: number;
  lastRoomCode: string;
  lastPlayedAtMs: number;
}

export function orderedPairId(uid1: string, uid2: string): string {
  return uid1 < uid2 ? `${uid1}_${uid2}` : `${uid2}_${uid1}`;
}

export function sanitizeCallsignInput(raw: string, fallback = 'Pilot'): string {
  const cleaned = raw.replace(/[\r\n\t]+/g, ' ').trim().slice(0, CALLSIGN_MAX_LEN);
  return cleaned.length > 0 ? cleaned : fallback;
}

export function sanitizeGoogleDisplayName(raw: string | null | undefined): string {
  if (!raw || typeof raw !== 'string') return '';
  return raw.replace(/[\r\n\t]+/g, ' ').trim().slice(0, GOOGLE_DISPLAY_NAME_MAX_LEN);
}

export function sanitizeAvatarUrl(raw: string | null | undefined): string {
  if (!raw || typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > AVATAR_URL_MAX_LEN) return '';
  if (!/^https:\/\/[^\s<>"]+$/.test(trimmed)) return '';
  return trimmed;
}

const VALID_SKIN_IDS: CharacterSkinId[] = [
  'vanguard',
  'spectre',
  'solaris',
  'crimson-valkyrie',
  'emerald-warden',
  'nova-archon',
  'aetherion-sovereign',
  'xeno-bio',
  'celestial-omega',
];

const VALID_ARMOR_IDS: ArmorSetId[] = [
  'standard-mk1',
  'titan-heavy',
  'aero-wing',
  'chrono-sentinel',
  'dreadnought',
  'nexus-cyber',
];

const VALID_EFFECT_IDS: EnergyEffectId[] = [
  'cryo-cyan',
  'hyper-violet',
  'solar-flare',
  'emerald-pulse',
  'supernova-rose',
  'celestial-gold',
  'glacial-prism',
  'event-horizon',
];

const VALID_PRIMARY_COLORS: ColorFinishId[] = [
  'skin-default',
  'arctic-white',
  'obsidian-carbon',
  'cobalt-alloy',
  'molten-gold',
  'crimson-anodized',
  'cyber-teal',
  'neon-hydra',
  'temple-sun',
  'magma-forge',
];

const VALID_ACCENT_COLORS: AccentFinishId[] = [
  'effect-default',
  'cyan-surge',
  'amber-flare',
  'violet-plasma',
  'emerald-ion',
  'crimson-nova',
  'sky-valkyrie',
];

function pickValidId<T extends string>(raw: unknown, allowed: readonly T[], fallback: T): T {
  if (typeof raw === 'string') {
    const cleaned = raw.trim() as T;
    if (allowed.includes(cleaned)) return cleaned;
  }
  return fallback;
}

export function sanitizeSkinIdInput(raw: string): string {
  const cleaned = raw.trim().slice(0, SKIN_ID_MAX_LEN);
  return VALID_ID_REGEX.test(cleaned) ? cleaned : 'vanguard';
}

export function sanitizeAppearanceForFirestore(
  app?: Partial<PlayerAppearance>,
): PlayerAppearance {
  return {
    skinId: pickValidId(app?.skinId, VALID_SKIN_IDS, DEFAULT_APPEARANCE.skinId),
    armorId: pickValidId(app?.armorId, VALID_ARMOR_IDS, DEFAULT_APPEARANCE.armorId),
    effectId: pickValidId(app?.effectId, VALID_EFFECT_IDS, DEFAULT_APPEARANCE.effectId),
    primaryColorId: pickValidId(app?.primaryColorId, VALID_PRIMARY_COLORS, DEFAULT_APPEARANCE.primaryColorId),
    accentColorId: pickValidId(app?.accentColorId, VALID_ACCENT_COLORS, DEFAULT_APPEARANCE.accentColorId),
  };
}

export function sanitizePublicStats(raw: unknown): PublicPlayerStats | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const obj = raw as Partial<PublicPlayerStats>;
  const clampInt = (v: unknown, min: number, max: number) =>
    typeof v === 'number' && Number.isFinite(v)
      ? Math.max(min, Math.min(max, Math.floor(v)))
      : min;

  return {
    levelsCompleted: clampInt(obj.levelsCompleted, 0, 100),
    highestUnlocked: clampInt(obj.highestUnlocked, 1, 100),
    totalStars: clampInt(obj.totalStars, 0, 300),
    coins: clampInt(obj.coins, 0, 100_000_000),
    crystals: clampInt(obj.crystals, 0, 10_000_000),
    bossesDefeated: clampInt(obj.bossesDefeated, 0, 10),
    achievementsUnlocked: clampInt(obj.achievementsUnlocked, 0, 100),
    totalPlayTimeSec: clampInt(obj.totalPlayTimeSec, 0, 100_000_000),
    recentCompleted: sanitizeRecentCompletedLevels(obj.recentCompleted, 6),
  };
}

export function extractPublicPlayerProfile(
  uid: string,
  data: Record<string, unknown>,
): PlayerProfile {
  const appearanceRaw =
    data.appearance && typeof data.appearance === 'object'
      ? sanitizeAppearanceForFirestore(data.appearance as Partial<PlayerAppearance>)
      : undefined;
  return {
    uid,
    playerId: String(data.playerId ?? ''),
    callsign: sanitizeCallsignInput(String(data.callsign ?? 'Pilot')),
    googleDisplayName: sanitizeGoogleDisplayName(
      typeof data.googleDisplayName === 'string' ? data.googleDisplayName : '',
    ),
    avatarMode: sanitizeAvatarMode(data.avatarMode),
    avatarUrl: sanitizeAvatarUrl(typeof data.avatarUrl === 'string' ? data.avatarUrl : ''),
    avatarPresetId: sanitizeAvatarPresetId(data.avatarPresetId),
    equippedSkinId: sanitizeSkinIdInput(String(data.equippedSkinId ?? 'vanguard')),
    ...(appearanceRaw ? { appearance: appearanceRaw } : {}),
    ...(sanitizePublicStats(data.publicStats)
      ? { publicStats: sanitizePublicStats(data.publicStats) }
      : {}),
    createdAt: data.createdAt ? toMillis(data.createdAt) : undefined,
    updatedAt: data.updatedAt ? toMillis(data.updatedAt) : undefined,
  };
}

export function normalizePlayerIdInput(raw: string): string {
  const upper = raw.trim().toUpperCase().replace(/\s+/g, '');
  if (!upper) return '';
  if (upper.startsWith('GRV-')) return upper.slice(0, 10);
  if (/^[A-Z0-9]{6}$/.test(upper)) return `GRV-${upper}`;
  return upper.slice(0, 10);
}

function generateRandomPlayerId(): string {
  let code = '';
  const bytes = new Uint8Array(6);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < 6; i++) bytes[i] = Math.floor(Math.random() * 256);
  }
  for (let i = 0; i < 6; i++) {
    code += PLAYER_ID_ALPHABET[bytes[i] % PLAYER_ID_ALPHABET.length];
  }
  return `GRV-${code}`;
}

function toMillis(val: unknown): number {
  if (val instanceof Timestamp) return val.toMillis();
  if (val && typeof val === 'object' && 'toMillis' in val && typeof (val as { toMillis: () => number }).toMillis === 'function') {
    return (val as { toMillis: () => number }).toMillis();
  }
  return Date.now();
}

export async function ensurePlayerProfile(
  user: User,
  desiredCallsign: string,
  appearanceInput: string | PlayerAppearance,
  saveSnapshot?: SaveData,
): Promise<PlayerProfile> {
  const uid = user.uid;
  const googleDisplayName = sanitizeGoogleDisplayName(user.displayName);
  const avatarUrl = sanitizeAvatarUrl(user.photoURL);
  const appearance = sanitizeAppearanceForFirestore(
    typeof appearanceInput === 'string'
      ? { skinId: pickValidId(appearanceInput, VALID_SKIN_IDS, DEFAULT_APPEARANCE.skinId) }
      : appearanceInput,
  );
  const skinId = appearance.skinId;
  const prefMode = sanitizeAvatarMode(saveSnapshot?.profilePrefs?.avatarMode);
  const prefPreset = sanitizeAvatarPresetId(saveSnapshot?.profilePrefs?.avatarPresetId);
  const callsign = sanitizeCallsignInput(
    desiredCallsign || googleDisplayName || 'Pilot',
    'Pilot',
  );
  const publicStats = saveSnapshot ? buildPublicStatsSnapshot(saveSnapshot) : undefined;
  const profilePath = `players/${uid}`;
  const profileRef = doc(db, 'players', uid);

  let existingSnap;
  try {
    existingSnap = await getDoc(profileRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, profilePath);
  }

  if (existingSnap.exists()) {
    const data = existingSnap.data() as Record<string, unknown>;
    const existing = extractPublicPlayerProfile(uid, data);
    const playerId = existing.playerId;

    const effectiveAvatarMode = saveSnapshot?.profilePrefs
      ? prefMode
      : existing.avatarMode ?? DEFAULT_PROFILE_PREFS.avatarMode;
    const effectivePresetId = saveSnapshot?.profilePrefs
      ? prefPreset
      : existing.avatarPresetId ?? DEFAULT_PROFILE_PREFS.avatarPresetId;

    const needsSync =
      PLAYER_ID_REGEX.test(playerId) &&
      (existing.callsign !== callsign ||
        existing.equippedSkinId !== skinId ||
        (existing.googleDisplayName ?? '') !== googleDisplayName ||
        (existing.avatarUrl ?? '') !== avatarUrl ||
        existing.avatarMode !== effectiveAvatarMode ||
        existing.avatarPresetId !== effectivePresetId ||
        Boolean(publicStats));

    if (needsSync) {
      const dirRef = doc(db, 'playerDirectory', playerId);
      const batch = writeBatch(db);
      batch.update(profileRef, {
        callsign,
        equippedSkinId: skinId,
        googleDisplayName,
        avatarMode: effectiveAvatarMode,
        avatarUrl,
        avatarPresetId: effectivePresetId,
        appearance,
        ...(publicStats ? { publicStats } : {}),
        updatedAt: serverTimestamp(),
      });
      batch.update(dirRef, {
        callsign,
        equippedSkinId: skinId,
        googleDisplayName,
        avatarMode: effectiveAvatarMode,
        avatarUrl,
        avatarPresetId: effectivePresetId,
        updatedAt: serverTimestamp(),
      });
      try {
        await batch.commit();
        rulesDeploymentPendingFlag = false;
      } catch (error) {
        if (isPermissionDeniedError(error)) {
          rulesDeploymentPendingFlag = true;
          // Legacy deployed rules fallback: keep base 3 fields synced cleanly
          if (existing.callsign !== callsign || existing.equippedSkinId !== skinId) {
            const fallbackBatch = writeBatch(db);
            fallbackBatch.update(profileRef, {
              callsign,
              equippedSkinId: skinId,
              updatedAt: serverTimestamp(),
            });
            fallbackBatch.update(dirRef, {
              callsign,
              equippedSkinId: skinId,
              updatedAt: serverTimestamp(),
            });
            try {
              await fallbackBatch.commit();
            } catch (fallbackErr) {
              handleFirestoreError(fallbackErr, OperationType.UPDATE, profilePath);
            }
          }
        } else {
          handleFirestoreError(error, OperationType.UPDATE, profilePath);
        }
      }
    }

    return {
      uid,
      playerId,
      callsign,
      googleDisplayName,
      avatarMode: effectiveAvatarMode,
      avatarUrl,
      avatarPresetId: effectivePresetId,
      equippedSkinId: skinId,
      appearance,
      publicStats: publicStats ?? existing.publicStats,
      createdAt: existing.createdAt ?? toMillis(data.createdAt),
      updatedAt: Date.now(),
    };
  }

  for (let attempt = 0; attempt < 6; attempt++) {
    const candidateId = generateRandomPlayerId();
    const dirRef = doc(db, 'playerDirectory', candidateId);
    try {
      const existingDir = await getDoc(dirRef);
      if (existingDir.exists()) continue;
    } catch {
      // ignore and attempt atomic create
    }

    const batch = writeBatch(db);
    batch.set(profileRef, {
      uid,
      playerId: candidateId,
      callsign,
      googleDisplayName,
      avatarMode: prefMode,
      avatarUrl,
      avatarPresetId: prefPreset,
      equippedSkinId: skinId,
      appearance,
      ...(publicStats ? { publicStats } : {}),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(dirRef, {
      uid,
      playerId: candidateId,
      callsign,
      googleDisplayName,
      avatarMode: prefMode,
      avatarUrl,
      avatarPresetId: prefPreset,
      equippedSkinId: skinId,
      updatedAt: serverTimestamp(),
    });

    try {
      await batch.commit();
      rulesDeploymentPendingFlag = false;
      return {
        uid,
        playerId: candidateId,
        callsign,
        googleDisplayName,
        avatarMode: prefMode,
        avatarUrl,
        avatarPresetId: prefPreset,
        equippedSkinId: skinId,
        appearance,
        publicStats,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      };
    } catch (error) {
      if (isPermissionDeniedError(error)) {
        rulesDeploymentPendingFlag = true;
        // Legacy deployed rules fallback
        const fallbackBatch = writeBatch(db);
        fallbackBatch.set(profileRef, {
          uid,
          playerId: candidateId,
          callsign,
          equippedSkinId: skinId,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        fallbackBatch.set(dirRef, {
          uid,
          playerId: candidateId,
          callsign,
          equippedSkinId: skinId,
          updatedAt: serverTimestamp(),
        });
        try {
          await fallbackBatch.commit();
          return {
            uid,
            playerId: candidateId,
            callsign,
            googleDisplayName,
            avatarMode: prefMode,
            avatarUrl,
            avatarPresetId: prefPreset,
            equippedSkinId: skinId,
            appearance,
            publicStats,
            createdAt: Date.now(),
            updatedAt: Date.now(),
          };
        } catch (fallbackErr) {
          if (attempt === 5) {
            handleFirestoreError(fallbackErr, OperationType.CREATE, profilePath);
          }
        }
      } else if (attempt === 5) {
        handleFirestoreError(error, OperationType.CREATE, profilePath);
      }
    }
  }

  throw new Error('Could not allocate a unique Player ID.');
}

export async function syncProfileMetadata(
  profile: PlayerProfile,
  nextCallsign: string,
  nextAppearanceOrSkinId: string | PlayerAppearance,
  opts?: {
    avatarMode?: ProfileAvatarMode;
    avatarPresetId?: AvatarPresetId;
    publicStats?: PublicPlayerStats;
    googleDisplayName?: string;
    avatarUrl?: string;
  },
): Promise<PlayerProfile> {
  const callsign = sanitizeCallsignInput(nextCallsign, profile.callsign);
  const appearance = sanitizeAppearanceForFirestore(
    typeof nextAppearanceOrSkinId === 'string'
      ? {
          ...(profile.appearance ?? DEFAULT_APPEARANCE),
          skinId: pickValidId(nextAppearanceOrSkinId, VALID_SKIN_IDS, DEFAULT_APPEARANCE.skinId),
        }
      : nextAppearanceOrSkinId,
  );
  const skinId = appearance.skinId;
  const avatarMode = opts?.avatarMode ?? profile.avatarMode ?? 'google';
  const avatarPresetId = opts?.avatarPresetId ?? profile.avatarPresetId ?? 'vanguard-crest';
  const googleDisplayName =
    opts?.googleDisplayName !== undefined
      ? sanitizeGoogleDisplayName(opts.googleDisplayName)
      : profile.googleDisplayName ?? '';
  const avatarUrl =
    opts?.avatarUrl !== undefined
      ? sanitizeAvatarUrl(opts.avatarUrl)
      : profile.avatarUrl ?? '';
  const publicStats = opts?.publicStats ?? profile.publicStats;

  const profileRef = doc(db, 'players', profile.uid);
  const dirRef = doc(db, 'playerDirectory', profile.playerId);
  const batch = writeBatch(db);
  batch.update(profileRef, {
    callsign,
    equippedSkinId: skinId,
    googleDisplayName,
    avatarMode,
    avatarUrl,
    avatarPresetId,
    appearance,
    ...(publicStats ? { publicStats } : {}),
    updatedAt: serverTimestamp(),
  });
  batch.update(dirRef, {
    callsign,
    equippedSkinId: skinId,
    googleDisplayName,
    avatarMode,
    avatarUrl,
    avatarPresetId,
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
    rulesDeploymentPendingFlag = false;
  } catch (error) {
    if (isPermissionDeniedError(error)) {
      rulesDeploymentPendingFlag = true;
      if (callsign !== profile.callsign || skinId !== profile.equippedSkinId) {
        const fallbackBatch = writeBatch(db);
        fallbackBatch.update(profileRef, {
          callsign,
          equippedSkinId: skinId,
          updatedAt: serverTimestamp(),
        });
        fallbackBatch.update(dirRef, {
          callsign,
          equippedSkinId: skinId,
          updatedAt: serverTimestamp(),
        });
        try {
          await fallbackBatch.commit();
        } catch (fallbackErr) {
          handleFirestoreError(fallbackErr, OperationType.UPDATE, `players/${profile.uid}`);
        }
      }
    } else {
      handleFirestoreError(error, OperationType.UPDATE, `players/${profile.uid}`);
    }
  }

  return {
    ...profile,
    callsign,
    googleDisplayName,
    avatarMode,
    avatarUrl,
    avatarPresetId,
    equippedSkinId: skinId,
    appearance,
    publicStats,
    updatedAt: Date.now(),
  };
}

export async function fetchPublicPlayerProfile(uid: string): Promise<PlayerProfile | null> {
  if (!uid || !VALID_ID_REGEX.test(uid)) return null;
  const path = `players/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'players', uid));
    if (!snap.exists()) return null;
    return extractPublicPlayerProfile(uid, snap.data() as Record<string, unknown>);
  } catch (error) {
    if (isPermissionDeniedError(error)) {
      rulesDeploymentPendingFlag = true;
      return null;
    }
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function loadPrivateProgressFromCloud(
  uid: string,
): Promise<{ save: SaveData; nickname?: string } | null> {
  if (!uid || !VALID_ID_REGEX.test(uid)) return null;
  const path = `players/${uid}/private/progress`;
  try {
    const snap = await getDoc(doc(db, 'players', uid, 'private', 'progress'));
    if (!snap.exists()) return null;
    const data = snap.data() as Record<string, unknown>;
    const hydrated = hydrateSaveObject(data as Partial<SaveData>);
    const prefs = data.profilePrefs as { playerNickname?: string } | undefined;
    const nickname =
      prefs && typeof prefs.playerNickname === 'string' && prefs.playerNickname.trim()
        ? sanitizeCallsignInput(prefs.playerNickname)
        : undefined;
    return { save: hydrated, nickname };
  } catch (error) {
    if (isPermissionDeniedError(error)) {
      rulesDeploymentPendingFlag = true;
      return null;
    }
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function syncPrivateProgressToCloud(
  uid: string,
  save: SaveData,
  playerNickname: string,
): Promise<boolean> {
  if (!uid || !VALID_ID_REGEX.test(uid)) return false;
  const path = `players/${uid}/private/progress`;
  const payload = {
    uid,
    coins: Math.max(0, Math.min(100_000_000, Math.floor(save.coins))),
    crystals: Math.max(0, Math.min(10_000_000, Math.floor(save.crystals))),
    highestUnlocked: Math.max(1, Math.min(100, Math.floor(save.highestUnlocked))),
    levelStats: save.levelStats ?? {},
    bossStats: save.bossStats ?? {},
    coopStats: save.coopStats ?? {},
    defeatedBossIds: (save.defeatedBossIds ?? []).slice(0, 20),
    unlockedPowers: (save.unlockedPowers ?? []).slice(0, 10),
    ownedItemIds: (save.ownedItemIds ?? []).slice(0, 120),
    equipped: sanitizeAppearanceForFirestore(save.equipped),
    dailyRewards: {
      currentDay: save.dailyRewards.currentDay,
      lastClaimDate: save.dailyRewards.lastClaimDate,
      claimedDaysInCycle: (save.dailyRewards.claimedDaysInCycle ?? []).slice(0, 7),
      totalClaims: save.dailyRewards.totalClaims,
    },
    claimedAchievements: (save.claimedAchievements ?? []).slice(0, 60),
    claimedClearBonuses: (save.claimedClearBonuses ?? []).slice(0, 140),
    claimedStarRewards: save.claimedStarRewards ?? {},
    claimedCoinIds: (save.claimedCoinIds ?? []).slice(0, 1200),
    claimedCrystalIds: (save.claimedCrystalIds ?? []).slice(0, 600),
    stats: {
      totalCoinsCollected: save.stats.totalCoinsCollected,
      totalCoinsEarned: save.stats.totalCoinsEarned,
      totalCrystalsCollected: save.stats.totalCrystalsCollected,
      totalGravityShifts: save.stats.totalGravityShifts,
      zeroDeathClears: save.stats.zeroDeathClears,
      usedGravityDirs: save.stats.usedGravityDirs,
      totalPlayTimeSec: Math.max(0, Math.floor(save.stats.totalPlayTimeSec ?? 0)),
    },
    recentCompletedLevels: sanitizeRecentCompletedLevels(save.recentCompletedLevels, 8),
    profilePrefs: {
      avatarMode: sanitizeAvatarMode(save.profilePrefs?.avatarMode),
      avatarPresetId: sanitizeAvatarPresetId(save.profilePrefs?.avatarPresetId),
      nicknameCustomized: Boolean(save.profilePrefs?.nicknameCustomized),
      playerNickname: sanitizeCallsignInput(playerNickname),
    },
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'players', uid, 'private', 'progress'), payload);
    rulesDeploymentPendingFlag = false;
    return true;
  } catch (error) {
    if (isPermissionDeniedError(error)) {
      rulesDeploymentPendingFlag = true;
      return false;
    }
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function lookupPlayerById(rawInput: string): Promise<PlayerDirectoryEntry | null> {
  const playerId = normalizePlayerIdInput(rawInput);
  if (!PLAYER_ID_REGEX.test(playerId)) {
    throw new Error('Enter a valid Player ID (example: GRV-7K9P2M).');
  }

  const path = `playerDirectory/${playerId}`;
  try {
    const snap = await getDoc(doc(db, 'playerDirectory', playerId));
    if (!snap.exists()) return null;
    const data = snap.data();
    return {
      uid: String(data.uid),
      playerId: String(data.playerId),
      callsign: String(data.callsign),
      googleDisplayName: sanitizeGoogleDisplayName(
        typeof data.googleDisplayName === 'string' ? data.googleDisplayName : '',
      ),
      avatarMode: sanitizeAvatarMode(data.avatarMode),
      avatarUrl: sanitizeAvatarUrl(typeof data.avatarUrl === 'string' ? data.avatarUrl : ''),
      avatarPresetId: sanitizeAvatarPresetId(data.avatarPresetId),
      equippedSkinId: String(data.equippedSkinId ?? 'vanguard'),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function sendFriendRequest(
  myProfile: PlayerProfile,
  target: PlayerDirectoryEntry,
): Promise<void> {
  if (target.uid === myProfile.uid) {
    throw new Error('You cannot send a friend request to yourself.');
  }
  const [uidA, uidB] =
    myProfile.uid < target.uid
      ? [myProfile.uid, target.uid]
      : [target.uid, myProfile.uid];
  const pairId = `${uidA}_${uidB}`;

  try {
    const existingFriend = await getDoc(doc(db, 'friendships', pairId));
    if (existingFriend.exists()) {
      throw new Error(`${target.callsign} is already in your Friends list.`);
    }
    const existingReq = await getDoc(doc(db, 'friendRequests', pairId));
    if (existingReq.exists()) {
      const reqData = existingReq.data();
      if (reqData.fromUid === myProfile.uid) {
        throw new Error(`Friend request already sent to ${target.callsign}.`);
      }
      throw new Error(`${target.callsign} already sent you a friend request — check Pending Requests!`);
    }
  } catch (error) {
    if (error instanceof Error && !error.message.includes('Missing or insufficient permissions')) {
      throw error;
    }
    handleFirestoreError(error, OperationType.GET, `friendRequests/${pairId}`);
  }

  const path = `friendRequests/${pairId}`;
  try {
    await setDoc(doc(db, 'friendRequests', pairId), {
      pairId,
      uidA,
      uidB,
      fromUid: myProfile.uid,
      toUid: target.uid,
      fromPlayerId: myProfile.playerId,
      fromCallsign: sanitizeCallsignInput(myProfile.callsign),
      toPlayerId: target.playerId,
      toCallsign: sanitizeCallsignInput(target.callsign),
      status: 'pending',
      createdAt: serverTimestamp(),
    });
    multiplayerClient.notifyFriendEvent(target.uid, 'friend_request');
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function acceptFriendRequest(
  myProfile: PlayerProfile,
  req: FriendRequestRecord,
): Promise<void> {
  if (req.toUid !== myProfile.uid) {
    throw new Error('Only the recipient can accept this friend request.');
  }
  const isMyUidA = req.uidA === myProfile.uid;
  const playerAId = isMyUidA ? myProfile.playerId : req.fromPlayerId;
  const playerACallsign = isMyUidA
    ? sanitizeCallsignInput(myProfile.callsign)
    : sanitizeCallsignInput(req.fromCallsign);
  const playerBId = isMyUidA ? req.fromPlayerId : myProfile.playerId;
  const playerBCallsign = isMyUidA
    ? sanitizeCallsignInput(req.fromCallsign)
    : sanitizeCallsignInput(myProfile.callsign);

  const batch = writeBatch(db);
  batch.set(doc(db, 'friendships', req.pairId), {
    pairId: req.pairId,
    uidA: req.uidA,
    uidB: req.uidB,
    playerAId,
    playerACallsign,
    playerBId,
    playerBCallsign,
    acceptedBy: myProfile.uid,
    createdAt: serverTimestamp(),
  });
  batch.delete(doc(db, 'friendRequests', req.pairId));

  try {
    await batch.commit();
    multiplayerClient.notifyFriendEvent(req.fromUid, 'friend_accepted');
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `friendships/${req.pairId}`);
  }
}

export async function rejectOrCancelFriendRequest(pairId: string): Promise<void> {
  const path = `friendRequests/${pairId}`;
  try {
    await deleteDoc(doc(db, 'friendRequests', pairId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function removeFriendship(pairId: string, friendUid: string): Promise<void> {
  const path = `friendships/${pairId}`;
  try {
    await deleteDoc(doc(db, 'friendships', pairId));
    multiplayerClient.notifyFriendEvent(friendUid, 'friend_removed');
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function sendGameInvitation(
  myProfile: PlayerProfile,
  friendUid: string,
  roomCode: string,
  levelNumber: number,
): Promise<string> {
  if (!ROOM_CODE_REGEX.test(roomCode)) {
    throw new Error('Invalid 6-digit multiplayer room code.');
  }
  const safeLevel = Math.max(1, Math.min(100, Math.round(levelNumber)));
  const pairId = orderedPairId(myProfile.uid, friendUid);
  const inviteId = `inv_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
  const path = `gameInvites/${inviteId}`;

  try {
    await setDoc(doc(db, 'gameInvites', inviteId), {
      inviteId,
      pairId,
      fromUid: myProfile.uid,
      toUid: friendUid,
      fromPlayerId: myProfile.playerId,
      fromCallsign: sanitizeCallsignInput(myProfile.callsign),
      roomCode,
      levelNumber: safeLevel,
      status: 'pending',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    multiplayerClient.sendGameInvitePush(friendUid, inviteId, roomCode, safeLevel);
    return inviteId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function respondToGameInvitation(
  invite: GameInviteRecord,
  response: 'accepted' | 'declined',
): Promise<void> {
  const path = `gameInvites/${invite.inviteId}`;
  try {
    await updateDoc(doc(db, 'gameInvites', invite.inviteId), {
      status: response,
      updatedAt: serverTimestamp(),
    });
    multiplayerClient.respondGameInvitePush(
      invite.fromUid,
      invite.inviteId,
      response,
      invite.roomCode,
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function recordRecentTeammate(
  myUid: string,
  peer: {
    uid: string;
    playerId: string;
    callsign: string;
    skinId: string;
    levelNumber: number;
    roomCode: string;
  },
): Promise<void> {
  if (
    !myUid ||
    !peer.uid ||
    peer.uid === myUid ||
    !PLAYER_ID_REGEX.test(peer.playerId) ||
    !ROOM_CODE_REGEX.test(peer.roomCode)
  ) {
    return;
  }
  const path = `players/${myUid}/recentPlayers/${peer.uid}`;
  try {
    await setDoc(doc(db, 'players', myUid, 'recentPlayers', peer.uid), {
      peerUid: peer.uid,
      peerPlayerId: peer.playerId,
      peerCallsign: sanitizeCallsignInput(peer.callsign),
      peerSkinId: sanitizeSkinIdInput(peer.skinId),
      lastLevelNumber: Math.max(1, Math.min(100, Math.round(peer.levelNumber))),
      lastRoomCode: peer.roomCode,
      lastPlayedAt: serverTimestamp(),
    });
  } catch {
    // non-fatal background telemetry for recent players
  }
}

export interface SocialSubscriptionsCallbacks {
  onFriends: (friends: FriendshipRecord[]) => void;
  onIncomingRequests: (requests: FriendRequestRecord[]) => void;
  onOutgoingRequests: (requests: FriendRequestRecord[]) => void;
  onIncomingInvites: (invites: GameInviteRecord[]) => void;
  onOutgoingInvites: (invites: GameInviteRecord[]) => void;
  onRecentPlayers: (recent: RecentPlayerRecord[]) => void;
  onError: (message: string) => void;
}

export function subscribeToSocialGraph(
  uid: string,
  callbacks: SocialSubscriptionsCallbacks,
): () => void {
  const mapFriendsA = new Map<string, FriendshipRecord>();
  const mapFriendsB = new Map<string, FriendshipRecord>();
  const profileCache = new Map<
    string,
    {
      callsign: string;
      skinId: string;
      googleDisplayName: string;
      avatarMode: ProfileAvatarMode;
      avatarUrl: string;
      avatarPresetId: AvatarPresetId;
    }
  >();

  const emitFriends = () => {
    const merged = new Map<string, FriendshipRecord>();
    for (const [k, v] of mapFriendsA.entries()) merged.set(k, v);
    for (const [k, v] of mapFriendsB.entries()) merged.set(k, v);
    const list = Array.from(merged.values()).map((f) => {
      const cached = profileCache.get(f.friendUid);
      return cached
        ? {
            ...f,
            friendCallsign: cached.callsign,
            friendSkinId: cached.skinId,
            friendGoogleDisplayName: cached.googleDisplayName,
            friendAvatarMode: cached.avatarMode,
            friendAvatarUrl: cached.avatarUrl,
            friendAvatarPresetId: cached.avatarPresetId,
          }
        : f;
    });
    list.sort((a, b) => a.friendCallsign.localeCompare(b.friendCallsign));
    callbacks.onFriends(list);

    const friendUids = list.map((f) => f.friendUid);
    multiplayerClient.subscribeFriendPresence(friendUids);

    // Refresh live friend profile callsigns, avatars, and skins in background
    for (const f of list) {
      if (!profileCache.has(f.friendUid)) {
        void getDoc(doc(db, 'players', f.friendUid))
          .then((snap) => {
            if (snap.exists()) {
              const prof = extractPublicPlayerProfile(
                f.friendUid,
                snap.data() as Record<string, unknown>,
              );
              profileCache.set(f.friendUid, {
                callsign: prof.callsign || f.friendCallsign,
                skinId: prof.equippedSkinId || 'vanguard',
                googleDisplayName: prof.googleDisplayName ?? '',
                avatarMode: prof.avatarMode ?? 'google',
                avatarUrl: prof.avatarUrl ?? '',
                avatarPresetId: prof.avatarPresetId ?? 'vanguard-crest',
              });
              const updated = Array.from(merged.values()).map((item) => {
                const c = profileCache.get(item.friendUid);
                return c
                  ? {
                      ...item,
                      friendCallsign: c.callsign,
                      friendSkinId: c.skinId,
                      friendGoogleDisplayName: c.googleDisplayName,
                      friendAvatarMode: c.avatarMode,
                      friendAvatarUrl: c.avatarUrl,
                      friendAvatarPresetId: c.avatarPresetId,
                    }
                  : item;
              });
              updated.sort((a, b) => a.friendCallsign.localeCompare(b.friendCallsign));
              callbacks.onFriends(updated);
            }
          })
          .catch(() => {
            // ignore transient single-doc read errors
          });
      }
    }
  };

  const unsubFriendsA = onSnapshot(
    query(collection(db, 'friendships'), where('uidA', '==', uid)),
    (snap) => {
      mapFriendsA.clear();
      snap.forEach((docSnap) => {
        const d = docSnap.data();
        mapFriendsA.set(docSnap.id, {
          pairId: docSnap.id,
          friendUid: String(d.uidB),
          friendPlayerId: String(d.playerBId),
          friendCallsign: String(d.playerBCallsign),
          createdAtMs: toMillis(d.createdAt),
        });
      });
      emitFriends();
    },
    (err) => {
      callbacks.onError('Unable to sync friends list.');
      handleFirestoreError(err, OperationType.LIST, 'friendships');
    },
  );

  const unsubFriendsB = onSnapshot(
    query(collection(db, 'friendships'), where('uidB', '==', uid)),
    (snap) => {
      mapFriendsB.clear();
      snap.forEach((docSnap) => {
        const d = docSnap.data();
        mapFriendsB.set(docSnap.id, {
          pairId: docSnap.id,
          friendUid: String(d.uidA),
          friendPlayerId: String(d.playerAId),
          friendCallsign: String(d.playerACallsign),
          createdAtMs: toMillis(d.createdAt),
        });
      });
      emitFriends();
    },
    (err) => {
      callbacks.onError('Unable to sync friends list.');
      handleFirestoreError(err, OperationType.LIST, 'friendships');
    },
  );

  const mapReq = (docSnap: { id: string; data: () => Record<string, unknown> }): FriendRequestRecord => {
    const d = docSnap.data();
    return {
      pairId: docSnap.id,
      uidA: String(d.uidA),
      uidB: String(d.uidB),
      fromUid: String(d.fromUid),
      toUid: String(d.toUid),
      fromPlayerId: String(d.fromPlayerId),
      fromCallsign: String(d.fromCallsign),
      toPlayerId: String(d.toPlayerId),
      toCallsign: String(d.toCallsign),
      status: 'pending',
      createdAtMs: toMillis(d.createdAt),
    };
  };

  const unsubIncomingReq = onSnapshot(
    query(collection(db, 'friendRequests'), where('toUid', '==', uid)),
    (snap) => {
      const list: FriendRequestRecord[] = [];
      snap.forEach((docSnap) => list.push(mapReq(docSnap)));
      list.sort((a, b) => b.createdAtMs - a.createdAtMs);
      callbacks.onIncomingRequests(list);
    },
    (err) => {
      callbacks.onError('Unable to sync incoming friend requests.');
      handleFirestoreError(err, OperationType.LIST, 'friendRequests');
    },
  );

  const unsubOutgoingReq = onSnapshot(
    query(collection(db, 'friendRequests'), where('fromUid', '==', uid)),
    (snap) => {
      const list: FriendRequestRecord[] = [];
      snap.forEach((docSnap) => list.push(mapReq(docSnap)));
      list.sort((a, b) => b.createdAtMs - a.createdAtMs);
      callbacks.onOutgoingRequests(list);
    },
    (err) => {
      callbacks.onError('Unable to sync outgoing friend requests.');
      handleFirestoreError(err, OperationType.LIST, 'friendRequests');
    },
  );

  const mapInvite = (docSnap: { id: string; data: () => Record<string, unknown> }): GameInviteRecord => {
    const d = docSnap.data();
    return {
      inviteId: docSnap.id,
      pairId: String(d.pairId),
      fromUid: String(d.fromUid),
      toUid: String(d.toUid),
      fromPlayerId: String(d.fromPlayerId),
      fromCallsign: String(d.fromCallsign),
      roomCode: String(d.roomCode),
      levelNumber: Number(d.levelNumber ?? 1),
      status: (d.status as GameInviteRecord['status']) ?? 'pending',
      createdAtMs: toMillis(d.createdAt),
    };
  };

  const unsubIncomingInvites = onSnapshot(
    query(collection(db, 'gameInvites'), where('toUid', '==', uid)),
    (snap) => {
      const list: GameInviteRecord[] = [];
      snap.forEach((docSnap) => {
        const inv = mapInvite(docSnap);
        if (inv.status === 'pending') list.push(inv);
      });
      list.sort((a, b) => b.createdAtMs - a.createdAtMs);
      callbacks.onIncomingInvites(list);
    },
    (err) => {
      callbacks.onError('Unable to sync game invitations.');
      handleFirestoreError(err, OperationType.LIST, 'gameInvites');
    },
  );

  const unsubOutgoingInvites = onSnapshot(
    query(collection(db, 'gameInvites'), where('fromUid', '==', uid)),
    (snap) => {
      const list: GameInviteRecord[] = [];
      snap.forEach((docSnap) => {
        const inv = mapInvite(docSnap);
        if (inv.status === 'pending') list.push(inv);
      });
      list.sort((a, b) => b.createdAtMs - a.createdAtMs);
      callbacks.onOutgoingInvites(list);
    },
    (err) => {
      callbacks.onError('Unable to sync sent game invitations.');
      handleFirestoreError(err, OperationType.LIST, 'gameInvites');
    },
  );

  const unsubRecent = onSnapshot(
    collection(db, 'players', uid, 'recentPlayers'),
    (snap) => {
      const list: RecentPlayerRecord[] = [];
      snap.forEach((docSnap) => {
        const d = docSnap.data();
        list.push({
          peerUid: docSnap.id,
          peerPlayerId: String(d.peerPlayerId),
          peerCallsign: String(d.peerCallsign),
          peerSkinId: String(d.peerSkinId ?? 'vanguard'),
          lastLevelNumber: Number(d.lastLevelNumber ?? 1),
          lastRoomCode: String(d.lastRoomCode ?? '000000'),
          lastPlayedAtMs: toMillis(d.lastPlayedAt),
        });
      });
      list.sort((a, b) => b.lastPlayedAtMs - a.lastPlayedAtMs);
      callbacks.onRecentPlayers(list.slice(0, 25));
    },
    (err) => {
      callbacks.onError('Unable to sync recent players.');
      handleFirestoreError(err, OperationType.LIST, `players/${uid}/recentPlayers`);
    },
  );

  return () => {
    unsubFriendsA();
    unsubFriendsB();
    unsubIncomingReq();
    unsubOutgoingReq();
    unsubIncomingInvites();
    unsubOutgoingInvites();
    unsubRecent();
  };
}
