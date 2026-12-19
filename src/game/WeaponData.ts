import type { WeaponSoundKind } from './AudioManager';

export type WeaponId = 'stv380' | 'm870' | 'mpv9' | 'k54';
export type FireMode = 'auto' | 'burst' | 'single' | 'pump';
export type AttachmentCategory = 'optic' | 'muzzle' | 'underbarrel' | 'magazine' | 'skin';

export const WEAPON_IDS: WeaponId[] = ['stv380', 'm870', 'mpv9', 'k54'];
export const ATTACHMENT_CATEGORIES: AttachmentCategory[] = [
  'optic',
  'muzzle',
  'underbarrel',
  'magazine',
  'skin',
];

export const CATEGORY_LABELS: Record<AttachmentCategory, string> = {
  optic: 'KÍNH NGẮM',
  muzzle: 'ĐẦU NÒNG',
  underbarrel: 'DƯỚI NÒNG',
  magazine: 'BĂNG ĐẠN',
  skin: 'LỚP SƠN',
};

export const FIRE_MODE_LABELS: Record<FireMode, string> = {
  auto: 'TỰ ĐỘNG',
  burst: 'LOẠT 3',
  single: 'BÁN TỰ ĐỘNG',
  pump: 'BƠM ĐẠN',
};

export interface WeaponBase {
  id: WeaponId;
  name: string;
  subtitle: string;
  description: string;
  sound: WeaponSoundKind;
  damage: number;
  rpm: number;
  magSize: number;
  reserveMax: number;
  reloadTime: number;
  spreadHip: number;
  spreadAds: number;
  recoilV: number;
  recoilH: number;
  pellets: number;
  adsZoom: number;
  adsSpeed: number;
  range: number;
  falloffStart: number;
  falloffEnd: number;
  minDamageMult: number;
  fireModes: FireMode[];
  shellByShell: boolean;
  adsZ: number;
  noiseRadius: number;
}

export const WEAPON_BASES: Record<WeaponId, WeaponBase> = {
  stv380: {
    id: 'stv380',
    name: 'STV-380',
    subtitle: 'SÚNG TRƯỜNG TẤN CÔNG',
    description:
      'Khẩu súng trường quen thuộc của binh sĩ Việt Nam. Ba chế độ bắn, tầm xa ổn định, giật mạnh nhưng dễ kiểm soát khi tỳ vai.',
    sound: 'rifle',
    damage: 34,
    rpm: 640,
    magSize: 30,
    reserveMax: 150,
    reloadTime: 2.35,
    spreadHip: 1.35,
    spreadAds: 0.22,
    recoilV: 0.95,
    recoilH: 0.38,
    pellets: 1,
    adsZoom: 1.28,
    adsSpeed: 0.72,
    range: 120,
    falloffStart: 34,
    falloffEnd: 85,
    minDamageMult: 0.55,
    fireModes: ['auto', 'burst', 'single'],
    shellByShell: false,
    adsZ: -0.27,
    noiseRadius: 38,
  },
  m870: {
    id: 'm870',
    name: 'M870 CHIẾN THUẬT',
    subtitle: 'SÚNG SHOTGUN BƠM ĐẠN',
    description:
      '8 viên đạn chì mỗi phát, nạp từng viên. Cận chiến cực mạnh, càn quét cả một nhóm trong hẻm hẹp.',
    sound: 'shotgun',
    damage: 16,
    rpm: 72,
    magSize: 6,
    reserveMax: 42,
    reloadTime: 0.58,
    spreadHip: 4.6,
    spreadAds: 3.7,
    recoilV: 3.1,
    recoilH: 1.05,
    pellets: 8,
    adsZoom: 1.12,
    adsSpeed: 0.82,
    range: 46,
    falloffStart: 9,
    falloffEnd: 28,
    minDamageMult: 0.28,
    fireModes: ['pump'],
    shellByShell: true,
    adsZ: -0.25,
    noiseRadius: 44,
  },
  mpv9: {
    id: 'mpv9',
    name: 'MP-V9',
    subtitle: 'SÚNG TIỂU LIÊN TỰ ĐỘNG',
    description:
      'Tốc độ bắn cực cao, băng đạn 32 viên, độ giật thấp. Lựa chọn hàng đầu khi bị vây trong chợ đêm.',
    sound: 'smg',
    damage: 20,
    rpm: 880,
    magSize: 32,
    reserveMax: 160,
    reloadTime: 1.95,
    spreadHip: 1.75,
    spreadAds: 0.48,
    recoilV: 0.52,
    recoilH: 0.42,
    pellets: 1,
    adsZoom: 1.2,
    adsSpeed: 0.85,
    range: 82,
    falloffStart: 20,
    falloffEnd: 55,
    minDamageMult: 0.45,
    fireModes: ['auto'],
    shellByShell: false,
    adsZ: -0.23,
    noiseRadius: 34,
  },
  k54: {
    id: 'k54',
    name: 'K54 CHIẾN THUẬT',
    subtitle: 'SÚNG NGẮN BÁN TỰ ĐỘNG',
    description:
      'Khẩu súng ngắn huyền thoại, mỗi viên đạn mang sát thương lớn. Chính xác, nhẹ tay, tiết kiệm đạn.',
    sound: 'pistol',
    damage: 46,
    rpm: 320,
    magSize: 8,
    reserveMax: 48,
    reloadTime: 1.65,
    spreadHip: 1.15,
    spreadAds: 0.28,
    recoilV: 2.35,
    recoilH: 0.6,
    pellets: 1,
    adsZoom: 1.15,
    adsSpeed: 0.95,
    range: 72,
    falloffStart: 22,
    falloffEnd: 50,
    minDamageMult: 0.5,
    fireModes: ['single'],
    shellByShell: false,
    adsZ: -0.27,
    noiseRadius: 30,
  },
};

