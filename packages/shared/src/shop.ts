import { z } from 'zod';

export const SHOP_CATEGORIES = ['frame', 'theme', 'brush', 'title', 'accent'] as const;
export type ShopCategory = (typeof SHOP_CATEGORIES)[number];

export interface ShopItemDefinition {
  id: string;
  category: ShopCategory;
  name: string;
  koreanName: string;
  description: string;
  costXp: number;
  previewValue: string; // hex color, CSS class token, or display badge
  defaultOwned?: boolean;
}

export const SHOP_CATALOG: ShopItemDefinition[] = [
  // Avatar Frames
  { id: 'frame-hanok-ink', category: 'frame', name: 'Hanok Ink', koreanName: '한옥 먹선', description: 'Crisp hairline charcoal frame inspired by woodblock prints.', costXp: 0, previewValue: '#141413', defaultOwned: true },
  { id: 'frame-celadon-jade', category: 'frame', name: 'Celadon Jade Ring', koreanName: '청자 비취', description: 'Restrained Goryeo celadon avatar border.', costXp: 80, previewValue: '#1F8A70' },
  { id: 'frame-namsan-gold', category: 'frame', name: 'Namsan Gold', koreanName: '남산 금빛', description: 'Warm ochre frame celebrating steady streaks.', costXp: 150, previewValue: '#C88A1E' },
  { id: 'frame-taegeuk-minimal', category: 'frame', name: 'Taegeuk Minimal', koreanName: '태극 단선', description: 'Clean indigo and coral dual ring border.', costXp: 240, previewValue: '#3B4CCA' },
  // Paper / Accent Themes (WCAG AA+ deslop-compatible)
  { id: 'theme-warm-hanji', category: 'theme', name: 'Warm Hanji', koreanName: '한지 기본', description: 'Classic warm Korean paper canvas.', costXp: 0, previewValue: '#F7F6F2', defaultOwned: true },
  { id: 'theme-joseon-ivory', category: 'theme', name: 'Joseon Ivory', koreanName: '조선 상아', description: 'Soft sunlit parchment tint for long reading.', costXp: 120, previewValue: '#FAF6EC' },
  { id: 'theme-bukchon-mist', category: 'theme', name: 'Bukchon Mist', koreanName: '북촌 안개', description: 'Cool mineral stone paper tint.', costXp: 120, previewValue: '#F2F4F7' },
  // Hangul Lab Brush Styles
  { id: 'brush-classic-ink', category: 'brush', name: 'Classic Ink', koreanName: '기본 먹', description: 'Clean crisp stroke weight for tracing.', costXp: 0, previewValue: '#141413', defaultOwned: true },
  { id: 'brush-calligraphy', category: 'brush', name: 'Calligraphy Brush', koreanName: '서예 붓', description: 'Rich deep-indigo tapered ink feel.', costXp: 100, previewValue: '#3B4CCA' },
  { id: 'brush-red-stamp', category: 'brush', name: 'Red Stamp (도장)', koreanName: '붉은 도장', description: 'Traditional vermilion seal ink color.', costXp: 140, previewValue: '#B63D2D' },
  // Profile Titles
  { id: 'title-hangul-explorer', category: 'title', name: 'Hangul Explorer', koreanName: '한글 탐험가', description: 'Display title under your profile badge.', costXp: 60, previewValue: '한글 탐험가' },
  { id: 'title-seoul-regular', category: 'title', name: 'Seoul Regular', koreanName: '서울 단골', description: 'Earned cosmetic badge for café & subway masters.', costXp: 160, previewValue: '서울 단골' },
  { id: 'title-sejong-artisan', category: 'title', name: 'Sejong Artisan', koreanName: '세종 장인', description: 'Prestigious cosmetic title for dedicated learners.', costXp: 300, previewValue: '세종 장인' },
  // Hangame / Boss Accents
  { id: 'accent-celadon-pulse', category: 'accent', name: 'Celadon Pulse', koreanName: '비취 잔향', description: 'Subtle jade hit indicator in Hangame & Bosses.', costXp: 90, previewValue: '#1F8A70' },
  { id: 'accent-hanbok-ember', category: 'accent', name: 'Hanbok Ember', koreanName: '한복 주홍', description: 'Warm coral combo accent in active drills.', costXp: 90, previewValue: '#E05A47' },
];

export interface EquippedCosmeticsDTO {
  frame: string;
  theme: string;
  brush: string;
  title: string | null;
  accent: string | null;
}

export const DEFAULT_EQUIPPED_COSMETICS: EquippedCosmeticsDTO = {
  frame: 'frame-hanok-ink',
  theme: 'theme-warm-hanji',
  brush: 'brush-classic-ink',
  title: null,
  accent: null,
};

export interface ShopItemDTO extends ShopItemDefinition {
  owned: boolean;
  equipped: boolean;
}

export interface ShopOverviewResponseDTO {
  totalXp: number;
  xpSpent: number;
  xpBalance: number;
  equipped: EquippedCosmeticsDTO;
  items: ShopItemDTO[];
}

export const ShopPurchaseSchema = z.object({
  itemId: z.string().trim().min(1).max(80),
});

export const ShopEquipSchema = z.object({
  itemId: z.string().trim().min(1).max(80).nullable(),
  category: z.enum(SHOP_CATEGORIES),
});

export interface ShopActionResponseDTO {
  totalXp: number;
  xpSpent: number;
  xpBalance: number;
  equipped: EquippedCosmeticsDTO;
  items: ShopItemDTO[];
}

export type ShopPurchaseInput = z.infer<typeof ShopPurchaseSchema>;
export type ShopEquipInput = z.infer<typeof ShopEquipSchema>;
