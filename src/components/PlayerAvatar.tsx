import React, { useEffect, useState } from 'react';
import { Crown, Eye, Orbit, Shield, Sparkles, Zap } from 'lucide-react';
import { SHOP_ITEMS } from '../game/economy';
import { sanitizeAvatarUrl } from '../game/friendsService';
import { AvatarPresetId, ProfileAvatarMode } from '../game/types';

export interface AvatarPresetMeta {
  id: AvatarPresetId;
  label: string;
  gradientClass: string;
  borderClass: string;
  iconColorClass: string;
  Icon: React.ComponentType<{ className?: string }>;
}

export const AVATAR_PRESET_META: Record<AvatarPresetId, AvatarPresetMeta> = {
  'vanguard-crest': {
    id: 'vanguard-crest',
    label: 'Aegis Crest',
    gradientClass: 'from-cyan-500/35 via-sky-600/30 to-slate-900',
    borderClass: 'border-cyan-400/70',
    iconColorClass: 'text-cyan-300',
    Icon: Shield,
  },
  'nova-core': {
    id: 'nova-core',
    label: 'Nova Core',
    gradientClass: 'from-violet-500/40 via-indigo-600/30 to-slate-900',
    borderClass: 'border-violet-400/70',
    iconColorClass: 'text-violet-300',
    Icon: Orbit,
  },
  'solaris-crown': {
    id: 'solaris-crown',
    label: 'Solaris Prime',
    gradientClass: 'from-amber-400/40 via-orange-500/30 to-slate-900',
    borderClass: 'border-amber-300/75',
    iconColorClass: 'text-amber-300',
    Icon: Crown,
  },
  'spectre-visor': {
    id: 'spectre-visor',
    label: 'Void Spectre',
    gradientClass: 'from-fuchsia-500/35 via-purple-700/35 to-slate-950',
    borderClass: 'border-fuchsia-400/70',
    iconColorClass: 'text-fuchsia-300',
    Icon: Eye,
  },
  'emerald-reactor': {
    id: 'emerald-reactor',
    label: 'Ion Reactor',
    gradientClass: 'from-emerald-500/40 via-teal-600/30 to-slate-900',
    borderClass: 'border-emerald-400/70',
    iconColorClass: 'text-emerald-300',
    Icon: Zap,
  },
  'omega-star': {
    id: 'omega-star',
    label: 'Omega Astral',
    gradientClass: 'from-rose-500/35 via-violet-600/35 to-amber-500/20',
    borderClass: 'border-amber-200/80',
    iconColorClass: 'text-amber-200',
    Icon: Sparkles,
  },
};

const SIZE_CLASSES = {
  xs: { box: 'w-8 h-8 rounded-lg', icon: 'w-4 h-4', dot: 'w-2 h-2 -bottom-0.5 -right-0.5' },
  sm: { box: 'w-10 h-10 rounded-xl', icon: 'w-5 h-5', dot: 'w-2.5 h-2.5 -bottom-0.5 -right-0.5' },
  md: { box: 'w-12 h-12 rounded-xl', icon: 'w-6 h-6', dot: 'w-3 h-3 -bottom-0.5 -right-0.5' },
  lg: { box: 'w-16 h-16 rounded-2xl', icon: 'w-7 h-7', dot: 'w-3.5 h-3.5 -bottom-1 -right-1' },
  xl: { box: 'w-20 h-20 rounded-2xl', icon: 'w-9 h-9', dot: 'w-4 h-4 -bottom-1 -right-1' },
};

interface PlayerAvatarProps {
  avatarUrl?: string | null;
  avatarMode?: ProfileAvatarMode;
  avatarPresetId?: AvatarPresetId;
  skinId?: string;
  displayName?: string;
  size?: keyof typeof SIZE_CLASSES;
  onlineStatus?: 'online' | 'in-game' | 'offline';
  className?: string;
}

export const PlayerAvatar: React.FC<PlayerAvatarProps> = ({
  avatarUrl,
  avatarMode = 'google',
  avatarPresetId = 'vanguard-crest',
  skinId = 'vanguard',
  displayName = 'Pilot',
  size = 'md',
  onlineStatus,
  className = '',
}) => {
  const safeUrl = sanitizeAvatarUrl(avatarUrl);
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setImgError(false);
  }, [safeUrl]);

  const sizeCfg = SIZE_CLASSES[size];
  const showGooglePhoto = avatarMode === 'google' && Boolean(safeUrl) && !imgError;

  const skinItem = SHOP_ITEMS.find((i) => i.skinId === skinId);
  const preset = AVATAR_PRESET_META[avatarPresetId] ?? AVATAR_PRESET_META['vanguard-crest'];
  const PresetIcon = preset.Icon;

  return (
    <div className={`relative inline-flex shrink-0 ${className}`}>
      {showGooglePhoto ? (
        <div
          className={`${sizeCfg.box} overflow-hidden border-2 border-cyan-300/75 bg-[#091326] shadow-[0_0_18px_rgba(34,211,238,0.28)]`}
        >
          <img
            src={safeUrl}
            alt={`${displayName} avatar`}
            referrerPolicy="no-referrer"
            onError={() => setImgError(true)}
            className="w-full h-full object-cover"
          />
        </div>
      ) : avatarMode === 'suit' && skinItem ? (
        <div
          className={`${sizeCfg.box} overflow-hidden border-2 flex items-center justify-center shadow-[inset_0_1px_0_rgba(255,255,255,0.25),0_0_16px_rgba(56,189,248,0.24)]`}
          style={{
            borderColor: skinItem.secondaryHex ?? '#38bdf8',
            background: `linear-gradient(145deg, ${skinItem.swatchHex}cc, #091224)`,
          }}
        >
          <Shield
            className={sizeCfg.icon}
            style={{ color: skinItem.secondaryHex ?? '#e2e8f0' }}
          />
        </div>
      ) : (
        <div
          className={`${sizeCfg.box} overflow-hidden border-2 ${preset.borderClass} bg-gradient-to-br ${preset.gradientClass} flex items-center justify-center shadow-[inset_0_1px_0_rgba(255,255,255,0.2),0_0_16px_rgba(56,189,248,0.2)]`}
        >
          <PresetIcon className={`${sizeCfg.icon} ${preset.iconColorClass}`} />
        </div>
      )}

      {onlineStatus && (
        <span
          aria-label={`Status: ${onlineStatus}`}
          className={`absolute ${sizeCfg.dot} rounded-full border-2 border-[#081020] ${
            onlineStatus === 'online'
              ? 'bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.9)]'
              : onlineStatus === 'in-game'
                ? 'bg-amber-400 shadow-[0_0_8px_rgba(251,191,36,0.9)]'
                : 'bg-slate-500'
          }`}
        />
      )}
    </div>
  );
};