export interface AttachmentEffects {
  damageMult?: number;
  spreadHipMult?: number;
  spreadAdsMult?: number;
  recoilMult?: number;
  adsZoomMult?: number;
  adsSpeedMult?: number;
  reloadMult?: number;
  magMult?: number;
  reserveBonus?: number;
  moveMult?: number;
  suppressed?: boolean;
  laser?: boolean;
  rangeMult?: number;
  falloffMult?: number;
}

export interface AttachmentVisual {
  model?:
    | 'reddot'
    | 'holo'
    | 'scope'
    | 'suppressor'
    | 'compensator'
    | 'choke'
    | 'grip'
    | 'angled'
    | 'laser'
    | 'extmag'
    | 'fastmag'
    | 'drum'
    | 'none';
  palette?: {
    primary?: number;
    secondary?: number;
    accent?: number;
    metalness?: number;
    roughness?: number;
    emissive?: number;
    emissiveIntensity?: number;
  };
}

export interface AttachmentDef {
  id: string;
  category: AttachmentCategory;
  name: string;
  description: string;
  cost: number;
  compatible?: WeaponId[];
  effects: AttachmentEffects;
  visual: AttachmentVisual;
}

export const ATTACHMENTS: AttachmentDef[] = [
  // Optics
  {
    id: 'optic_reddot',
    category: 'optic',
    name: 'Kính Điểm Đỏ R1',
    description: 'Điểm ngắm phát sáng đỏ, vào ngắm nhanh, tăng nhẹ tầm ngắm.',
    cost: 180,
    effects: { adsZoomMult: 1.12, adsSpeedMult: 0.94, spreadAdsMult: 0.96 },
    visual: { model: 'reddot' },
  },
  {
    id: 'optic_holo',
    category: 'optic',
    name: 'Kính Ngắm Holo H2',
    description: 'Võng ngắm ba chấu, ổn định đường ngắm khi bắn liên tục.',
    cost: 270,
    effects: { adsZoomMult: 1.18, spreadAdsMult: 0.88, adsSpeedMult: 0.92 },
    visual: { model: 'holo' },
  },
  {
    id: 'optic_scope',
    category: 'optic',
    name: 'Kính Ngắm Chiến Thuật 3x',
    description: 'Độ phóng đại lớn, thích hợp cho STV-380 ở khoảng cách xa.',
    cost: 360,
    effects: { adsZoomMult: 1.42, adsSpeedMult: 0.86, spreadAdsMult: 0.82 },
    visual: { model: 'scope' },
  },
  // Muzzle
  {
    id: 'muzzle_suppressor',
    category: 'muzzle',
    name: 'Ống Giảm Thanh S-9',
    description: 'Giảm tiếng súng và bán kính gây tiếng động, đổi lại sát thương giảm nhẹ.',
    cost: 310,
    effects: { suppressed: true, damageMult: 0.92, recoilMult: 0.9, spreadHipMult: 0.95 },
    visual: { model: 'suppressor' },
  },
  {
    id: 'muzzle_compensator',
    category: 'muzzle',
    name: 'Bộ Bù Giật C-1',
    description: 'Giảm 20% độ giật, giữ đường ngắm ổn định khi xả tự động.',
    cost: 220,
    effects: { recoilMult: 0.8, spreadAdsMult: 0.92 },
    visual: { model: 'compensator' },
  },
  {
    id: 'muzzle_choke',
    category: 'muzzle',
    name: 'Chụp Tụ Tán Đạn',
    description: 'Thu hẹp độ tản của đạn chì, tăng hiệu quả ở khoảng cách trung bình.',
    cost: 200,
    effects: { spreadHipMult: 0.8, spreadAdsMult: 0.78, rangeMult: 1.12 },
    visual: { model: 'choke' },
  },
  // Underbarrel
  {
    id: 'under_grip',
    category: 'underbarrel',
    name: 'Tay Nắm Đứng VG',
    description: 'Giảm 16% độ giật nhưng vào ngắm chậm hơn một chút.',
    cost: 200,
    effects: { recoilMult: 0.84, adsSpeedMult: 0.92 },
    visual: { model: 'grip' },
  },
  {
    id: 'under_angled',
    category: 'underbarrel',
    name: 'Tay Nắm Nghiêng AG',
    description: 'Tăng tốc độ nạp đạn và giảm nhẹ độ tản khi bắn từ hông.',
    cost: 190,
    effects: { spreadHipMult: 0.88, reloadMult: 0.92 },
    visual: { model: 'angled' },
  },
  {
    id: 'under_laser',
    category: 'underbarrel',
    name: 'Đèn Laser L2',
    description: 'Tia laser hồng ngoại giúp bắn từ hông chính xác hơn đáng kể.',
    cost: 250,
    effects: { spreadHipMult: 0.62, laser: true },
    visual: { model: 'laser' },
  },
  // Magazines
  {
    id: 'mag_extended',
    category: 'magazine',
    name: 'Băng Đạn Mở Rộng',
    description: 'Tăng 40% sức chứa băng đạn và cộng thêm đạn dự trữ.',
    cost: 230,
    effects: { magMult: 1.4, reserveBonus: 30, reloadMult: 1.08 },
    visual: { model: 'extmag' },
  },
  {
    id: 'mag_fast',
    category: 'magazine',
    name: 'Băng Đạn Nạp Nhanh',
    description: 'Giảm 22% thời gian nạp đạn, thích hợp khi rút lui.',
    cost: 210,
    effects: { reloadMult: 0.78 },
    visual: { model: 'fastmag' },
  },
  {
    id: 'mag_drum',
    category: 'magazine',
    name: 'Trống Đạn 60 Viên',
    description: 'Nhân đôi sức chứa băng đạn, nạp chậm hơn và hơi nặng tay.',
    cost: 380,
    compatible: ['stv380', 'mpv9'],
    effects: { magMult: 2, reserveBonus: 60, reloadMult: 1.22, moveMult: 0.96 },
    visual: { model: 'drum' },
  },
  // Skins
  {
    id: 'skin_factory',
    category: 'skin',
    name: 'Nguyên Bản Nhà Máy',
    description: 'Lớp hoàn thiện nguyên bản: thép đen và tay nắm gỗ / polymer theo từng khẩu.',
    cost: 0,
    effects: {},
    visual: { model: 'none' },
  },
  {
    id: 'skin_blued',
    category: 'skin',
    name: 'Thép Nhuộm Xanh',
    description: 'Lớp thép nhuộm xanh đen bóng, phản chiếu ánh đèn neon trên mặt nước mưa.',
    cost: 160,
    effects: {},
    visual: {
      palette: { primary: 0x24313f, secondary: 0x1a222b, accent: 0x4b5e72, metalness: 0.86, roughness: 0.3 },
    },
  },
  {
    id: 'skin_olive',
    category: 'skin',
    name: 'Chiến Thuật Rừng',
    description: 'Lớp sơn xanh ô-liu mờ, giảm phản xạ ánh sáng trong đêm mưa.',
    cost: 180,
    effects: {},
    visual: {
      palette: { primary: 0x3d4a33, secondary: 0x262e21, accent: 0x6a7754, metalness: 0.35, roughness: 0.74 },
    },
  },
  {
    id: 'skin_rust',
    category: 'skin',
    name: 'Sắt Gỉ Máu',
    description: 'Sơn gỉ sét loang lổ như những chiếc xe máy bỏ hoang trong ngõ phố cổ.',
    cost: 170,
    effects: {},
    visual: {
      palette: { primary: 0x5c3424, secondary: 0x2c201b, accent: 0x8a5230, metalness: 0.45, roughness: 0.86 },
    },
  },
  {
    id: 'skin_ghost',
    category: 'skin',
    name: 'Bóng Đêm Cyan',
    description: 'Lớp sơn đen nhám với đường viền phát sáng xanh lạnh như màn hình trạm trang bị.',
    cost: 280,
    effects: {},
    visual: {
      palette: {
        primary: 0x14181f,
        secondary: 0x0b0e13,
        accent: 0x53d6c2,
        metalness: 0.5,
        roughness: 0.55,
        emissive: 0x0d3b36,
        emissiveIntensity: 0.6,
      },
    },
  },
];

