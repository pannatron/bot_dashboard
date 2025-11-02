export type SubscriptionPlan = 'free' | 'pro' | 'elite';

export interface SubscriptionFeatures {
  favorites: boolean;
  portfolio: boolean;
  auctions: boolean;
  analytics: boolean;
}

export const SUBSCRIPTION_FEATURES: Record<SubscriptionPlan, SubscriptionFeatures> = {
  free: {
    favorites: false,
    portfolio: false,
    auctions: true,
    analytics: false,
  },
  pro: {
    favorites: true,
    portfolio: true,
    auctions: true,
    analytics: true,
  },
  elite: {
    favorites: true,
    portfolio: true,
    auctions: true,
    analytics: true,
  },
};

export function hasFeatureAccess(
  userPlan: SubscriptionPlan | undefined,
  feature: keyof SubscriptionFeatures
): boolean {
  if (!userPlan) return false;
  return SUBSCRIPTION_FEATURES[userPlan][feature];
}

export function isProOrHigher(userPlan: SubscriptionPlan | undefined): boolean {
  return userPlan === 'pro' || userPlan === 'elite';
}

export function getUpgradeMessage(feature: string): string {
  return `Upgrade to Pro or Elite to access ${feature} feature`;
}
