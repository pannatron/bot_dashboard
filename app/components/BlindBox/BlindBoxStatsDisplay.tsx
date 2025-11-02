import { BlindBoxStats } from './types';

interface BlindBoxStatsDisplayProps {
  stats: BlindBoxStats;
  customPricePerSlot: string;
  onCustomPriceChange: (value: string) => void;
}

export default function BlindBoxStatsDisplay({
  stats,
  customPricePerSlot,
  onCustomPriceChange,
}: BlindBoxStatsDisplayProps) {
  return (
    <div className="bg-gray-700 rounded-lg p-4 space-y-2">
      <div className="flex justify-between text-sm">
        <span className="text-gray-300">Total Value:</span>
        <span className="text-blue-400 font-semibold">
          ฿{stats.totalValue.toLocaleString()}
        </span>
      </div>
      <div className="flex justify-between text-sm">
        <span className="text-gray-300">Average:</span>
        <span className="text-gray-200 font-semibold">
          ฿{Math.round(stats.averageValue).toLocaleString()}
        </span>
      </div>
      <div className="flex justify-between text-sm">
        <span className="text-gray-300">Profit (20%):</span>
        <span className="text-green-400 font-semibold">
          ฿{Math.round(stats.profitMargin).toLocaleString()}
        </span>
      </div>
      <div className="flex justify-between text-sm">
        <span className="text-gray-300">Recommended Price per Slot:</span>
        <span className="text-purple-400 font-bold text-base">
          ฿{stats.recommendedPricePerSlot.toLocaleString()}
        </span>
      </div>
      
      {/* Custom Price Input */}
      <div className="pt-2 border-t border-gray-600">
        <label className="block text-sm font-medium text-gray-300 mb-2">
          Custom Price per Slot <span className="text-gray-500">(Optional)</span>
        </label>
        <input
          type="number"
          value={customPricePerSlot}
          onChange={(e) => onCustomPriceChange(e.target.value)}
          placeholder={`Recommended: ฿${stats.recommendedPricePerSlot.toLocaleString()}`}
          className="w-full px-3 py-2 bg-gray-600 border border-gray-500 rounded text-white placeholder-gray-400 focus:outline-none focus:border-purple-500"
          min="1"
        />
        <p className="text-xs text-gray-400 mt-1">
          Leave empty to use recommended price
        </p>
      </div>
      
      <div className="flex justify-between text-sm pt-2 border-t border-gray-600">
        <span className="text-gray-300">Rare Items (1.5x):</span>
        <span className={`font-semibold ${stats.hasRareItem ? 'text-yellow-400' : 'text-red-400'}`}>
          {stats.rareItems.length} items {stats.hasRareItem ? '✓' : '✗'}
        </span>
      </div>
      {!stats.hasRareItem && (
        <div className="text-xs text-red-400 bg-red-900/20 p-2 rounded">
          ⚠️ Must have at least 1 Bakugan worth ≥ ฿{Math.round(stats.rareThreshold).toLocaleString()}
        </div>
      )}
    </div>
  );
}