const ATTACHMENT_MAP = new Map<string, AttachmentDef>(ATTACHMENTS.map((item) => [item.id, item]));

export function getAttachment(id: string | undefined | null): AttachmentDef | null {
  if (!id) return null;
  return ATTACHMENT_MAP.get(id) ?? null;
}

export function getAttachmentsByCategory(category: AttachmentCategory, weaponId: WeaponId): AttachmentDef[] {
  return ATTACHMENTS.filter(
    (item) => item.category === category && (!item.compatible || item.compatible.includes(weaponId)),
  );
}

export function isAttachmentCompatible(def: AttachmentDef, weaponId: WeaponId): boolean {
  return !def.compatible || def.compatible.includes(weaponId);
}

export interface WeaponStats {
  damage: number;
  rpm: number;
  magSize: number;
  reserveMax: number;
  reloadTime: number;
  spreadHip: number;
  spreadAds: number;
  recoilV: number;
  recoilH: number;
  pellets: number;
  adsZoom: number;
  adsSpeed: number;
  range: number;
  falloffStart: number;
  falloffEnd: number;
  minDamageMult: number;
  suppressed: boolean;
  laser: boolean;
  noiseRadius: number;
  moveMult: number;
  shellByShell: boolean;
  fireModes: FireMode[];
}

