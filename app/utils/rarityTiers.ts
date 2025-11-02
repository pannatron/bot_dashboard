// Utility functions for Rarity Tier system
// Used to avoid showing exact prices on public blind box pages for legal compliance

export type RarityTier = 'N' | 'R' | 'RR' | 'TR' | 'SR' | 'SSR' | 'UR';

export interface RarityTierInfo {
  tier: RarityTier;
  label: string;
  color: string;
  bgColor: string;
  borderColor: string;
  glowColor: string;
}

/**
 * Convert price to rarity tier based on price ranges
 * @param price - The price of the item
 * @returns RarityTier
 */
export function priceToRarityTier(price: number): RarityTier {
  if (price >= 20000) return 'UR';
  if (price >= 10000) return 'SSR';
  if (price >= 5000) return 'SR';
  if (price >= 3000) return 'TR';
  if (price >= 1000) return 'RR';
  if (price >= 500) return 'R';
  return 'N';
}

/**
 * Get rarity tier information including colors and labels
 * @param tier - The rarity tier
 * @returns RarityTierInfo
 */
export function getRarityTierInfo(tier: RarityTier): RarityTierInfo {
  const tierInfo: Record<RarityTier, RarityTierInfo> = {
    'N': {
      tier: 'N',
      label: 'Normal',
      color: 'text-gray-400',
      bgColor: 'bg-gray-700',
      borderColor: 'border-gray-600',
      glowColor: 'shadow-gray-500/20'
    },
    'R': {
      tier: 'R',
      label: 'Rare',
      color: 'text-blue-400',
      bgColor: 'bg-blue-900/30',
      borderColor: 'border-blue-500',
      glowColor: 'shadow-blue-500/30'
    },
    'RR': {
      tier: 'RR',
      label: 'Super Rare',
      color: 'text-purple-400',
      bgColor: 'bg-purple-900/30',
      borderColor: 'border-purple-500',
      glowColor: 'shadow-purple-500/30'
    },
    'TR': {
      tier: 'TR',
      label: 'Triple Rare',
      color: 'text-pink-400',
      bgColor: 'bg-pink-900/30',
      borderColor: 'border-pink-500',
      glowColor: 'shadow-pink-500/30'
    },
    'SR': {
      tier: 'SR',
      label: 'Super Rare',
      color: 'text-yellow-400',
      bgColor: 'bg-yellow-900/30',
      borderColor: 'border-yellow-500',
      glowColor: 'shadow-yellow-500/30'
    },
    'SSR': {
      tier: 'SSR',
      label: 'Super Super Rare',
      color: 'text-orange-400',
      bgColor: 'bg-orange-900/30',
      borderColor: 'border-orange-500',
      glowColor: 'shadow-orange-500/30'
    },
    'UR': {
      tier: 'UR',
      label: 'Ultra Rare',
      color: 'text-red-400',
      bgColor: 'bg-gradient-to-r from-red-900/30 to-orange-900/30',
      borderColor: 'border-red-500',
      glowColor: 'shadow-red-500/50'
    }
  };

  return tierInfo[tier];
}

/**
 * Get rarity tier directly from price with full info
 * @param price - The price of the item
 * @returns RarityTierInfo
 */
export function getPriceRarityInfo(price: number): RarityTierInfo {
  const tier = priceToRarityTier(price);
  return getRarityTierInfo(tier);
}
