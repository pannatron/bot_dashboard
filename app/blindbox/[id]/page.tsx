'use client';

import { useState, useEffect } from 'react';
import { useSession } from 'next-auth/react';
import { useParams, useRouter } from 'next/navigation';
import Image from 'next/image';
import Link from 'next/link';
import { getAblyClient } from '@/app/lib/ably';
import { getPriceRarityInfo } from '@/app/utils/rarityTiers';

interface BlindBoxData {
  _id: string;
  title: string;
  description?: string;
  creatorId: string;
  creatorName: string;
  totalValue: number;
  averageValue: number;
  pricePerSlot: number;
  profitMargin: number;
  bakuganItems: Array<{
    bakuganId: string;
    name: string;
    imageUrl: string;
    imageUrls?: string[]; // Additional images uploaded during blind box creation
    price: number;
    isRare: boolean;
    videoUrl?: string;
    description?: string;
  }>;
  slots: Array<{
    slotNumber: number;
    userId?: string;
    username?: string;
    isPaid: boolean;
    paidAt?: string;
    assignedBakuganId?: string;
    assignedAt?: string;
  }>;
  status: 'active' | 'completed' | 'cancelled';
  createdAt: string;
}

export default function BlindBoxDetailPage() {
  const { data: session } = useSession();
  const params = useParams();
  const router = useRouter();
  const [blindBox, setBlindBox] = useState<BlindBoxData | null>(null);
  const [loading, setLoading] = useState(true);
  const [reserving, setReserving] = useState(false);
  const [error, setError] = useState('');
  const [selectedSlot, setSelectedSlot] = useState<number | null>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [revealedSlots, setRevealedSlots] = useState<Set<number>>(new Set());
  const [currentRevealingSlot, setCurrentRevealingSlot] = useState<number | null>(null);
  const [showRevealModal, setShowRevealModal] = useState(false);
  const [revealStage, setRevealStage] = useState<'particles' | 'reveal' | 'complete'>('particles');
  const [revealingBakugan, setRevealingBakugan] = useState<any>(null);
  const [hoveredBakugan, setHoveredBakugan] = useState<number | null>(null);
  const [mediaViewerOpen, setMediaViewerOpen] = useState(false);
  const [selectedBakuganForViewer, setSelectedBakuganForViewer] = useState<any>(null);
  const [currentPreviewIndex, setCurrentPreviewIndex] = useState(0);
  const [isViewingVideo, setIsViewingVideo] = useState(true); // Track if viewing video or image

  useEffect(() => {
    fetchBlindBox();
  }, [params.id]);

  // Ably real-time subscription
  useEffect(() => {
    if (!params.id) return;

    let channel: any = null;
    
    try {
      const ably = getAblyClient();
      ably.connection.connect();
      
      channel = ably.channels.get(`blindbox-${params.id}`);
      
      // Subscribe to slot reservations
      channel.subscribe('slot-reserved', (message: any) => {
        console.log('Slot reserved:', message.data);
        setBlindBox(prev => {
          if (!prev) return prev;
          return {
            ...prev,
            slots: prev.slots.map(slot => {
              if (slot.slotNumber === message.data.slotNumber) {
                return {
                  ...slot,
                  userId: message.data.userId,
                  username: message.data.username,
                  isPaid: true,
                  paidAt: message.data.paidAt
                };
              }
              return slot;
            })
          };
        });
      });

      // Subscribe to draw completion
      channel.subscribe('draw-completed', (message: any) => {
        console.log('Draw completed:', message.data);
        setIsDrawing(true);
        setTimeout(() => {
          fetchBlindBox();
        }, 2000);
      });

    } catch (error) {
      console.error('Failed to setup Ably:', error);
    }

    return () => {
      if (channel) {
        channel.unsubscribe();
        channel.detach();
      }
    };
  }, [params.id]);

  const fetchBlindBox = async () => {
    try {
      setLoading(true);
      const response = await fetch(`/api/blindbox/${params.id}`);
      const data = await response.json();
      
      if (data.success) {
        setBlindBox(data.blindBox);
        if (data.blindBox.status === 'completed') {
          setIsDrawing(false);
        }
      } else {
        setError('Mystery Box not found');
      }
    } catch (error) {
      console.error('Error fetching blindbox:', error);
      setError('Failed to load data');
    } finally {
      setLoading(false);
    }
  };

  const handleReserveSlot = async (slotNumber: number) => {
    if (!session) {
      router.push('/auth/signin');
      return;
    }

    try {
      setReserving(true);
      setError('');

      const response = await fetch(`/api/blindbox/${params.id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ slotNumber }),
      });

      const data = await response.json();

      if (data.success) {
        setBlindBox(data.blindBox);
        setSelectedSlot(null);
        
        if (data.allSlotsFilled) {
          // Show drawing animation
          setIsDrawing(true);
          setTimeout(() => {
            fetchBlindBox();
          }, 3000);
        }
      } else {
        setError(data.error || 'Failed to reserve slot');
      }
    } catch (error) {
      console.error('Error reserving slot:', error);
      setError('Failed to reserve slot');
    } finally {
      setReserving(false);
    }
  };

  const handleRevealSlot = (slotNumber: number) => {
    if (!blindBox || blindBox.status !== 'completed') return;
    
    const bakugan = getAssignedBakugan(slotNumber);
    if (!bakugan) return;
    
    // Start reveal animation
    setCurrentRevealingSlot(slotNumber);
    setRevealingBakugan(bakugan);
    setRevealStage('particles');
    setShowRevealModal(true);
    
    // Stage 1: Particles and light effects (2 seconds)
    setTimeout(() => {
      setRevealStage('reveal');
    }, 2000);
    
    // Stage 2: Show full details (after 1 more second)
    setTimeout(() => {
      setRevealStage('complete');
    }, 3000);
  };

  const handleCloseReveal = () => {
    if (!currentRevealingSlot) return;
    
    // Add to revealed slots
    setRevealedSlots(prev => new Set(Array.from(prev).concat([currentRevealingSlot])));
    
    // Reset states
    setShowRevealModal(false);
    setCurrentRevealingSlot(null);
    setRevealingBakugan(null);
    setRevealStage('particles');
  };

  const handleRevealAll = () => {
    if (!blindBox || blindBox.status !== 'completed') return;
    
    const allSlotNumbers = blindBox.slots.map(s => s.slotNumber);
    setRevealedSlots(new Set<number>(allSlotNumbers));
  };

  const getAssignedBakugan = (slotNumber: number) => {
    const slot = blindBox?.slots.find(s => s.slotNumber === slotNumber);
    if (slot?.assignedBakuganId) {
      return blindBox?.bakuganItems.find(b => b.bakuganId === slot.assignedBakuganId);
    }
    return null;
  };

  const getTop3AboveAverage = () => {
    if (!blindBox) return new Set<string>();
    
    const aboveAverage = blindBox.bakuganItems
      .filter(b => b.price > blindBox.averageValue)
      .sort((a, b) => b.price - a.price)
      .slice(0, 3);
    
    return new Set(aboveAverage.map(b => b.bakuganId));
  };

  const top3AboveAverageIds = getTop3AboveAverage();

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-900 flex items-center justify-center">
        <div className="text-center">
          <div className="relative w-16 h-16 mx-auto mb-4">
            <div className="absolute inset-0 border-4 border-blue-500 border-t-transparent rounded-full animate-spin"></div>
          </div>
          <div className="text-white text-lg">Loading Mystery Box...</div>
        </div>
      </div>
    );
  }

  if (!blindBox) {
    return (
      <div className="min-h-screen bg-gray-900 flex items-center justify-center">
        <div className="text-center bg-gray-800 p-8 rounded-xl border border-gray-700">
          <div className="text-5xl mb-4">❌</div>
          <h2 className="text-2xl font-bold text-white mb-2">Mystery Box Not Found</h2>
          <p className="text-gray-400 mb-6">{error}</p>
          <Link
            href="/blindbox"
            className="px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-500 transition-colors inline-block"
          >
            ← Back to List
          </Link>
        </div>
      </div>
    );
  }

  const filledSlots = blindBox.slots.filter(s => s.isPaid).length;
  const isCompleted = blindBox.status === 'completed';
  const progressPercent = (filledSlots / 10) * 100;

  return (
    <div className="min-h-screen bg-gray-900 py-8">
      <div className="container mx-auto px-4 max-w-6xl">
        {/* Header */}
        <div className="mb-6 animate-fade-in">
          <Link 
            href="/blindbox" 
            className="text-blue-400 hover:text-blue-300 mb-4 inline-flex items-center gap-2 transition-colors"
          >
            ← Back to List
          </Link>
          
          {/* Title Banner */}
          <div className="bg-gray-800 border border-gray-700 rounded-xl p-6 mt-4">
            <div className="flex items-start justify-between flex-wrap gap-4">
              <div>
                <h1 className="text-3xl font-bold text-white mb-2">
                  {blindBox.title}
                </h1>
                {blindBox.description && (
                  <p className="text-gray-400">{blindBox.description}</p>
                )}
                <p className="text-sm text-gray-500 mt-2">
                  Created by: <span className="text-blue-400">{blindBox.creatorName}</span>
                </p>
              </div>
              
              {/* Status Badge */}
              <div>
                <span
                  className={`px-4 py-2 rounded-lg text-sm font-semibold inline-flex items-center gap-2 ${
                    blindBox.status === 'active'
                      ? 'bg-green-900/50 text-green-400 border border-green-700'
                      : blindBox.status === 'completed'
                      ? 'bg-blue-900/50 text-blue-400 border border-blue-700'
                      : 'bg-gray-700 text-gray-400 border border-gray-600'
                  }`}
                >
                  {blindBox.status === 'active' ? (
                    <>🟢 ACTIVE</>
                  ) : blindBox.status === 'completed' ? (
                    <>✅ COMPLETED</>
                  ) : (
                    <>❌ CANCELLED</>
                  )}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Progress Bar */}
        <div className="bg-gray-800 border border-gray-700 rounded-xl p-6 mb-6 animate-slide-in">
          <div className="flex justify-between items-center mb-3">
            <h3 className="text-xl font-bold text-white">Mystery Box Progress</h3>
            <div className="text-right">
              <div className="text-2xl font-bold text-blue-400">
                {filledSlots}/10
              </div>
              <div className="text-xs text-gray-500">Slots Filled</div>
            </div>
          </div>
          
          <div className="relative">
            <div className="w-full bg-gray-700 rounded-full h-6 overflow-hidden">
              <div
                className="bg-blue-600 h-6 rounded-full transition-all duration-500"
                style={{ width: `${progressPercent}%` }}
              ></div>
            </div>
            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 text-white text-sm font-semibold">
              {progressPercent.toFixed(0)}%
            </div>
          </div>
          
          {!isCompleted && filledSlots < 10 && (
            <p className="text-center text-gray-400 mt-3 text-sm">
              {10 - filledSlots} more slot{10 - filledSlots !== 1 ? 's' : ''} until the draw
            </p>
          )}
        </div>

        {/* Drawing Animation */}
        {isDrawing && (
          <div className="fixed inset-0 bg-black/90 flex items-center justify-center z-50 animate-fade-in">
            <div className="text-center">
              <div className="relative w-32 h-32 mx-auto mb-6">
                <div className="absolute inset-0 border-8 border-yellow-500 border-t-transparent rounded-full animate-spin"></div>
                <div className="absolute inset-2 border-8 border-blue-500 border-t-transparent rounded-full animate-spin-slow"></div>
                <div className="absolute inset-0 flex items-center justify-center text-5xl animate-pulse">
                  🎲
                </div>
              </div>
              <h2 className="text-3xl font-bold text-white mb-2 animate-pulse">
                Drawing Prizes...
              </h2>
              <p className="text-gray-400">Please wait while we randomly assign your prizes!</p>
            </div>
          </div>
        )}

        {/* Reveal Animation Modal */}
        {showRevealModal && revealingBakugan && (
          <div className="fixed inset-0 bg-black/95 flex items-center justify-center z-50 animate-fade-in">
            <div className="relative w-full max-w-2xl mx-4">
              {/* Particle Effects Stage */}
              {revealStage === 'particles' && (
                <div className="text-center">
                  {/* Rotating Glow Effects */}
                  <div className="relative w-64 h-64 mx-auto mb-8">
                    {/* Multiple rotating rings */}
                    <div className="absolute inset-0 border-8 border-yellow-500 border-t-transparent rounded-full animate-spin"></div>
                    <div className="absolute inset-4 border-8 border-orange-500 border-t-transparent rounded-full animate-spin-reverse" style={{ animationDuration: '1.5s' }}></div>
                    <div className="absolute inset-8 border-8 border-red-500 border-t-transparent rounded-full animate-spin" style={{ animationDuration: '2s' }}></div>
                    
                    {/* Center glow */}
                    <div className="absolute inset-0 flex items-center justify-center">
                      <div className="w-32 h-32 bg-gradient-radial from-yellow-400 via-orange-500 to-transparent rounded-full animate-pulse"></div>
                    </div>
                    
                    {/* Sparkles */}
                    <div className="absolute inset-0">
                      {[...Array(8)].map((_, i) => (
                        <div
                          key={i}
                          className="absolute w-4 h-4 bg-yellow-300 rounded-full animate-ping"
                          style={{
                            top: `${50 + 40 * Math.sin((i * Math.PI) / 4)}%`,
                            left: `${50 + 40 * Math.cos((i * Math.PI) / 4)}%`,
                            animationDelay: `${i * 0.1}s`,
                          }}
                        ></div>
                      ))}
                    </div>
                    
                    {/* Mystery box icon */}
                    <div className="absolute inset-0 flex items-center justify-center">
                      <div className="text-8xl animate-bounce-slow">📦</div>
                    </div>
                  </div>
                  
                  <h2 className="text-4xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-yellow-400 via-orange-500 to-red-500 mb-4 animate-pulse">
                    ✨ Opening Your Prize... ✨
                  </h2>
                  <p className="text-xl text-gray-300 animate-pulse">Get ready for something amazing!</p>
                </div>
              )}

              {/* Reveal Stage - Bakugan Appears */}
              {revealStage === 'reveal' && (
                <div className="text-center animate-scale-in">
                  {/* Burst effect */}
                  <div className="relative mb-8">
                    <div className="absolute inset-0 w-96 h-96 mx-auto">
                      {[...Array(12)].map((_, i) => (
                        <div
                          key={i}
                          className="absolute top-1/2 left-1/2 w-2 h-20 bg-gradient-to-t from-yellow-400 to-transparent animate-burst"
                          style={{
                            transform: `rotate(${i * 30}deg) translateY(-50px)`,
                            transformOrigin: 'bottom center',
                            animationDelay: `${i * 0.05}s`,
                          }}
                        ></div>
                      ))}
                    </div>
                    
                    {/* Bakugan Image */}
                    <div className="relative w-80 h-80 mx-auto">
                      <div className="absolute inset-0 bg-gradient-radial from-yellow-500/50 via-orange-500/30 to-transparent rounded-full animate-pulse"></div>
                      <div className="relative w-full h-full rounded-2xl overflow-hidden border-4 border-yellow-500 shadow-2xl shadow-yellow-500/50 animate-bounce-in">
                        {revealingBakugan.imageUrl ? (
                          <Image
                            src={revealingBakugan.imageUrl}
                            alt={revealingBakugan.name}
                            width={320}
                            height={320}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="w-full h-full bg-gradient-to-br from-gray-700 to-gray-800 flex items-center justify-center text-9xl">
                            🎁
                          </div>
                        )}
                      </div>
                      
                      {/* Sparkle effects around image */}
                      <div className="absolute -top-4 -right-4 text-4xl animate-ping">✨</div>
                      <div className="absolute -top-4 -left-4 text-4xl animate-ping" style={{ animationDelay: '0.2s' }}>✨</div>
                      <div className="absolute -bottom-4 -right-4 text-4xl animate-ping" style={{ animationDelay: '0.4s' }}>✨</div>
                      <div className="absolute -bottom-4 -left-4 text-4xl animate-ping" style={{ animationDelay: '0.6s' }}>✨</div>
                    </div>
                  </div>
                  
                  <h2 className="text-3xl font-bold text-yellow-400 mb-2 animate-pulse">
                    🎊 Congratulations! 🎊
                  </h2>
                  <p className="text-xl text-gray-300">You won something special...</p>
                </div>
              )}

              {/* Complete Stage - Show Details + Close Button */}
              {revealStage === 'complete' && (
                <div className="text-center animate-fade-in">
                  {/* Bakugan Image - BIGGER! */}
                  <div className="relative mb-4">
                    <div className="relative w-96 h-96 mx-auto">
                      <div className="absolute inset-0 bg-gradient-radial from-yellow-500/30 to-transparent rounded-full animate-pulse"></div>
                      <div className="relative w-full h-full rounded-2xl overflow-hidden border-4 border-yellow-500 shadow-2xl shadow-yellow-500/50">
                        {revealingBakugan.imageUrl ? (
                          <Image
                            src={revealingBakugan.imageUrl}
                            alt={revealingBakugan.name}
                            width={384}
                            height={384}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="w-full h-full bg-gradient-to-br from-gray-700 to-gray-800 flex items-center justify-center text-9xl">
                            🎁
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                  
                  {/* Prize Details - Compact */}
                  <div className="bg-gradient-to-r from-gray-800/80 to-gray-900/80 rounded-xl p-4 border border-yellow-500/50 shadow-xl max-w-md mx-auto">
                    <h2 className="text-2xl font-bold text-white mb-2 animate-slide-in">
                      {revealingBakugan.name}
                    </h2>
                    
                    <div className="flex items-center justify-center gap-3 mb-2 animate-slide-in" style={{ animationDelay: '0.1s' }}>
                      {(() => {
                        const rarityInfo = getPriceRarityInfo(revealingBakugan.price);
                        return (
                          <div className={`inline-flex items-center gap-2 px-4 py-2 ${rarityInfo.bgColor} ${rarityInfo.borderColor} border rounded-lg ${rarityInfo.glowColor}`}>
                            <span className={`text-2xl font-bold ${rarityInfo.color}`}>
                              {rarityInfo.tier}
                            </span>
                            <span className="text-xs text-gray-300">{rarityInfo.label}</span>
                          </div>
                        );
                      })()}
                      
                      {revealingBakugan.isRare && (
                        <div className="inline-flex items-center px-3 py-2 bg-gradient-to-r from-yellow-500 to-orange-500 text-white text-sm font-bold rounded-lg animate-pulse">
                          ⭐ RARE
                        </div>
                      )}
                    </div>
                    
                    {revealingBakugan.price > blindBox.averageValue && (
                      <div className="text-sm text-yellow-400 font-semibold mb-2 animate-bounce">
                        🎉 Above Average!
                      </div>
                    )}
                    
                    <div className="mt-3 p-2 bg-gray-700/50 rounded text-xs">
                      <p className="text-gray-300">Slot <span className="text-blue-400 font-bold">#{currentRevealingSlot}</span> • Added to portfolio</p>
                    </div>
                  </div>
                  
                  {/* Close Button */}
                  <button
                    onClick={handleCloseReveal}
                    className="mt-4 px-6 py-3 bg-gradient-to-r from-blue-600 to-purple-600 text-white text-base font-bold rounded-lg hover:from-blue-500 hover:to-purple-500 transition-all transform hover:scale-105 shadow-lg animate-slide-in"
                    style={{ animationDelay: '0.2s' }}
                  >
                    ✓ Close
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
          {/* Prize Pool Info */}
          <div className="bg-gray-800 border border-gray-700 rounded-xl p-6 animate-slide-in-left">
            <h3 className="text-xl font-bold text-white mb-4">💎 Prize Pool</h3>
            <div className="space-y-3">
              <div className="flex justify-between items-center p-3 bg-gray-700/50 rounded-lg transition-all hover:bg-gray-700">
                <span className="text-gray-400">Cost per Box:</span>
                <span className="text-xl font-bold text-green-400">฿{blindBox.pricePerSlot.toLocaleString()}</span>
              </div>
              <div className="flex justify-between items-center p-3 bg-gray-700/50 rounded-lg transition-all hover:bg-gray-700">
                <span className="text-gray-400">Total Slots:</span>
                <span className="text-lg font-semibold text-blue-400">10 Slots</span>
              </div>
              {(() => {
                // Calculate rarity distribution
                const rarityCount = {
                  'RR+': 0, // RR and above (1000+)
                  'SR+': 0, // SR and above (5000+)
                  'SSR+': 0 // SSR and above (10000+)
                };
                
                blindBox.bakuganItems.forEach(item => {
                  if (item.price >= 10000) {
                    rarityCount['SSR+']++;
                    rarityCount['SR+']++;
                    rarityCount['RR+']++;
                  } else if (item.price >= 5000) {
                    rarityCount['SR+']++;
                    rarityCount['RR+']++;
                  } else if (item.price >= 1000) {
                    rarityCount['RR+']++;
                  }
                });
                
                const rrPlusPercent = (rarityCount['RR+'] / 10 * 100).toFixed(0);
                const srPlusPercent = (rarityCount['SR+'] / 10 * 100).toFixed(0);
                const ssrPlusPercent = (rarityCount['SSR+'] / 10 * 100).toFixed(0);
                
                return (
                  <>
                    <div className="flex justify-between items-center p-3 bg-purple-900/20 border border-purple-500/30 rounded-lg transition-all hover:bg-purple-900/30">
                      <span className="text-purple-300">🎲 RR+ Chance:</span>
                      <span className="text-lg font-semibold text-purple-400">{rrPlusPercent}%</span>
                    </div>
                    {rarityCount['SR+'] > 0 && (
                      <div className="flex justify-between items-center p-3 bg-yellow-900/20 border border-yellow-500/30 rounded-lg transition-all hover:bg-yellow-900/30">
                        <span className="text-yellow-300">⭐ SR+ Chance:</span>
                        <span className="text-lg font-semibold text-yellow-400">{srPlusPercent}%</span>
                      </div>
                    )}
                    {rarityCount['SSR+'] > 0 && (
                      <div className="flex justify-between items-center p-3 bg-orange-900/20 border border-orange-500/30 rounded-lg transition-all hover:bg-orange-900/30">
                        <span className="text-orange-300">✨ SSR+ Chance:</span>
                        <span className="text-lg font-semibold text-orange-400">{ssrPlusPercent}%</span>
                      </div>
                    )}
                  </>
                );
              })()}
            </div>
          </div>

          {/* Mystery Items Grid */}
          <div className="bg-gray-800 border border-gray-700 rounded-xl p-6 animate-slide-in-right">
            <h3 className="text-xl font-bold text-white mb-4">🎁 Mystery Items</h3>
            <div className="grid grid-cols-5 gap-2">
              {blindBox.bakuganItems.map((bakugan, idx) => {
                const isTop3 = top3AboveAverageIds.has(bakugan.bakuganId);
                const rarityInfo = getPriceRarityInfo(bakugan.price);
                const isHovered = hoveredBakugan === idx;
                return (
                  <div
                    key={idx}
                    className="relative"
                    onMouseEnter={() => setHoveredBakugan(idx)}
                    onMouseLeave={() => setHoveredBakugan(null)}
                  >
                    <div
                      className={`group relative aspect-square rounded-lg overflow-hidden transition-all duration-300 hover:scale-110 animate-fade-in-scale cursor-pointer ${
                        isTop3
                          ? 'border-2 border-yellow-500 shadow-lg shadow-yellow-500/30'
                          : bakugan.isRare
                          ? 'border-2 border-yellow-600'
                          : 'border border-gray-600'
                      }`}
                      style={{ animationDelay: `${idx * 50}ms` }}
                      onClick={() => {
                        setSelectedBakuganForViewer(bakugan);
                        setMediaViewerOpen(true);
                      }}
                    >
                      {isTop3 && (
                        <div className="absolute top-0.5 right-0.5 z-10 bg-yellow-500 text-gray-900 rounded-full w-5 h-5 flex items-center justify-center text-xs font-bold animate-pulse">
                          ★
                        </div>
                      )}
                      {bakugan.imageUrl ? (
                        <Image
                          src={bakugan.imageUrl}
                          alt={bakugan.name}
                          fill
                          sizes="100px"
                          className="object-cover"
                        />
                      ) : (
                        <div className="w-full h-full bg-gray-700 flex items-center justify-center text-gray-500">
                          ?
                        </div>
                      )}
                      <div className="absolute inset-0 bg-gradient-to-t from-black/90 to-transparent opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-end p-1">
                        <div className="text-xs text-white font-semibold text-center truncate w-full">
                          {bakugan.name}
                        </div>
                        <div className={`text-xs ${rarityInfo.color} font-bold`}>
                          {rarityInfo.tier}
                        </div>
                      </div>
                    </div>
                    
                    {/* Hover Tooltip for Description */}
                    {isHovered && bakugan.description && (
                      <div className="absolute z-50 bottom-full left-1/2 -translate-x-1/2 mb-2 w-72 p-4 bg-gray-900 border border-gray-600 rounded-lg shadow-xl animate-fade-in pointer-events-none">
                        <div className="text-sm font-semibold text-white mb-3">{bakugan.name}</div>
                        
                        {/* Description as highlighted bullet points */}
                        <div className="space-y-1.5 mb-3">
                          {bakugan.description.split(' • ').map((item, idx) => (
                            <div key={idx} className="flex items-start gap-2">
                              <div className="flex-shrink-0 w-1.5 h-1.5 rounded-full bg-blue-400 mt-1.5"></div>
                              <div className="text-xs text-gray-200 leading-relaxed flex-1 bg-gray-800/50 px-2 py-1 rounded">
                                {item.trim()}
                              </div>
                            </div>
                          ))}
                        </div>
                        
                        <div className="flex items-center justify-center text-xs">
                          <span className={`${rarityInfo.color} font-bold px-2 py-1 rounded bg-gray-800/50`}>{rarityInfo.tier}</span>
                        </div>
                        
                        {(bakugan.videoUrl || (bakugan.imageUrls && bakugan.imageUrls.length > 0)) && (
                          <div className="mt-2 text-xs text-blue-400 flex items-center justify-center gap-1 bg-blue-900/20 px-2 py-1 rounded">
                            <span>🖼️</span>
                            <span>Click to view media</span>
                          </div>
                        )}
                        
                        {/* Arrow pointing down */}
                        <div className="absolute top-full left-1/2 -translate-x-1/2 -mt-1">
                          <div className="w-0 h-0 border-l-4 border-r-4 border-t-4 border-l-transparent border-r-transparent border-t-gray-600"></div>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
            <p className="text-center text-gray-500 text-xs mt-3">
              ★ = Top 3 Prizes • Hover for details • Click to view media
            </p>
          </div>
        </div>

        {/* Reveal All Button */}
        {isCompleted && revealedSlots.size < 10 && (
          <div className="mb-4 flex justify-center animate-fade-in">
            <button
              onClick={handleRevealAll}
              className="px-6 py-3 bg-gradient-to-r from-yellow-500 to-orange-500 text-white rounded-lg font-bold hover:from-yellow-600 hover:to-orange-600 transition-all transform hover:scale-105 shadow-lg"
            >
              ✨ Reveal All Prizes
            </button>
          </div>
        )}

        {/* Legal Disclaimer */}
        {blindBox.status === 'active' && (
          <div className="bg-yellow-900/20 border border-yellow-700/50 rounded-xl p-4 mb-6 animate-fade-in">
            <p className="text-center text-yellow-300 text-sm font-medium">
              ⚠️ For collection and entertainment purposes only. No buy-back or value guarantee.
            </p>
          </div>
        )}

        {/* Slots Grid */}
        <div className="bg-gray-800 border border-gray-700 rounded-xl p-6 animate-fade-in">
          <h3 className="text-2xl font-bold text-white mb-4">🎰 Choose Your Slot</h3>
          
          {!isCompleted && blindBox.status === 'active' && (
            <div className="bg-blue-900/20 border border-blue-700/50 rounded-lg p-3 mb-4 animate-pulse">
              <p className="text-center text-blue-300 text-sm flex items-center justify-center gap-2">
                <Image src="/dragon.png" alt="Dragon" width={40} height={40} style={{ width: 'auto', height: 'auto' }} className="inline-block" />
                Click on any available slot to reserve your Mystery Box!
              </p>
            </div>
          )}

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            {blindBox.slots.map((slot, idx) => {
              const assignedBakugan = getAssignedBakugan(slot.slotNumber);
              const isMySlot = slot.userId === session?.user?.id;
              const isRevealed = revealedSlots.has(slot.slotNumber);
              const isRevealing = currentRevealingSlot === slot.slotNumber;

              return (
                <div
                  key={slot.slotNumber}
                  className={`relative rounded-lg p-3 border-2 transition-all duration-300 animate-fade-in-scale ${
                    slot.isPaid
                      ? isMySlot
                        ? 'bg-blue-900/30 border-blue-500'
                        : 'bg-gray-700/50 border-gray-600'
                      : 'bg-gray-800 border-gray-600 hover:border-blue-500 cursor-pointer hover:bg-gray-750 hover:scale-105'
                  } ${isRevealing ? 'animate-flip' : ''}`}
                  style={{ animationDelay: `${idx * 30}ms` }}
                  onClick={() => {
                    if (!slot.isPaid && blindBox.status === 'active') {
                      setSelectedSlot(slot.slotNumber);
                    } else if (isCompleted && assignedBakugan && !isRevealed) {
                      handleRevealSlot(slot.slotNumber);
                    }
                  }}
                >
                  <div className="text-center">
                    <div className="text-2xl font-bold text-blue-400 mb-2">
                      #{slot.slotNumber}
                    </div>
                    
                    {isCompleted && assignedBakugan ? (
                      isRevealed ? (
                        <div className="space-y-1 animate-reveal">
                          <div className="aspect-square rounded-md overflow-hidden mb-2 border border-yellow-500">
                            {assignedBakugan.imageUrl ? (
                              <Image
                                src={assignedBakugan.imageUrl}
                                alt={assignedBakugan.name}
                                fill
                                sizes="100px"
                                className="object-cover"
                              />
                            ) : (
                              <div className="w-full h-full bg-gray-700 flex items-center justify-center text-2xl">🎁</div>
                            )}
                          </div>
                          <div className="text-xs text-white font-semibold truncate">{assignedBakugan.name}</div>
                          {(() => {
                            const rarityInfo = getPriceRarityInfo(assignedBakugan.price);
                            return (
                              <div className={`inline-block px-2 py-1 ${rarityInfo.bgColor} ${rarityInfo.borderColor} border rounded text-xs font-bold`}>
                                <span className={rarityInfo.color}>{rarityInfo.tier}</span>
                              </div>
                            );
                          })()}
                          {assignedBakugan.isRare && (
                            <div className="inline-block px-2 py-0.5 bg-yellow-600 text-white text-xs font-bold rounded animate-pulse ml-1">
                              ⭐
                            </div>
                          )}
                          {isMySlot && (
                            <div className="inline-block px-2 py-0.5 bg-green-600 text-white text-xs font-bold rounded mt-1">
                              YOUR PRIZE
                            </div>
                          )}
                        </div>
                      ) : (
                        <div className="space-y-1 cursor-pointer">
                          <div className="aspect-square rounded-md overflow-hidden mb-2 border-2 border-yellow-500 bg-gradient-to-br from-yellow-500/20 to-orange-500/20 flex items-center justify-center animate-pulse">
                            <div className="text-4xl">📦</div>
                          </div>
                          <div className="text-xs font-semibold text-yellow-400">CLICK TO REVEAL</div>
                          {isMySlot && (
                            <div className="inline-block px-2 py-0.5 bg-green-600 text-white text-xs font-bold rounded">
                              YOUR SLOT
                            </div>
                          )}
                        </div>
                      )
                    ) : slot.isPaid ? (
                      <div className="space-y-1">
                        <div className="text-sm font-semibold text-gray-300">✓ Reserved</div>
                        <div className="text-xs text-gray-400 truncate">{slot.username}</div>
                        {isMySlot && (
                          <div className="inline-block px-2 py-0.5 bg-green-600 text-white text-xs font-bold rounded">
                            YOUR SLOT
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="space-y-1">
                        <div className="text-4xl mb-1 animate-bounce-slow">🎁</div>
                        <div className="text-xs font-semibold text-gray-400">AVAILABLE</div>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Media Viewer Modal */}
        {mediaViewerOpen && selectedBakuganForViewer && (
          <div className="fixed inset-0 bg-black/95 flex items-center justify-center z-50 p-4 animate-fade-in" onClick={() => setMediaViewerOpen(false)}>
            <div 
              className="relative w-full max-w-4xl max-h-[90vh] overflow-y-auto" 
              onClick={(e) => e.stopPropagation()}
              onMouseEnter={() => {
                // Reset to video view when opening modal
                setIsViewingVideo(true);
                setCurrentPreviewIndex(0);
              }}
            >
              {/* Close Button */}
              <button
                onClick={() => setMediaViewerOpen(false)}
                className="absolute -top-12 right-0 text-white hover:text-red-400 transition-colors z-20"
              >
                <svg className="w-10 h-10" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>

              <div className="bg-gray-800 border border-gray-700 rounded-xl overflow-hidden animate-scale-in">
                {(() => {
                  const additionalImages = selectedBakuganForViewer.imageUrls || [];
                  const hasVideo = !!selectedBakuganForViewer.videoUrl;

                  // Main display area - shows either video or selected image
                  return (
                    <>
                      {/* Main View Area */}
                      <div className="relative bg-black">
                        {isViewingVideo && hasVideo ? (
                          // Video View
                          <video
                            src={selectedBakuganForViewer.videoUrl}
                            controls
                            autoPlay
                            loop
                            playsInline
                            className="w-full max-h-[60vh] object-contain"
                          >
                            Your browser does not support the video tag.
                          </video>
                        ) : additionalImages.length > 0 && currentPreviewIndex >= 0 && additionalImages[currentPreviewIndex] ? (
                          // Image View with navigation
                          <div className="relative">
                            <div className="relative w-full" style={{ paddingBottom: '60%' }}>
                              <Image
                                src={additionalImages[currentPreviewIndex]}
                                alt={selectedBakuganForViewer.name}
                                fill
                                sizes="(max-width: 768px) 100vw, (max-width: 1200px) 80vw, 1200px"
                                priority
                                className="object-contain"
                              />
                            </div>
                            
                            {/* Image Navigation Arrows */}
                            {additionalImages.length > 1 && (
                              <>
                                <button
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setCurrentPreviewIndex((prev) => 
                                      prev > 0 ? prev - 1 : additionalImages.length - 1
                                    );
                                  }}
                                  className="absolute left-4 top-1/2 -translate-y-1/2 bg-black/70 hover:bg-black/90 text-white p-3 rounded-full transition-all z-10 text-lg"
                                >
                                  ←
                                </button>
                                <button
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setCurrentPreviewIndex((prev) => 
                                      prev < additionalImages.length - 1 ? prev + 1 : 0
                                    );
                                  }}
                                  className="absolute right-4 top-1/2 -translate-y-1/2 bg-black/70 hover:bg-black/90 text-white p-3 rounded-full transition-all z-10 text-lg"
                                >
                                  →
                                </button>
                              </>
                            )}

                            {/* Image counter */}
                            <div className="absolute bottom-4 left-1/2 -translate-x-1/2 bg-black/70 px-3 py-1 rounded-full text-white text-sm">
                              {currentPreviewIndex + 1} / {additionalImages.length}
                            </div>
                          </div>
                        ) : (
                          // No media
                          <div className="w-full h-96 flex items-center justify-center text-gray-500 text-6xl">
                            🎁
                          </div>
                        )}
                      </div>

                      {/* Thumbnail Gallery Below */}
                      {(hasVideo || additionalImages.length > 0) && (
                        <div className="bg-gray-900 p-3">
                          <div className="max-w-2xl mx-auto">
                            <p className="text-xs text-gray-400 mb-2 text-center">
                              Click to switch view
                            </p>
                            <div className="flex gap-2 justify-center flex-wrap">
                              {/* Video Thumbnail */}
                              {hasVideo && (
                                <button
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setIsViewingVideo(true);
                                  }}
                                  className={`relative flex-shrink-0 w-24 h-24 rounded-lg overflow-hidden border-2 transition-all hover:scale-110 ${
                                    isViewingVideo
                                      ? 'border-blue-500 scale-105 ring-2 ring-blue-400'
                                      : 'border-gray-600 hover:border-blue-400'
                                  }`}
                                >
                                  <video
                                    src={selectedBakuganForViewer.videoUrl}
                                    className="w-full h-full object-cover"
                                    muted
                                  />
                                  <div className="absolute inset-0 bg-black/40 flex items-center justify-center">
                                    <div className="text-white text-2xl">▶️</div>
                                  </div>
                                </button>
                              )}

                              {/* Image Thumbnails */}
                              {additionalImages.map((img: string, idx: number) => (
                                <button
                                  key={idx}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setIsViewingVideo(false);
                                    setCurrentPreviewIndex(idx);
                                  }}
                                  className={`relative flex-shrink-0 w-24 h-24 rounded-lg overflow-hidden border-2 transition-all hover:scale-110 ${
                                    !isViewingVideo && idx === currentPreviewIndex
                                      ? 'border-blue-500 scale-105 ring-2 ring-blue-400'
                                      : 'border-gray-600 hover:border-blue-400'
                                  }`}
                                >
                                  <Image
                                    src={img}
                                    alt={`${selectedBakuganForViewer.name} ${idx + 1}`}
                                    fill
                                    sizes="96px"
                                    className="object-cover"
                                  />
                                </button>
                              ))}
                            </div>
                          </div>
                        </div>
                      )}
                    </>
                  );
                })()}

                {/* Info Panel */}
                <div className="p-6 bg-gray-800">
                  <h2 className="text-2xl font-bold text-white mb-3">{selectedBakuganForViewer.name}</h2>
                  
                  {selectedBakuganForViewer.description && (
                    <p className="text-gray-300 mb-4 leading-relaxed">{selectedBakuganForViewer.description}</p>
                  )}

                  <div className="flex items-center gap-4 flex-wrap">
                    {(() => {
                      const rarityInfo = getPriceRarityInfo(selectedBakuganForViewer.price);
                      return (
                        <div className={`inline-flex items-center gap-2 px-4 py-2 ${rarityInfo.bgColor} ${rarityInfo.borderColor} border rounded-lg`}>
                          <span className={`text-xl font-bold ${rarityInfo.color}`}>
                            {rarityInfo.tier}
                          </span>
                          <span className="text-sm text-gray-300">{rarityInfo.label}</span>
                        </div>
                      );
                    })()}

                    <div className="px-4 py-2 bg-green-900/30 border border-green-700 rounded-lg">
                      <span className="text-sm text-gray-400">Price: </span>
                      <span className="text-xl font-bold text-green-400">
                        ฿{selectedBakuganForViewer.price.toLocaleString()}
                      </span>
                    </div>

                    {selectedBakuganForViewer.isRare && (
                      <div className="px-4 py-2 bg-gradient-to-r from-yellow-500 to-orange-500 text-white font-bold rounded-lg animate-pulse">
                        ⭐ RARE
                      </div>
                    )}

                    {top3AboveAverageIds.has(selectedBakuganForViewer.bakuganId) && (
                      <div className="px-4 py-2 bg-yellow-600 text-white font-bold rounded-lg">
                        ★ Top 3 Prize
                      </div>
                    )}
                  </div>

                  {/* Media Count Info */}
                  {(() => {
                    const additionalImages = selectedBakuganForViewer.imageUrls || [];
                    const hasVideo = !!selectedBakuganForViewer.videoUrl;
                    const imageCount = additionalImages.length;
                    
                    if (hasVideo || imageCount > 0) {
                      return (
                        <div className="mt-4 p-3 bg-blue-900/20 border border-blue-700/50 rounded-lg">
                          <p className="text-sm text-blue-300 flex items-center gap-2">
                            {hasVideo && <span>🎥 Video</span>}
                            {hasVideo && imageCount > 0 && <span>•</span>}
                            {imageCount > 0 && <span>🖼️ {imageCount} Additional Image{imageCount > 1 ? 's' : ''}</span>}
                          </p>
                        </div>
                      );
                    }
                    return null;
                  })()}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Reserve Modal */}
        {selectedSlot && (
          <div className="fixed inset-0 bg-black/75 flex items-center justify-center z-50 p-4 animate-fade-in">
            <div className="bg-gray-800 border border-gray-700 rounded-xl p-6 max-w-md w-full animate-scale-in">
              <div className="text-center mb-4">
                <div className="mb-3 animate-bounce flex justify-center">
                  <Image src="/dragon.png" alt="Dragon" width={64} height={64} style={{ width: 'auto', height: 'auto' }} />
                </div>
                <h3 className="text-2xl font-bold text-white mb-1">
                  Reserve Box #{selectedSlot}
                </h3>
                <p className="text-gray-400">
                  Confirm your spot to open this Mystery Box.
                </p>
              </div>
              
              <div className="bg-gray-700/50 rounded-lg p-4 mb-4">
                <div className="text-center">
                  <div className="text-xs text-gray-400 mb-1">Box Price</div>
                  <div className="text-3xl font-bold text-green-400">
                    ฿{blindBox.pricePerSlot.toLocaleString()}
                  </div>
                </div>
              </div>

              {error && (
                <div className="mb-4 bg-red-900/30 border border-red-600 text-red-400 px-3 py-2 rounded-lg text-center text-sm animate-shake">
                  ⚠️ {error}
                </div>
              )}

              <div className="flex gap-3">
                <button
                  onClick={() => setSelectedSlot(null)}
                  className="flex-1 px-4 py-3 bg-gray-700 text-white rounded-lg hover:bg-gray-600 transition-colors font-semibold"
                  disabled={reserving}
                >
                  Cancel
                </button>
                <button
                  onClick={() => handleReserveSlot(selectedSlot)}
                  disabled={reserving}
                  className="flex-1 px-4 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-500 disabled:opacity-50 transition-all font-semibold hover:scale-105"
                >
                  {reserving ? (
                    <span className="flex items-center justify-center gap-2">
                      <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></span>
                      Reserving...
                    </span>
                  ) : (
                    '✓ Confirm & Reserve'
                  )}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