export type EquippedAttachments = Partial<Record<AttachmentCategory, string>>;

export function computeWeaponStats(weaponId: WeaponId, equipped: EquippedAttachments): WeaponStats {
  const base = WEAPON_BASES[weaponId];
  const stats: WeaponStats = {
    damage: base.damage,
    rpm: base.rpm,
    magSize: base.magSize,
    reserveMax: base.reserveMax,
    reloadTime: base.reloadTime,
    spreadHip: base.spreadHip,
    spreadAds: base.spreadAds,
    recoilV: base.recoilV,
    recoilH: base.recoilH,
    pellets: base.pellets,
    adsZoom: base.adsZoom,
    adsSpeed: base.adsSpeed,
    range: base.range,
    falloffStart: base.falloffStart,
    falloffEnd: base.falloffEnd,
    minDamageMult: base.minDamageMult,
    suppressed: false,
    laser: false,
    noiseRadius: base.noiseRadius,
    moveMult: 1,
    shellByShell: base.shellByShell,
    fireModes: base.fireModes,
  };
  for (const category of ATTACHMENT_CATEGORIES) {
    const def = getAttachment(equipped[category]);
    if (!def || def.category !== category || !isAttachmentCompatible(def, weaponId)) continue;
    const effects = def.effects;
    if (effects.damageMult) stats.damage *= effects.damageMult;
    if (effects.spreadHipMult) stats.spreadHip *= effects.spreadHipMult;
    if (effects.spreadAdsMult) stats.spreadAds *= effects.spreadAdsMult;
    if (effects.recoilMult) {
      stats.recoilV *= effects.recoilMult;
      stats.recoilH *= effects.recoilMult;
    }
    if (effects.adsZoomMult) stats.adsZoom *= effects.adsZoomMult;
    if (effects.adsSpeedMult) stats.adsSpeed *= effects.adsSpeedMult;
    if (effects.reloadMult) stats.reloadTime *= effects.reloadMult;
    if (effects.reserveBonus) stats.reserveMax += effects.reserveBonus;
    if (effects.moveMult) stats.moveMult *= effects.moveMult;
    if (effects.rangeMult) {
      stats.range *= effects.rangeMult;
      stats.falloffStart *= effects.rangeMult;
      stats.falloffEnd *= effects.rangeMult;
    }
    if (effects.suppressed) {
      stats.suppressed = true;
      stats.noiseRadius *= 0.34;
    }
    if (effects.laser) stats.laser = true;
  }
  if (equipped.magazine) {
    const def = getAttachment(equipped.magazine);
    if (def && def.effects.magMult && isAttachmentCompatible(def, weaponId)) {
      if (base.shellByShell) {
        stats.magSize = Math.max(base.magSize + 1, Math.round(base.magSize * def.effects.magMult));
      } else {
        stats.magSize = Math.max(1, Math.round(base.magSize * def.effects.magMult));
      }
    }
  }
  stats.magSize = Math.max(1, Math.round(stats.magSize));
  return stats;
}

