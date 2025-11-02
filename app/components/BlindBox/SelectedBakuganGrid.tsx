import Image from 'next/image';
import { IBakugan } from '@/app/lib/models/Bakugan';
import { BlindBoxStats } from './types';

interface SelectedBakuganGridProps {
  selectedBakugans: IBakugan[];
  stats: BlindBoxStats | null;
  onRemove: (bakugan: IBakugan) => void;
  onClearAll: () => void;
}

export default function SelectedBakuganGrid({
  selectedBakugans,
  stats,
  onRemove,
  onClearAll,
}: SelectedBakuganGridProps) {
  if (selectedBakugans.length === 0) {
    return (
      <div className="text-center py-8 text-gray-400">
        No Bakugan selected yet
      </div>
    );
  }

  return (
    <>
      <div className="grid grid-cols-2 sm:grid-cols-5 md:grid-cols-10 gap-3 mb-4">
        {selectedBakugans.map((bakugan) => {
          const isTop3 = stats?.top3AboveAverageIds.has(bakugan._id?.toString() || '');
          return (
            <div
              key={bakugan._id?.toString()}
              className={`relative aspect-square rounded-lg overflow-hidden border-2 ${
                isTop3 
                  ? 'border-yellow-400 shadow-lg shadow-yellow-400/50' 
                  : 'border-purple-500'
              } bg-gray-700 group`}
            >
              {isTop3 && (
                <div className="absolute top-1 right-1 z-10 bg-yellow-400 text-gray-900 rounded-full w-5 h-5 flex items-center justify-center text-xs font-bold">
                  ★
                </div>
              )}
              {bakugan.imageUrl ? (
                <Image
                  src={bakugan.imageUrl}
                  alt={bakugan.names[0]}
                  width={100}
                  height={100}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-gray-500">
                  ?
                </div>
              )}
              <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/80 to-transparent p-1">
                <div className="text-xs text-white font-semibold text-center truncate">
                  ฿{bakugan.currentPrice.toLocaleString()}
                </div>
              </div>
              <button
                onClick={() => onRemove(bakugan)}
                className="absolute inset-0 bg-red-600/80 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center z-20"
              >
                <span className="text-white font-bold">✕</span>
              </button>
            </div>
          );
        })}
      </div>
    </>
  );
}
