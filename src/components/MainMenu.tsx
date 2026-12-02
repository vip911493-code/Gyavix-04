import React, { useState } from 'react';
import { motion } from 'motion/react';
import {
  Award,
  CheckCircle2,
  Coins,
  Gem,
  Gift,
  Globe2,
  Layers,
  Maximize2,
  Minimize2,
  Play,
  Settings,
  ShoppingBag,
  Skull,
  Star,
  User,
  UserPlus,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { BOSS_DEFS } from '../game/bosses';
import { isFullscreenSupported, ViewportState } from '../game/fullscreen';
import { LEVELS } from '../game/levels';
import { RoomMode } from '../game/multiplayerTypes';
import { WORLDS } from '../game/worlds';
import { AvatarPresetId, ProfileAvatarMode } from '../game/types';
import { PlayerAvatar } from './PlayerAvatar';
import { PWAInstallButton } from './PWAInstallButton';

interface MainMenuProps {
  coins: number;
  crystals: number;
  totalStars: number;
  completedCount: number;
  continueLevelNumber: number;
  continueLevelName: string;
  equippedSkinName: string;
  equippedSkinId: string;
  playerDisplayName: string;
  playerId?: string | null;
  avatarUrl?: string | null;
  avatarMode?: ProfileAvatarMode;
  avatarPresetId?: AvatarPresetId;
  claimableRewardsCount: number;
  dailyAvailable: boolean;
  defeatedBossCount: number;
  audioEnabled: boolean;
  viewport: ViewportState;
  onPlay: () => void;
  onOpenProfile: () => void;
  onOpenLevels: () => void;
  onOpenWorlds: () => void;
  onOpenCoop: () => void;
  onOpenCharacters: () => void;
  onOpenShop: () => void;
  onOpenAchievements: () => void;
  onOpenDailyRewards: () => void;
  onOpenBosses: () => void;
  onOpenMultiplayer: () => void;
  onOpenFriends: () => void;
  friendsNotificationCount?: number;
  onlineFriendsCount?: number;
  multiplayerRoomCode?: string | null;
  multiplayerRoomMode?: RoomMode | null;
  multiplayerPlayerCount?: number;
  onOpenSettings: () => void;
  onToggleMute: () => void;
  onToggleFullscreen: () => void;
}

const GLASS_PANEL_CLASS =
  'bg-gradient-to-b from-[#0e1b3a]/88 via-[#091228]/84 to-[#070d1e]/90 border border-slate-400/25 shadow-[inset_0_1px_0_rgba(255,255,255,0.16),0_8px_22px_rgba(2,6,23,0.65)]';

export const MainMenu: React.FC<MainMenuProps> = ({
  coins,
  crystals,
  totalStars,
  completedCount,
  continueLevelNumber,
  continueLevelName,
  equippedSkinName,
  equippedSkinId,
  playerDisplayName,
  playerId = null,
  avatarUrl = null,
  avatarMode = 'google',
  avatarPresetId = 'vanguard-crest',
  claimableRewardsCount,
  dailyAvailable,
  defeatedBossCount,
  audioEnabled,
  viewport,
  onPlay,
  onOpenProfile,
  onOpenLevels,
  onOpenWorlds,
  onOpenCoop,
  onOpenCharacters,
  onOpenShop,
  onOpenAchievements,
  onOpenDailyRewards,
  onOpenBosses,
  onOpenMultiplayer,
  onOpenFriends,
  friendsNotificationCount = 0,
  onlineFriendsCount = 0,
  multiplayerRoomCode,
  multiplayerRoomMode = null,
  multiplayerPlayerCount = 0,
  onOpenSettings,
  onToggleMute,
  onToggleFullscreen,
}) => {
  const [logoError, setLogoError] = useState(false);
  const paddedContinue = String(continueLevelNumber).padStart(2, '0');
  const isCompact = viewport.isCompactLandscape || viewport.height <= 500;
  const isUltraCompact = viewport.height <= 405;
  const fsSupported = isFullscreenSupported();

  const cardSizeClass = isUltraCompact
    ? 'min-h-[38px] px-2 py-1.5 text-[11px] gap-1 rounded-lg'
    : isCompact
      ? 'min-h-[42px] px-2.5 py-1.5 text-xs gap-1.5 rounded-xl'
      : 'min-h-[50px] px-3 py-2 text-xs sm:text-[13px] gap-2 rounded-xl';

  const utilBtnSize = isUltraCompact ? 'h-9 min-w-[36px]' : 'h-10 sm:h-11 min-w-[40px] sm:min-w-[44px]';

  return (
    <div className="fixed inset-0 w-full h-full z-20 safe-area-screen flex flex-col justify-between pointer-events-none select-none">
      {/* Subtle Edge Framing Only — Center 3D Hero, Portal & City Stay 100% Open */}
      <div
        className="fixed inset-0 pointer-events-none"
        style={{
          background:
            'radial-gradient(ellipse at 50% 48%, rgba(4,8,20,0) 36%, rgba(3,6,16,0.56) 100%)',
        }}
      />

      {/* TOP COMMAND HEADER: GRAVYX Official Logo + Telemetry Strip (Left) & Utilities (Right) */}
      <motion.header
        initial={{ opacity: 0, y: -12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
        className="relative z-10 flex items-center justify-between gap-2"
      >
        {/* Top-Left: GRAVYX — Beyond Gravity Official Logo Lockup + Currency Strip */}
        <div className="flex items-center gap-2 sm:gap-3 min-w-0 pointer-events-auto">
          <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
            {!logoError ? (
              <div
                className={`relative rounded-[22%] overflow-hidden border border-cyan-300/55 shadow-[inset_0_1px_0_rgba(255,255,255,0.3),0_6px_22px_rgba(56,189,248,0.34)] ${
                  isUltraCompact
                    ? 'h-11 w-11'
                    : isCompact
                      ? 'h-12 w-12'
                      : 'h-14 w-14 lg:h-16 lg:w-16'
                }`}
              >
                <img
                  src="/assets/aistudio/file_00000000fed8821193e7a868ed81ead1_bd244b88.png"
                  alt="GRAVYX — Beyond Gravity"
                  referrerPolicy="no-referrer"
                  onError={(e) => {
                    const img = e.currentTarget;
                    if (!img.dataset.fallbackTried) {
                      img.dataset.fallbackTried = '1';
                      img.src = '/gravyx-logo.png';
                    } else {
                      setLogoError(true);
                    }
                  }}
                  className="w-full h-full object-cover"
                />
              </div>
            ) : null}

            <div className="flex flex-col leading-none">
              <span
                className={`font-display font-bold tracking-[0.14em] bg-gradient-to-r from-white via-cyan-100 to-violet-200 bg-clip-text text-transparent drop-shadow-[0_2px_10px_rgba(34,211,238,0.4)] ${
                  isUltraCompact ? 'text-base' : isCompact ? 'text-lg' : 'text-xl lg:text-2xl'
                }`}
              >
                GRAVYX
              </span>
              <span className="hidden sm:block font-display text-[9px] lg:text-[10px] tracking-[0.28em] text-cyan-300/90 mt-0.5">
                BEYOND GRAVITY
              </span>
            </div>
          </div>

          {/* Currency & Campaign Telemetry */}
          <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
            <div
              className={`flex items-center gap-1.5 ${GLASS_PANEL_CLASS} border-amber-400/40 rounded-lg px-2 py-1 sm:px-2.5 sm:py-1.5`}
            >
              <Coins className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-amber-400 shrink-0" />
              <span className="font-mono-num text-[11px] sm:text-xs lg:text-sm font-bold text-amber-300">
                {coins.toLocaleString()}
              </span>
            </div>

            <div
              className={`flex items-center gap-1.5 ${GLASS_PANEL_CLASS} border-sky-400/40 rounded-lg px-2 py-1 sm:px-2.5 sm:py-1.5`}
            >
              <Gem className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-sky-400 shrink-0" />
              <span className="font-mono-num text-[11px] sm:text-xs lg:text-sm font-bold text-sky-200">
                {crystals.toLocaleString()}
              </span>
            </div>

            <div
              className={`hidden sm:flex items-center gap-1.5 ${GLASS_PANEL_CLASS} border-violet-400/40 rounded-lg px-2.5 py-1.5`}
            >
              <CheckCircle2 className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-cyan-400 shrink-0" />
              <span className="font-mono-num text-xs lg:text-sm font-semibold text-slate-100 whitespace-nowrap">
                {completedCount}/{LEVELS.length}
              </span>
              <span className="hidden md:inline text-slate-500" aria-hidden="true">
                ·
              </span>
              <span className="hidden md:inline-flex items-center gap-1 font-mono-num text-xs lg:text-sm font-semibold text-amber-200">
                <Star className="w-3.5 h-3.5 text-amber-400 fill-amber-400" />
                {totalStars}/{LEVELS.length * 3}
              </span>
            </div>
          </div>
        </div>

        {/* Top-Right: Pilot Profile Pill, Daily Rewards, Bosses, PWA Install, Fullscreen, Sound, Settings */}
        <div className="flex items-center gap-1.5 sm:gap-2 pointer-events-auto shrink-0">
          <button
            type="button"
            onClick={onOpenProfile}
            aria-label="Open player profile"
            className={`group flex items-center gap-1.5 sm:gap-2 px-2 sm:px-2.5 rounded-lg ${GLASS_PANEL_CLASS} border-cyan-400/50 hover:border-cyan-300 text-slate-100 transition-all duration-150 hover:-translate-y-0.5 active:scale-[0.95] cursor-pointer whitespace-nowrap shrink-0 touch-manipulation ${utilBtnSize}`}
          >
            <PlayerAvatar
              avatarUrl={avatarUrl}
              avatarMode={avatarMode}
              avatarPresetId={avatarPresetId}
              skinId={equippedSkinId}
              displayName={playerDisplayName}
              size="xs"
            />
            <div className="hidden sm:flex flex-col items-start leading-none text-left min-w-0 max-w-[115px]">
              <span className="font-display font-bold text-[11px] text-white truncate max-w-full">
                {playerDisplayName}
              </span>
              <span className="font-mono-num text-[9px] text-cyan-300 truncate max-w-full mt-0.5">
                {playerId ?? 'PROFILE'}
              </span>
            </div>
          </button>

          <button
            type="button"
            onClick={onOpenDailyRewards}
            className={`group relative overflow-hidden flex items-center justify-center gap-1.5 px-2.5 sm:px-3 rounded-lg border font-display font-bold text-xs tracking-wider transition-all duration-150 hover:-translate-y-0.5 active:scale-[0.95] cursor-pointer whitespace-nowrap shrink-0 touch-manipulation ${utilBtnSize} ${
              dailyAvailable
                ? 'bg-gradient-to-b from-[#232046]/92 to-[#121633]/94 border-amber-300/80 text-amber-200 shadow-[inset_0_1px_0_rgba(255,255,255,0.22),0_0_20px_rgba(251,191,36,0.28)]'
                : `${GLASS_PANEL_CLASS} border-violet-400/40 text-slate-200 hover:border-cyan-300/70`
            }`}
          >
            <Gift className="w-4 h-4 text-amber-400 shrink-0" />
            <span className="hidden md:inline">DAILY</span>
            {claimableRewardsCount > 0 && (
              <span className="font-mono-num text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-400 text-slate-950 leading-none">
                {claimableRewardsCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={onOpenBosses}
            className={`flex items-center justify-center gap-1.5 px-2.5 sm:px-3 rounded-lg ${GLASS_PANEL_CLASS} border-rose-400/45 hover:border-rose-300 text-rose-200 font-display font-bold text-xs tracking-wider transition-all duration-150 hover:-translate-y-0.5 active:scale-[0.95] cursor-pointer whitespace-nowrap shrink-0 touch-manipulation ${utilBtnSize}`}
          >
            <Skull className="w-4 h-4 text-rose-400 shrink-0" />
            <span className="hidden lg:inline">BOSSES</span>
            <span className="font-mono-num text-[11px] text-rose-300">
              {defeatedBossCount}/{BOSS_DEFS.length}
            </span>
          </button>

          <PWAInstallButton compact />

          {fsSupported && (
            <button
              type="button"
              data-fullscreen-toggle="true"
              onClick={onToggleFullscreen}
              aria-label={viewport.isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
              className={`flex items-center justify-center w-10 sm:w-11 rounded-lg ${GLASS_PANEL_CLASS} border-cyan-400/40 text-slate-200 hover:border-cyan-300 hover:text-cyan-200 transition-all duration-150 hover:-translate-y-0.5 active:scale-[0.95] cursor-pointer shrink-0 touch-manipulation ${utilBtnSize}`}
            >
              {viewport.isFullscreen ? (
                <Minimize2 className="w-4 h-4 sm:w-5 sm:h-5 text-cyan-300" />
              ) : (
                <Maximize2 className="w-4 h-4 sm:w-5 sm:h-5 text-cyan-300" />
              )}
            </button>
          )}

          <button
            type="button"
            onClick={onToggleMute}
            aria-label={audioEnabled ? 'Mute sound' : 'Unmute sound'}
            aria-pressed={!audioEnabled}
            className={`flex items-center justify-center w-10 sm:w-11 rounded-lg ${GLASS_PANEL_CLASS} border-cyan-400/40 text-slate-200 hover:border-cyan-300 hover:text-cyan-200 transition-all duration-150 hover:-translate-y-0.5 active:scale-[0.95] cursor-pointer shrink-0 touch-manipulation ${utilBtnSize}`}
          >
            {audioEnabled ? (
              <Volume2 className="w-4 h-4 sm:w-5 sm:h-5 text-cyan-300" />
            ) : (
              <VolumeX className="w-4 h-4 sm:w-5 sm:h-5 text-slate-500" />
            )}
          </button>

          <button
            type="button"
            onClick={onOpenSettings}
            aria-label="Open settings"
            className={`flex items-center justify-center gap-1.5 px-2.5 sm:px-3 rounded-lg ${GLASS_PANEL_CLASS} border-slate-400/40 text-slate-200 hover:border-cyan-300 hover:text-cyan-200 font-display font-bold text-xs tracking-wider transition-all duration-150 hover:-translate-y-0.5 active:scale-[0.95] cursor-pointer shrink-0 touch-manipulation ${utilBtnSize}`}
          >
            <Settings className="w-4 h-4 sm:w-5 sm:h-5 text-sky-300 shrink-0" />
            <span className="hidden xl:inline">SETTINGS</span>
          </button>
        </div>
      </motion.header>

      {/* BOTTOM DOCKED LOBBY: Left 2x4 Metallic Glass Navigation Grid + Bottom-Right PLAY Centerpiece */}
      <div className="relative z-10 flex items-end justify-between gap-3 pt-2">
        {/* Left Navigation Matrix: LEVELS, WORLDS, CO-OP, MULTIPLAYER, CHARACTERS, SHOP, FRIENDS, ACHIEVEMENTS */}
        <motion.div
          initial={{ opacity: 0, x: -16 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.38, ease: [0.16, 1, 0.3, 1] }}
          className="flex flex-col items-start gap-1.5 w-[238px] sm:w-[286px] lg:w-[324px] shrink-0"
        >
          <nav
            aria-label="Lobby navigation"
            className="w-full grid grid-cols-2 gap-1.5 sm:gap-2 pointer-events-auto"
          >
            {/* 1. LEVELS */}
            <button
              type="button"
              onClick={onOpenLevels}
              className={`group relative overflow-hidden flex items-center justify-between ${GLASS_PANEL_CLASS} border-cyan-400/50 hover:border-cyan-300 text-slate-100 font-display font-bold tracking-wider transition-all duration-150 hover:-translate-y-0.5 active:scale-[0.96] cursor-pointer whitespace-nowrap touch-manipulation ${cardSizeClass}`}
            >
              <span
                className="pointer-events-none absolute inset-0 bg-gradient-to-r from-cyan-400/0 via-cyan-300/14 to-cyan-400/0 -translate-x-full group-hover:translate-x-full transition-transform duration-500"
                aria-hidden="true"
              />
              <span className="relative flex items-center gap-1.5 min-w-0">
                <Layers className="w-4 h-4 text-cyan-400 shrink-0" />
                <span className="truncate">LEVELS</span>
              </span>
              <span className="relative font-mono-num text-[10px] font-bold px-1.5 py-0.5 rounded bg-cyan-500/20 border border-cyan-400/40 text-cyan-200 leading-none shrink-0">
                {LEVELS.length}
              </span>
            </button>

            {/* 2. WORLDS */}
            <button
              type="button"
              onClick={onOpenWorlds}
              className={`group relative overflow-hidden flex items-center justify-between ${GLASS_PANEL_CLASS} border-violet-400/55 hover:border-violet-300 text-slate-100 font-display font-bold tracking-wider transition-all duration-150 hover:-translate-y-0.5 active:scale-[0.96] cursor-pointer whitespace-nowrap touch-manipulation ${cardSizeClass}`}
            >
              <span
                className="pointer-events-none absolute inset-0 bg-gradient-to-r from-violet-400/0 via-violet-300/14 to-violet-400/0 -translate-x-full group-hover:translate-x-full transition-transform duration-500"
                aria-hidden="true"
              />
              <span className="relative flex items-center gap-1.5 min-w-0">
                <Globe2 className="w-4 h-4 text-violet-400 shrink-0" />
                <span className="truncate">WORLDS</span>
              </span>
              <span className="relative font-mono-num text-[10px] font-bold px-1.5 py-0.5 rounded bg-violet-500/20 border border-violet-400/45 text-violet-200 leading-none shrink-0">
                {WORLDS.length}
              </span>
            </button>

            {/* 3. CO-OP */}
            <button
              type="button"
              onClick={onOpenCoop}
              className={`group relative overflow-hidden flex items-center justify-between ${GLASS_PANEL_CLASS} border-emerald-400/55 hover:border-emerald-300 text-slate-100 font-display font-bold tracking-wider transition-all duration-150 hover:-translate-y-0.5 active:scale-[0.96] cursor-pointer whitespace-nowrap touch-manipulation ${cardSizeClass}`}
            >
              <span
                className="pointer-events-none absolute inset-0 bg-gradient-to-r from-emerald-400/0 via-emerald-300/14 to-emerald-400/0 -translate-x-full group-hover:translate-x-full transition-transform duration-500"
                aria-hidden="true"
              />
              <span className="relative flex items-center gap-1.5 min-w-0">
                <Users className="w-4 h-4 text-emerald-400 shrink-0" />
                <span className="truncate">CO-OP</span>
              </span>
              {multiplayerRoomCode && multiplayerRoomMode === 'coop' ? (
                <span className="relative font-mono-num text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-400 text-slate-950 leading-none shrink-0">
                  {multiplayerPlayerCount}/2
                </span>
              ) : (
                <span className="relative font-mono-num text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-500/20 border border-emerald-400/45 text-emerald-200 leading-none shrink-0">
                  20M
                </span>
              )}
            </button>

            {/* 4. MULTIPLAYER */}
            <button
              type="button"
              onClick={onOpenMultiplayer}
              className={`group relative overflow-hidden flex items-center justify-between ${GLASS_PANEL_CLASS} border-sky-400/55 hover:border-sky-300 text-slate-100 font-display font-bold tracking-wider transition-all duration-150 hover:-translate-y-0.5 active:scale-[0.96] cursor-pointer whitespace-nowrap touch-manipulation ${cardSizeClass}`}
            >
              <span
                className="pointer-events-none absolute inset-0 bg-gradient-to-r from-sky-400/0 via-sky-300/14 to-sky-400/0 -translate-x-full group-hover:translate-x-full transition-transform duration-500"
                aria-hidden="true"
              />
              <span className="relative flex items-center gap-1.5 min-w-0">
                <Users className="w-4 h-4 text-sky-400 shrink-0" />
                <span className="truncate">ONLINE</span>
              </span>
              {multiplayerRoomCode && multiplayerRoomMode !== 'coop' ? (
                <span className="relative font-mono-num text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-400 text-slate-950 leading-none shrink-0">
                  {multiplayerPlayerCount}/2
                </span>
              ) : (
                <span className="relative font-mono-num text-[10px] font-bold px-1.5 py-0.5 rounded bg-sky-500/20 border border-sky-400/45 text-sky-200 leading-none shrink-0">
                  2P
                </span>
              )}
            </button>

            {/* 5. CHARACTERS */}
            <button
              type="button"
              onClick={onOpenCharacters}
              className={`group relative overflow-hidden flex items-center ${GLASS_PANEL_CLASS} border-indigo-400/55 hover:border-indigo-300 text-slate-100 font-display font-bold tracking-wider transition-all duration-150 hover:-translate-y-0.5 active:scale-[0.96] cursor-pointer whitespace-nowrap touch-manipulation ${cardSizeClass}`}
            >
              <span
                className="pointer-events-none absolute inset-0 bg-gradient-to-r from-indigo-400/0 via-indigo-300/14 to-indigo-400/0 -translate-x-full group-hover:translate-x-full transition-transform duration-500"
                aria-hidden="true"
              />
              <User className="relative w-4 h-4 text-indigo-300 shrink-0" />
              <span className="relative truncate">CHARACTERS</span>
            </button>

            {/* 6. SHOP */}
            <button
              type="button"
              onClick={onOpenShop}
              className={`group relative overflow-hidden flex items-center ${GLASS_PANEL_CLASS} border-teal-400/50 hover:border-teal-300 text-slate-100 font-display font-bold tracking-wider transition-all duration-150 hover:-translate-y-0.5 active:scale-[0.96] cursor-pointer whitespace-nowrap touch-manipulation ${cardSizeClass}`}
            >
              <span
                className="pointer-events-none absolute inset-0 bg-gradient-to-r from-teal-400/0 via-teal-300/14 to-teal-400/0 -translate-x-full group-hover:translate-x-full transition-transform duration-500"
                aria-hidden="true"
              />
              <ShoppingBag className="relative w-4 h-4 text-teal-300 shrink-0" />
              <span className="relative truncate">SHOP</span>
            </button>

            {/* 7. FRIENDS */}
            <button
              type="button"
              onClick={onOpenFriends}
              className={`group relative overflow-hidden flex items-center justify-between ${GLASS_PANEL_CLASS} border-cyan-400/50 hover:border-cyan-300 text-slate-100 font-display font-bold tracking-wider transition-all duration-150 hover:-translate-y-0.5 active:scale-[0.96] cursor-pointer whitespace-nowrap touch-manipulation ${cardSizeClass}`}
            >
              <span
                className="pointer-events-none absolute inset-0 bg-gradient-to-r from-cyan-400/0 via-cyan-300/14 to-cyan-400/0 -translate-x-full group-hover:translate-x-full transition-transform duration-500"
                aria-hidden="true"
              />
              <span className="relative flex items-center gap-1.5 min-w-0">
                <UserPlus className="w-4 h-4 text-cyan-300 shrink-0" />
                <span className="truncate">FRIENDS</span>
              </span>
              {friendsNotificationCount > 0 ? (
                <span className="relative font-mono-num text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-400 text-slate-950 leading-none shrink-0">
                  {friendsNotificationCount}
                </span>
              ) : onlineFriendsCount > 0 ? (
                <span className="relative font-mono-num text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-400/20 border border-emerald-400/50 text-emerald-200 leading-none shrink-0">
                  {onlineFriendsCount}
                </span>
              ) : null}
            </button>

            {/* 8. ACHIEVEMENTS */}
            <button
              type="button"
              onClick={onOpenAchievements}
              className={`group relative overflow-hidden flex items-center justify-between ${GLASS_PANEL_CLASS} border-amber-400/45 hover:border-amber-300 text-slate-100 font-display font-bold tracking-wider transition-all duration-150 hover:-translate-y-0.5 active:scale-[0.96] cursor-pointer whitespace-nowrap touch-manipulation ${cardSizeClass}`}
            >
              <span
                className="pointer-events-none absolute inset-0 bg-gradient-to-r from-amber-400/0 via-amber-300/14 to-amber-400/0 -translate-x-full group-hover:translate-x-full transition-transform duration-500"
                aria-hidden="true"
              />
              <span className="relative flex items-center gap-1.5 min-w-0">
                <Award className="w-4 h-4 text-amber-400 shrink-0" />
                <span className="truncate">AWARDS</span>
              </span>
              {claimableRewardsCount > 0 && (
                <span className="relative font-mono-num text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-400 text-slate-950 leading-none shrink-0">
                  {claimableRewardsCount}
                </span>
              )}
            </button>
          </nav>

          {/* Quiet Hero Gesture Hint */}
          {!isUltraCompact && (
            <div
              className="text-[11px] text-slate-200/80 whitespace-nowrap pointer-events-none"
              style={{ textShadow: '0 2px 8px rgba(2,6,23,0.9)' }}
            >
              {viewport.isMobileTouch
                ? 'Drag hero to rotate · Tap to surge'
                : 'Drag hero to rotate · Click to surge · Enter to launch'}
            </div>
          )}
        </motion.div>

        {/* Bottom-Right Hero PLAY Centerpiece Launch Module */}
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.38, ease: [0.16, 1, 0.3, 1] }}
          className="flex flex-col items-end gap-1.5 sm:gap-2 pointer-events-auto shrink-0"
        >
          {/* Active Sector & Suit Readout */}
          <div
            className="flex items-center gap-1.5 sm:gap-2 text-[11px] sm:text-xs font-semibold text-slate-100 whitespace-nowrap"
            style={{ textShadow: '0 2px 10px rgba(2, 6, 20, 0.96), 0 0 6px rgba(2, 6, 20, 0.95)' }}
          >
            <span className="font-mono-num font-bold text-cyan-300">
              SECTOR {paddedContinue}
            </span>
            <span className="text-slate-400" aria-hidden="true">
              ·
            </span>
            <span className="text-white max-w-[130px] sm:max-w-[200px] truncate">
              {continueLevelName}
            </span>
            <span className="hidden sm:inline text-slate-400" aria-hidden="true">
              ·
            </span>
            <span className="hidden sm:inline text-violet-200">{equippedSkinName}</span>
          </div>

          {/* Dominant Metallic Bevel PLAY Button */}
          <button
            type="button"
            onClick={onPlay}
            className={`group relative overflow-hidden flex items-center justify-center gap-3 rounded-2xl border-2 border-amber-200/80 bg-gradient-to-br from-amber-300 via-yellow-400 to-amber-500 hover:from-amber-200 hover:via-yellow-300 hover:to-amber-400 text-slate-950 font-display font-bold tracking-[0.18em] transition-all duration-150 hover:-translate-y-0.5 active:scale-[0.96] cursor-pointer whitespace-nowrap shrink-0 shadow-[inset_0_2px_0_rgba(255,255,255,0.65),0_10px_36px_rgba(245,158,11,0.48),0_0_22px_rgba(56,189,248,0.22)] touch-manipulation ${
              isUltraCompact
                ? 'min-h-[48px] px-7 text-base'
                : isCompact
                  ? 'min-h-[54px] px-9 text-lg'
                  : 'min-h-[64px] px-12 text-xl sm:text-2xl'
            }`}
          >
            <span
              className="pointer-events-none absolute inset-0 bg-gradient-to-r from-white/0 via-white/45 to-white/0 -translate-x-full group-hover:translate-x-full transition-transform duration-700"
              aria-hidden="true"
            />
            <Play className="relative w-5 h-5 sm:w-6 sm:h-6 fill-slate-950 shrink-0 transition-transform duration-150 group-hover:scale-110" />
            <span className="relative">PLAY</span>
          </button>
        </motion.div>
      </div>
    </div>
  );
};