// ---------------------------------------------------------------------------
// Persistent profile and loadout
// ---------------------------------------------------------------------------

const PROFILE_KEY = 'black-rain-profile-v1';

export interface WeaponLoadout {
  equipped: EquippedAttachments;
  owned: string[];
}

export interface ProfileStats {
  kills: number;
  headshots: number;
  bestWave: number;
  extractions: number;
  runs: number;
}

export interface PlayerProfile {
  salvage: number;
  weapons: Record<WeaponId, WeaponLoadout>;
  stats: ProfileStats;
}

export function createDefaultProfile(): PlayerProfile {
  const weapons = {} as Record<WeaponId, WeaponLoadout>;
  for (const id of WEAPON_IDS) {
    weapons[id] = {
      equipped: { skin: 'skin_factory' },
      owned: ['skin_factory'],
    };
  }
  return {
    salvage: 420,
    weapons,
    stats: { kills: 0, headshots: 0, bestWave: 0, extractions: 0, runs: 0 },
  };
}

export function normalizeProfile(raw: Partial<PlayerProfile> | null | undefined): PlayerProfile {
  const fallback = createDefaultProfile();
  if (!raw || typeof raw !== 'object') return fallback;
  const profile: PlayerProfile = {
    salvage: Math.max(0, Math.floor(Number(raw.salvage) || 0)),
    weapons: fallback.weapons,
    stats: {
      kills: Math.max(0, Math.floor(Number(raw.stats?.kills) || 0)),
      headshots: Math.max(0, Math.floor(Number(raw.stats?.headshots) || 0)),
      bestWave: Math.max(0, Math.floor(Number(raw.stats?.bestWave) || 0)),
      extractions: Math.max(0, Math.floor(Number(raw.stats?.extractions) || 0)),
      runs: Math.max(0, Math.floor(Number(raw.stats?.runs) || 0)),
    },
  };
  for (const weaponId of WEAPON_IDS) {
    const source = raw.weapons?.[weaponId];
    const owned = new Set<string>(['skin_factory']);
    if (source && Array.isArray(source.owned)) {
      for (const id of source.owned) {
        const def = getAttachment(id);
        if (def && isAttachmentCompatible(def, weaponId)) owned.add(id);
      }
    }
    const equipped: EquippedAttachments = { skin: 'skin_factory' };
    if (source && source.equipped) {
      for (const category of ATTACHMENT_CATEGORIES) {
        const id = source.equipped[category];
        if (!id) continue;
        const def = getAttachment(id);
        if (def && def.category === category && owned.has(id) && isAttachmentCompatible(def, weaponId)) {
          equipped[category] = id;
        }
      }
    }
    profile.weapons[weaponId] = { equipped, owned: Array.from(owned) };
  }
  return profile;
}

export function loadProfile(): PlayerProfile {
  try {
    const raw = localStorage.getItem(PROFILE_KEY);
    if (!raw) return createDefaultProfile();
    return normalizeProfile(JSON.parse(raw) as Partial<PlayerProfile>);
  } catch {
    return createDefaultProfile();
  }
}

export function saveProfile(profile: PlayerProfile): void {
  try {
    localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
  } catch {
    /* Storage can be unavailable; the session still works in memory. */
  }
}

export function clearProfile(): PlayerProfile {
  try {
    localStorage.removeItem(PROFILE_KEY);
  } catch {
    /* ignore */
  }
  return createDefaultProfile();
}
