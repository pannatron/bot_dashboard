import { IBakugan } from '@/app/lib/models/Bakugan';

export interface BakuganExtras {
  [bakuganId: string]: {
    videoUrl?: string;
    imageUrls?: string[];
    descriptionItems?: string[];
    customDescriptions?: string[];
  };
}

export interface BlindBoxStats {
  totalValue: number;
  averageValue: number;
  recommendedPricePerSlot: number;
  profitMargin: number;
  rareThreshold: number;
  rareItems: IBakugan[];
  hasRareItem: boolean;
  top3AboveAverageIds: Set<string>;
}

export interface BlindBoxFormData {
  title: string;
  description: string;
  selectedBakugans: IBakugan[];
  bakuganExtras: BakuganExtras;
  customPricePerSlot: string;
}
