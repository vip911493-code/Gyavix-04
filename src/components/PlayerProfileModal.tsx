import React, { useEffect, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { User as FirebaseUser } from 'firebase/auth';
import {
  ArrowLeft,
  Award,
  Check,
  CheckCircle2,
  Clock,
  Cloud,
  Coins,
  Copy,
  Edit3,
  Gem,
  Layers,
  LogIn,
  LogOut,
  ShieldCheck,
  Skull,
  Sparkles,
  Star,
  Timer,
  Unlock,
  User as UserIcon,
  X,
} from 'lucide-react';
import { BOSS_DEFS } from '../game/bosses';
import { ACHIEVEMENTS, DEFAULT_APPEARANCE, SHOP_ITEMS } from '../game/economy';
import {
  CALLSIGN_MAX_LEN,
  fetchPublicPlayerProfile,
  isFirestoreRulesDeploymentPending,
  PlayerProfile,
  sanitizeAvatarUrl,
  sanitizeCallsignInput,
  sanitizeGoogleDisplayName,
} from '../game/friendsService';
import { LEVELS } from '../game/levels';
import { PresenceInfo } from '../game/multiplayerTypes';
import {
  buildPublicStatsSnapshot,
  DEFAULT_PROFILE_PREFS,
  formatPlayTime,
  VALID_AVATAR_PRESET_IDS,
} from '../game/storage';
import {
  AvatarPresetId,
  PlayerAppearance,
  ProfileAvatarMode,
  PublicPlayerStats,
  RecentCompletedLevel,
  SaveData,
} from '../game/types';
import { CharacterPreviewCanvas } from './CharacterPreviewCanvas';
import { AVATAR_PRESET_META, PlayerAvatar } from './PlayerAvatar';

export interface InspectProfileTarget {
  uid: string;
  playerId?: string;
  callsign?: string;
  googleDisplayName?: string;
  avatarMode?: ProfileAvatarMode;
  avatarUrl?: string;
  avatarPresetId?: AvatarPresetId;
  equippedSkinId?: string;
}

interface PlayerProfileModalProps {
  authReady: boolean;
  authUser: FirebaseUser | null;
  myProfile: PlayerProfile | null;
  playerName: string;
  saveData: SaveData;
  inspectTarget?: InspectProfileTarget | null;
  presenceByUid?: Record<string, PresenceInfo>;
  onSaveProfileEdit: (payload: {
    nickname: string;
    avatarMode: ProfileAvatarMode;
    avatarPresetId: AvatarPresetId;
  }) => Promise<void>;
  onSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onBackToFriends?: () => void;
  onClose: () => void;
}

function formatClearDuration(seconds: number): string {
  const s = Math.max(0, seconds);
  if (s >= 60) {
    const mins = Math.floor(s / 60);
    const rem = Math.floor(s % 60);
    return `${mins}:${String(rem).padStart(2, '0')}`;
  }
  return `${s.toFixed(1)}s`;
}

function formatCompletedAgo(ms: number): string {
  if (!ms || ms <= 0) return 'Recently';
  const diffSec = Math.max(0, Math.floor((Date.now() - ms) / 1000));
  if (diffSec < 60) return 'Just now';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  return new Date(ms).toLocaleDateString();
}

export const PlayerProfileModal: React.FC<PlayerProfileModalProps> = ({
  authReady,
  authUser,
  myProfile,
  playerName,
  saveData,
  inspectTarget = null,
  presenceByUid = {},
  onSaveProfileEdit,
  onSignIn,
  onSignOut,
  onBackToFriends,
  onClose,
}) => {
  const isSelf = !inspectTarget || inspectTarget.uid === myProfile?.uid;

  const [peerProfile, setPeerProfile] = useState<PlayerProfile | null>(null);
  const [peerLoading, setPeerLoading] = useState(false);
  const [peerError, setPeerError] = useState<string | null>(null);

  const [editing, setEditing] = useState(false);
  const [editNickname, setEditNickname] = useState(playerName);
  const [editAvatarMode, setEditAvatarMode] = useState<ProfileAvatarMode>(
    saveData.profilePrefs?.avatarMode ?? DEFAULT_PROFILE_PREFS.avatarMode,
  );
  const [editPresetId, setEditPresetId] = useState<AvatarPresetId>(
    saveData.profilePrefs?.avatarPresetId ?? DEFAULT_PROFILE_PREFS.avatarPresetId,
  );
  const [savingEdit, setSavingEdit] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [copiedId, setCopiedId] = useState(false);

  useEffect(() => {
    setEditNickname(playerName);
  }, [playerName]);

  useEffect(() => {
    setEditAvatarMode(saveData.profilePrefs?.avatarMode ?? DEFAULT_PROFILE_PREFS.avatarMode);
    setEditPresetId(
      saveData.profilePrefs?.avatarPresetId ?? DEFAULT_PROFILE_PREFS.avatarPresetId,
    );
  }, [saveData.profilePrefs?.avatarMode, saveData.profilePrefs?.avatarPresetId]);

  useEffect(() => {
    if (isSelf || !inspectTarget?.uid) {
      setPeerProfile(null);
      setPeerLoading(false);
      setPeerError(null);
      return;
    }

    let cancelled = false;
    setPeerLoading(true);
    setPeerError(null);
    void fetchPublicPlayerProfile(inspectTarget.uid)
      .then((loaded) => {
        if (cancelled) return;
        setPeerProfile(loaded);
        if (!loaded) {
          setPeerError('Public stats will appear once this pilot updates their profile.');
        }
      })
      .catch(() => {
        if (!cancelled) {
          setPeerError('Unable to load pilot public profile right now.');
        }
      })
      .finally(() => {
        if (!cancelled) setPeerLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isSelf, inspectTarget?.uid]);

  const selfPublicStats = useMemo(() => buildPublicStatsSnapshot(saveData), [saveData]);

  const activeData = useMemo(() => {
    if (isSelf) {
      const googleName = sanitizeGoogleDisplayName(
        authUser?.displayName ?? myProfile?.googleDisplayName,
      );
      const googlePhoto = sanitizeAvatarUrl(
        authUser?.photoURL ?? myProfile?.avatarUrl,
      );
      return {
        uid: myProfile?.uid ?? null,
        playerId: myProfile?.playerId ?? null,
        displayName: playerName,
        googleDisplayName: googleName,
        avatarUrl: googlePhoto,
        avatarMode: editing
          ? editAvatarMode
          : saveData.profilePrefs?.avatarMode ??
            myProfile?.avatarMode ??
            DEFAULT_PROFILE_PREFS.avatarMode,
        avatarPresetId: editing
          ? editPresetId
          : saveData.profilePrefs?.avatarPresetId ??
            myProfile?.avatarPresetId ??
            DEFAULT_PROFILE_PREFS.avatarPresetId,
        appearance: saveData.equipped,
        stats: selfPublicStats,
        recentLevels: (saveData.recentCompletedLevels ?? []).slice(0, 8),
        presence: undefined as PresenceInfo | undefined,
      };
    }

    const p = peerProfile;
    const appearance: PlayerAppearance = p?.appearance ?? {
      ...DEFAULT_APPEARANCE,
      skinId: (p?.equippedSkinId ??
        inspectTarget?.equippedSkinId ??
        'vanguard') as PlayerAppearance['skinId'],
    };
    const stats: PublicPlayerStats = p?.publicStats ?? {
      levelsCompleted: 0,
      highestUnlocked: 1,
      totalStars: 0,
      coins: 0,
      crystals: 0,
      bossesDefeated: 0,
      achievementsUnlocked: 0,
      totalPlayTimeSec: 0,
      recentCompleted: [],
    };
    return {
      uid: inspectTarget?.uid ?? null,
      playerId: p?.playerId ?? inspectTarget?.playerId ?? null,
      displayName: p?.callsign ?? inspectTarget?.callsign ?? 'Pilot',
      googleDisplayName: sanitizeGoogleDisplayName(
        p?.googleDisplayName ?? inspectTarget?.googleDisplayName,
      ),
      avatarUrl: sanitizeAvatarUrl(p?.avatarUrl ?? inspectTarget?.avatarUrl),
      avatarMode: p?.avatarMode ?? inspectTarget?.avatarMode ?? 'google',
      avatarPresetId:
        p?.avatarPresetId ?? inspectTarget?.avatarPresetId ?? 'vanguard-crest',
      appearance,
      stats,
      recentLevels: stats.recentCompleted,
      presence: inspectTarget?.uid ? presenceByUid[inspectTarget.uid] : undefined,
    };
  }, [
    isSelf,
    authUser,
    myProfile,
    playerName,
    editing,
    editAvatarMode,
    editPresetId,
    saveData,
    selfPublicStats,
    peerProfile,
    inspectTarget,
    presenceByUid,
  ]);

  const completionPct = Math.round(
    (Math.min(LEVELS.length, activeData.stats.levelsCompleted) / LEVELS.length) * 100,
  );
  const equippedSkinName =
    SHOP_ITEMS.find((i) => i.skinId === activeData.appearance.skinId)?.name ??
    'Aegis Vanguard';
  const rulesPending = isFirestoreRulesDeploymentPending();

  const handleCopyId = async () => {
    if (!activeData.playerId) return;
    try {
      await navigator.clipboard.writeText(activeData.playerId);
      setCopiedId(true);
      window.setTimeout(() => setCopiedId(false), 1800);
    } catch {
      // ignore clipboard restrictions
    }
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedNickname = sanitizeCallsignInput(editNickname, playerName);
    setSavingEdit(true);
    setFeedback(null);
    try {
      await onSaveProfileEdit({
        nickname: cleanedNickname,
        avatarMode: editAvatarMode,
        avatarPresetId: editPresetId,
      });
      setEditing(false);
      setFeedback({ type: 'ok', text: 'Pilot profile updated!' });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to save profile changes.',
      });
    } finally {
      setSavingEdit(false);
    }
  };

  const handleSignInClick = async () => {
    setAuthBusy(true);
    setFeedback(null);
    try {
      await onSignIn();
      setFeedback({
        type: 'ok',
        text: 'Google account linked & cloud progress synced!',
      });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Google Sign-In failed.',
      });
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSignOutClick = async () => {
    setAuthBusy(true);
    setFeedback(null);
    try {
      await onSignOut();
      setEditing(false);
      setFeedback({ type: 'ok', text: 'Signed out. Local save preserved.' });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Sign-Out failed.',
      });
    } finally {
      setAuthBusy(false);
    }
  };

  const statusValue = activeData.presence?.status;

  return (
    <div className="fixed inset-0 z-40 safe-area-screen flex items-center justify-center bg-[#04070e]/92">
      <motion.div
        initial={{ opacity: 0, y: 16, scale: 0.96 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
        className="relative w-full max-w-5xl max-h-[95%] flex flex-col bg-gradient-to-b from-[#0b152b] via-[#081020] to-[#060b18] border border-cyan-400/45 rounded-2xl p-4 sm:p-6 shadow-[0_0_65px_rgba(34,211,238,0.22)] overflow-hidden"
      >
        {/* Top-Right Close Button */}
        <button
          type="button"
          onClick={onClose}
          aria-label="Close player profile"
          className="absolute top-3.5 right-3.5 z-20 flex items-center justify-center w-10 h-10 rounded-full bg-[#0e1c36] hover:bg-rose-500/25 border border-slate-600/80 hover:border-rose-400 text-slate-100 hover:text-white active:scale-90 transition-all cursor-pointer touch-manipulation"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Header */}
        <div className="pr-12 pb-3 border-b border-cyan-500/20 flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2.5">
            {onBackToFriends && (
              <button
                type="button"
                onClick={onBackToFriends}
                className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#0d1a32] hover:bg-[#132544] border border-cyan-400/40 text-cyan-200 font-display font-bold text-xs cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Friends</span>
              </button>
            )}
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-cyan-500/25 to-violet-500/25 border border-cyan-400/50 flex items-center justify-center shrink-0">
              <UserIcon className="w-5 h-5 text-cyan-300" />
            </div>
            <div>
              <div className="text-[11px] font-display font-semibold tracking-wider text-cyan-400">
                {isSelf ? 'PILOT DOSSIER · CLOUD PROFILE' : 'PUBLIC PILOT DOSSIER · FRIENDS NETWORK'}
              </div>
              <h2 className="font-display font-bold text-lg sm:text-xl text-slate-100 leading-tight">
                {isSelf ? 'PLAYER PROFILE' : `${activeData.displayName.toUpperCase()} PROFILE`}
              </h2>
            </div>
          </div>

          {isSelf && (
            <div className="flex items-center gap-2">
              {authReady && authUser ? (
                <>
                  <div className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-500/12 border border-emerald-400/45 text-emerald-200 text-xs font-semibold">
                    <Cloud className="w-3.5 h-3.5 text-emerald-300" />
                    <span>Google Cloud Synced</span>
                  </div>
                  <button
                    type="button"
                    disabled={authBusy}
                    onClick={() => void handleSignOutClick()}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0d1a32] hover:bg-rose-500/20 border border-slate-700 hover:border-rose-400/55 text-slate-200 hover:text-rose-200 font-display font-semibold text-xs cursor-pointer"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>Sign Out</span>
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  disabled={!authReady || authBusy}
                  onClick={() => void handleSignInClick()}
                  className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-gradient-to-r from-cyan-400 to-sky-500 hover:from-cyan-300 hover:to-sky-400 disabled:opacity-50 text-slate-950 font-display font-bold text-xs tracking-wide cursor-pointer active:scale-95"
                >
                  <LogIn className="w-3.5 h-3.5" />
                  <span>{authBusy ? 'SIGNING IN...' : 'SIGN IN WITH GOOGLE'}</span>
                </button>
              )}
            </div>
          )}
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 min-h-0 scroll-area pr-1 mt-3.5 space-y-4">
          {feedback && (
            <div
              className={`flex items-center justify-between gap-2 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm border ${
                feedback.type === 'ok'
                  ? 'bg-emerald-500/15 border-emerald-400/55 text-emerald-100'
                  : 'bg-rose-500/15 border-rose-400/60 text-rose-100'
              }`}
            >
              <span>{feedback.text}</span>
              <button
                type="button"
                onClick={() => setFeedback(null)}
                aria-label="Dismiss notification"
                className="opacity-80 hover:opacity-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {isSelf && authUser && rulesPending && (
            <div className="rounded-xl bg-amber-500/12 border border-amber-400/45 px-3.5 py-2 text-xs text-amber-200">
              Firebase database rules update pending deployment: basic profile ID is active, and full cloud progress/stats sync activates once updated <code className="font-mono-num">firestore.rules</code> are published.
            </div>
          )}

          {!isSelf && peerLoading && (
            <div className="rounded-xl bg-[#0c172c] border border-cyan-500/35 p-4 text-center text-xs sm:text-sm text-cyan-200">
              Loading {activeData.displayName}&apos;s public game profile...
            </div>
          )}

          {!isSelf && peerError && (
            <div className="rounded-xl bg-amber-500/12 border border-amber-400/45 px-3.5 py-2.5 text-xs text-amber-100">
              {peerError}
            </div>
          )}

          {/* Top Grid: 3D Pilot Showcase (Left) + Identity & Progress (Right) */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            {/* Left: Interactive 3D Suit Pedestal */}
            <div className="lg:col-span-4 rounded-2xl bg-gradient-to-b from-[#0d1c38] via-[#091326] to-[#060c1a] border border-cyan-400/35 p-3 flex flex-col justify-between min-h-[220px] sm:min-h-[260px] relative overflow-hidden">
              <div className="flex items-center justify-between gap-2 z-10">
                <span className="text-[10px] font-display font-bold tracking-widest text-cyan-300">
                  3D PILOT LOADOUT
                </span>
                <span className="text-[11px] font-display font-semibold text-violet-200 px-2 py-0.5 rounded bg-violet-500/20 border border-violet-400/40 truncate max-w-[155px]">
                  {equippedSkinName}
                </span>
              </div>

              <div className="flex-1 min-h-[165px] relative">
                <CharacterPreviewCanvas appearance={activeData.appearance} />
              </div>

              <div className="text-[10px] text-center text-slate-400 pointer-events-none">
                Drag pilot suit to inspect 360°
              </div>
            </div>

            {/* Right: Identity Card + Progress Bar + Stats Grid */}
            <div className="lg:col-span-8 flex flex-col gap-3.5">
              {/* Identity Banner */}
              <div className="rounded-2xl bg-gradient-to-r from-[#0e1d3b] via-[#0d1733] to-[#12193a] border border-cyan-400/45 p-3.5 sm:p-4 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3.5 min-w-0">
                  <PlayerAvatar
                    avatarUrl={activeData.avatarUrl}
                    avatarMode={activeData.avatarMode}
                    avatarPresetId={activeData.avatarPresetId}
                    skinId={activeData.appearance.skinId}
                    displayName={activeData.displayName}
                    size="xl"
                    onlineStatus={statusValue}
                  />

                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-display font-bold text-xl sm:text-2xl text-white truncate">
                        {activeData.displayName}
                      </h3>
                      {activeData.googleDisplayName && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-cyan-500/15 border border-cyan-400/40 text-[11px] font-semibold text-cyan-200 truncate max-w-[200px]">
                          <ShieldCheck className="w-3 h-3 text-cyan-300 shrink-0" />
                          <span>Google: {activeData.googleDisplayName}</span>
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 mt-1.5">
                      {activeData.playerId ? (
                        <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#070f20] border border-cyan-400/45">
                          <span className="text-[10px] font-display font-semibold text-slate-400">
                            PLAYER ID
                          </span>
                          <span className="font-mono-num text-xs sm:text-sm font-bold tracking-wider text-cyan-300">
                            {activeData.playerId}
                          </span>
                          <button
                            type="button"
                            onClick={handleCopyId}
                            aria-label="Copy Player ID"
                            className="ml-0.5 text-slate-300 hover:text-white cursor-pointer"
                          >
                            {copiedId ? (
                              <Check className="w-3.5 h-3.5 text-emerald-400" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                          </button>
                        </div>
                      ) : (
                        <span className="text-xs text-slate-300">
                          Guest Pilot · Sign in with Google for unique ID &amp; cross-device sync
                        </span>
                      )}

                      {!isSelf && activeData.presence && (
                        <span
                          className={`text-xs font-display font-bold px-2 py-1 rounded-lg border ${
                            activeData.presence.status === 'in-game'
                              ? 'bg-amber-500/15 border-amber-400/50 text-amber-200'
                              : activeData.presence.status === 'online'
                                ? 'bg-emerald-500/15 border-emerald-400/50 text-emerald-200'
                                : 'bg-slate-800 border-slate-700 text-slate-400'
                          }`}
                        >
                          {activeData.presence.status === 'in-game'
                            ? `IN-GAME${activeData.presence.levelNumber ? ` · Sector ${String(activeData.presence.levelNumber).padStart(2, '0')}` : ''}`
                            : activeData.presence.status === 'online'
                              ? 'ONLINE'
                              : 'OFFLINE'}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {isSelf && (
                  <button
                    type="button"
                    onClick={() => setEditing((v) => !v)}
                    className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl border font-display font-bold text-xs tracking-wide cursor-pointer transition-all ${
                      editing
                        ? 'bg-violet-500/25 border-violet-400 text-violet-100'
                        : 'bg-[#091326] hover:bg-[#122242] border-cyan-400/50 text-cyan-200'
                    }`}
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    <span>{editing ? 'CLOSE EDITOR' : 'EDIT PROFILE'}</span>
                  </button>
                )}
              </div>

              {/* Inline Profile Editor (Self Only) */}
              {isSelf && editing && (
                <form
                  onSubmit={(e) => void handleSaveEdit(e)}
                  className="rounded-2xl bg-[#0c1832] border border-violet-400/55 p-4 space-y-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="text-xs font-display font-bold tracking-wider text-violet-300">
                      CUSTOMIZE IN-GAME NICKNAME &amp; AVATAR
                    </div>
                    {authUser?.displayName && (
                      <button
                        type="button"
                        onClick={() =>
                          setEditNickname(sanitizeCallsignInput(authUser.displayName ?? playerName))
                        }
                        className="text-[11px] font-semibold text-cyan-300 hover:text-cyan-200 cursor-pointer"
                      >
                        Use Google Name
                      </button>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="profile-edit-nickname"
                      className="block text-[11px] font-semibold text-slate-300 mb-1"
                    >
                      In-Game Nickname (1–{CALLSIGN_MAX_LEN} characters)
                    </label>
                    <input
                      id="profile-edit-nickname"
                      type="text"
                      maxLength={CALLSIGN_MAX_LEN}
                      value={editNickname}
                      onChange={(e) => setEditNickname(e.target.value)}
                      placeholder="Enter pilot nickname"
                      className="w-full px-3 py-2 rounded-xl bg-[#060d1c] border border-violet-400/45 focus:border-cyan-300 focus:outline-none font-display font-semibold text-sm text-white"
                    />
                  </div>

                  <div>
                    <div className="text-[11px] font-semibold text-slate-300 mb-1.5">
                      Avatar Selection
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      {/* Google Photo Option */}
                      <button
                        type="button"
                        onClick={() => setEditAvatarMode('google')}
                        className={`flex items-center gap-2 p-2 rounded-xl border text-left transition-all cursor-pointer ${
                          editAvatarMode === 'google'
                            ? 'bg-cyan-500/20 border-cyan-300 text-white'
                            : 'bg-[#081224] border-slate-700 text-slate-300 hover:border-slate-500'
                        }`}
                      >
                        <PlayerAvatar
                          avatarUrl={authUser?.photoURL ?? myProfile?.avatarUrl}
                          avatarMode="google"
                          avatarPresetId={editPresetId}
                          skinId={saveData.equipped.skinId}
                          size="xs"
                        />
                        <div className="min-w-0">
                          <div className="font-display font-bold text-[11px] truncate">
                            Google Photo
                          </div>
                          <div className="text-[10px] text-slate-400 truncate">
                            {sanitizeAvatarUrl(authUser?.photoURL ?? myProfile?.avatarUrl)
                              ? 'Real photo'
                              : 'Game fallback'}
                          </div>
                        </div>
                      </button>

                      {/* Equipped Suit Option */}
                      <button
                        type="button"
                        onClick={() => setEditAvatarMode('suit')}
                        className={`flex items-center gap-2 p-2 rounded-xl border text-left transition-all cursor-pointer ${
                          editAvatarMode === 'suit'
                            ? 'bg-cyan-500/20 border-cyan-300 text-white'
                            : 'bg-[#081224] border-slate-700 text-slate-300 hover:border-slate-500'
                        }`}
                      >
                        <PlayerAvatar
                          avatarMode="suit"
                          skinId={saveData.equipped.skinId}
                          size="xs"
                        />
                        <div className="min-w-0">
                          <div className="font-display font-bold text-[11px] truncate">
                            Equipped Suit
                          </div>
                          <div className="text-[10px] text-slate-400 truncate">
                            {equippedSkinName}
                          </div>
                        </div>
                      </button>

                      {/* 6 Preset Pilot Emblems */}
                      {VALID_AVATAR_PRESET_IDS.map((presetId) => {
                        const meta = AVATAR_PRESET_META[presetId];
                        const selected =
                          editAvatarMode === 'preset' && editPresetId === presetId;
                        return (
                          <button
                            key={presetId}
                            type="button"
                            onClick={() => {
                              setEditAvatarMode('preset');
                              setEditPresetId(presetId);
                            }}
                            className={`flex items-center gap-2 p-2 rounded-xl border text-left transition-all cursor-pointer ${
                              selected
                                ? 'bg-violet-500/25 border-violet-300 text-white'
                                : 'bg-[#081224] border-slate-700 text-slate-300 hover:border-slate-500'
                            }`}
                          >
                            <PlayerAvatar
                              avatarMode="preset"
                              avatarPresetId={presetId}
                              size="xs"
                            />
                            <div className="font-display font-bold text-[11px] truncate">
                              {meta.label}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="flex items-center justify-end gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setEditing(false)}
                      className="px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 font-display font-semibold text-xs cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={savingEdit}
                      className="px-4 py-2 rounded-lg bg-gradient-to-r from-cyan-400 to-sky-500 hover:from-cyan-300 hover:to-sky-400 disabled:opacity-50 text-slate-950 font-display font-bold text-xs cursor-pointer"
                    >
                      {savingEdit ? 'SAVING...' : 'SAVE PROFILE'}
                    </button>
                  </div>
                </form>
              )}

              {/* Level Completion Progress Bar */}
              <div className="rounded-2xl bg-[#091429] border border-cyan-500/35 p-3.5">
                <div className="flex items-center justify-between gap-2 text-xs mb-2">
                  <span className="font-display font-bold tracking-wider text-cyan-200 flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-cyan-400" />
                    CAMPAIGN COMPLETION PROGRESS
                  </span>
                  <span className="font-mono-num font-bold text-white">
                    {activeData.stats.levelsCompleted}/{LEVELS.length} SECTORS ·{' '}
                    <span className="text-cyan-300">{completionPct}%</span>
                  </span>
                </div>
                <div className="w-full h-3 rounded-full bg-[#050a16] border border-slate-700/80 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-cyan-400 via-sky-400 to-violet-400 transition-all duration-500 shadow-[0_0_12px_rgba(34,211,238,0.65)]"
                    style={{ width: `${Math.max(2, completionPct)}%` }}
                  />
                </div>
              </div>

              {/* Public & Career Stats Grid (All 8 Required Metrics) */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div className="rounded-xl bg-[#0b162d] border border-cyan-500/35 p-3">
                  <div className="flex items-center gap-1.5 text-[10px] font-display font-semibold tracking-wider text-cyan-300">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>LEVELS CLEARED</span>
                  </div>
                  <div className="font-mono-num text-lg sm:text-xl font-bold text-white mt-1">
                    {activeData.stats.levelsCompleted}
                    <span className="text-xs text-slate-400">/{LEVELS.length}</span>
                  </div>
                </div>

                <div className="rounded-xl bg-[#0b162d] border border-sky-500/35 p-3">
                  <div className="flex items-center gap-1.5 text-[10px] font-display font-semibold tracking-wider text-sky-300">
                    <Unlock className="w-3.5 h-3.5" />
                    <span>UNLOCKED LEVEL</span>
                  </div>
                  <div className="font-mono-num text-lg sm:text-xl font-bold text-white mt-1">
                    Sector {String(activeData.stats.highestUnlocked).padStart(2, '0')}
                  </div>
                </div>

                <div className="rounded-xl bg-[#0b162d] border border-amber-400/35 p-3">
                  <div className="flex items-center gap-1.5 text-[10px] font-display font-semibold tracking-wider text-amber-300">
                    <Coins className="w-3.5 h-3.5" />
                    <span>TOTAL COINS</span>
                  </div>
                  <div className="font-mono-num text-lg sm:text-xl font-bold text-amber-200 mt-1">
                    {activeData.stats.coins.toLocaleString()}
                  </div>
                </div>

                <div className="rounded-xl bg-[#0b162d] border border-sky-400/35 p-3">
                  <div className="flex items-center gap-1.5 text-[10px] font-display font-semibold tracking-wider text-sky-300">
                    <Gem className="w-3.5 h-3.5" />
                    <span>TOTAL CRYSTALS</span>
                  </div>
                  <div className="font-mono-num text-lg sm:text-xl font-bold text-sky-200 mt-1">
                    {activeData.stats.crystals.toLocaleString()}
                  </div>
                </div>

                <div className="rounded-xl bg-[#0b162d] border border-rose-400/35 p-3">
                  <div className="flex items-center gap-1.5 text-[10px] font-display font-semibold tracking-wider text-rose-300">
                    <Skull className="w-3.5 h-3.5" />
                    <span>BOSSES DEFEATED</span>
                  </div>
                  <div className="font-mono-num text-lg sm:text-xl font-bold text-white mt-1">
                    {activeData.stats.bossesDefeated}
                    <span className="text-xs text-slate-400">/{BOSS_DEFS.length}</span>
                  </div>
                </div>

                <div className="rounded-xl bg-[#0b162d] border border-violet-400/35 p-3">
                  <div className="flex items-center gap-1.5 text-[10px] font-display font-semibold tracking-wider text-violet-300">
                    <Award className="w-3.5 h-3.5" />
                    <span>ACHIEVEMENTS</span>
                  </div>
                  <div className="font-mono-num text-lg sm:text-xl font-bold text-white mt-1">
                    {activeData.stats.achievementsUnlocked}
                    <span className="text-xs text-slate-400">/{ACHIEVEMENTS.length}</span>
                  </div>
                </div>

                <div className="rounded-xl bg-[#0b162d] border border-emerald-400/35 p-3">
                  <div className="flex items-center gap-1.5 text-[10px] font-display font-semibold tracking-wider text-emerald-300">
                    <Timer className="w-3.5 h-3.5" />
                    <span>TOTAL PLAY TIME</span>
                  </div>
                  <div className="font-mono-num text-lg sm:text-xl font-bold text-emerald-200 mt-1">
                    {formatPlayTime(activeData.stats.totalPlayTimeSec)}
                  </div>
                </div>

                <div className="rounded-xl bg-[#0b162d] border border-amber-300/35 p-3">
                  <div className="flex items-center gap-1.5 text-[10px] font-display font-semibold tracking-wider text-amber-200">
                    <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                    <span>CAMPAIGN STARS</span>
                  </div>
                  <div className="font-mono-num text-lg sm:text-xl font-bold text-white mt-1">
                    {activeData.stats.totalStars}
                    <span className="text-xs text-slate-400">/{LEVELS.length * 3}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Recently Completed Levels Section */}
          <div className="rounded-2xl bg-[#091326] border border-slate-700/80 p-3.5 sm:p-4">
            <div className="flex items-center justify-between gap-2 mb-2.5">
              <div className="flex items-center gap-2">
                <Layers className="w-4 h-4 text-cyan-300" />
                <h4 className="font-display font-bold text-xs sm:text-sm tracking-wider text-slate-100">
                  RECENTLY COMPLETED LEVELS
                </h4>
              </div>
              <span className="font-mono-num text-[11px] text-slate-400">
                {activeData.recentLevels.length} recorded
              </span>
            </div>

            {activeData.recentLevels.length === 0 ? (
              <div className="rounded-xl bg-[#060d1c] border border-slate-800 p-4 text-center text-xs text-slate-400">
                {isSelf
                  ? 'Complete any Sector, World Boss, or Co-op Mission to log your recent victories here!'
                  : 'No recent level completions synced yet.'}
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                {activeData.recentLevels.map((entry: RecentCompletedLevel) => (
                  <div
                    key={`${entry.levelId}-${entry.completedAtMs}`}
                    className="rounded-xl bg-[#0c1831] border border-cyan-500/25 px-3 py-2.5 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono-num text-[11px] font-bold text-cyan-300">
                          {entry.isBoss
                            ? `BOSS ${String(entry.levelNumber).padStart(2, '0')}`
                            : entry.isCoop
                              ? `CO-OP ${String(entry.levelNumber).padStart(2, '0')}`
                              : `SECTOR ${String(entry.levelNumber).padStart(2, '0')}`}
                        </span>
                        {entry.isBoss && (
                          <span className="text-[9px] font-display font-bold px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-200">
                            BOSS
                          </span>
                        )}
                        {entry.isCoop && (
                          <span className="text-[9px] font-display font-bold px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-200">
                            CO-OP
                          </span>
                        )}
                      </div>
                      <div className="font-display font-semibold text-xs text-white truncate mt-0.5">
                        {entry.levelName}
                      </div>
                      <div className="flex items-center gap-2 text-[10px] text-slate-400 mt-0.5">
                        <span className="inline-flex items-center gap-1 font-mono-num">
                          <Clock className="w-3 h-3 text-slate-400" />
                          {formatClearDuration(entry.clearTime)}
                        </span>
                        <span>·</span>
                        <span>{formatCompletedAgo(entry.completedAtMs)}</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-0.5 shrink-0">
                      {[1, 2, 3].map((idx) => (
                        <Star
                          key={idx}
                          className={`w-3.5 h-3.5 ${
                            idx <= entry.stars
                              ? 'text-amber-400 fill-amber-400'
                              : 'text-slate-700'
                          }`}
                        />
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </motion.div>
    </div>
  );
};
