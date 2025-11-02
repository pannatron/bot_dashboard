'use client';

import { useState, useEffect } from 'react';
import { useSession } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import AuctionBakuganSelector from '@/app/components/AuctionBakuganSelector';
import { IBakugan } from '@/app/lib/models/Bakugan';
import { useBlindBoxCreation } from '@/app/hooks/useBlindBoxCreation';
import {
  BlindBoxFormSection,
  SelectedBakuganGrid,
  BakuganMediaEditor,
  BlindBoxStatsDisplay,
  ImagePreviewModal,
} from '@/app/components/BlindBox';

export default function CreateBlindBoxPage() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [customPricePerSlot, setCustomPricePerSlot] = useState<string>('');
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState('');
  const [previewImages, setPreviewImages] = useState<string[]>([]);
  const [currentPreviewIndex, setCurrentPreviewIndex] = useState(0);

  const {
    selectedBakugans,
    setSelectedBakugans,
    bakuganExtras,
    setBakuganExtras,
    expandedCards,
    uploadingVideo,
    uploadingImages,
    handleBakuganSelect,
    handleVideoUpload,
    handleImageUpload,
    toggleDescriptionItem,
    addCustomDescription,
    removeCustomDescription,
    toggleCardExpanded,
    calculateStats,
  } = useBlindBoxCreation();

  const stats = calculateStats();

  useEffect(() => {
    if (status === 'unauthenticated') {
      router.push('/auth/signin');
    }
  }, [status, router]);

  const handleBakuganSelectWrapper = (bakugan: IBakugan) => {
    setError('');
    handleBakuganSelect(bakugan, setError);
  };

  const handleVideoUploadWrapper = (bakuganId: string, file: File) => {
    setError('');
    handleVideoUpload(bakuganId, file, setError);
  };

  const handleImageUploadWrapper = (bakuganId: string, files: FileList) => {
    setError('');
    handleImageUpload(bakuganId, files, setError);
  };

  const handleVideoRemove = (bakuganId: string) => {
    setBakuganExtras((prev) => ({
      ...prev,
      [bakuganId]: {
        ...prev[bakuganId],
        videoUrl: undefined,
      },
    }));
  };

  const handleImageRemove = (bakuganId: string, index: number) => {
    setBakuganExtras((prev) => ({
      ...prev,
      [bakuganId]: {
        ...prev[bakuganId],
        imageUrls: prev[bakuganId]?.imageUrls?.filter((_, i) => i !== index),
      },
    }));
  };

  const handleImagePreview = (images: string[], startIndex: number) => {
    setPreviewImages(images);
    setCurrentPreviewIndex(startIndex);
  };

  const closePreview = () => {
    setPreviewImages([]);
    setCurrentPreviewIndex(0);
  };

  const handleCreate = async () => {
    if (!title.trim()) {
      setError('Please enter a BlindBox title');
      return;
    }

    if (selectedBakugans.length !== 10) {
      setError('Please select exactly 10 Bakugan');
      return;
    }

    if (stats && !stats.hasRareItem) {
      setError(`Must have at least 1 Bakugan worth more than ฿${Math.round(stats.rareThreshold)} (1.5x average)`);
      return;
    }

    try {
      setCreating(true);
      setError('');

      // Debug: Log bakuganExtras before sending
      console.log('=== CREATE BLIND BOX FRONTEND DEBUG ===');
      console.log('bakuganExtras:', JSON.stringify(bakuganExtras, null, 2));

      const response = await fetch('/api/blindbox', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          title: title.trim(),
          description: description.trim(),
          bakuganIds: selectedBakugans.map(b => b._id),
          bakuganExtras: bakuganExtras,
          customPricePerSlot: customPricePerSlot ? parseInt(customPricePerSlot) : undefined,
        }),
      });

      const data = await response.json();

      if (data.success) {
        router.push(`/blindbox/${data.blindBox._id}`);
      } else {
        setError(data.error || 'Error creating BlindBox');
      }
    } catch (error) {
      console.error('Error creating blindbox:', error);
      setError('Error creating BlindBox');
    } finally {
      setCreating(false);
    }
  };

  if (status === 'loading') {
    return (
      <div className="min-h-screen bg-gray-900 flex items-center justify-center">
        <div className="text-white">Loading...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-900 py-8">
      <div className="container mx-auto px-4 max-w-7xl">
        <h1 className="text-3xl sm:text-4xl lg:text-5xl font-bold mb-6 bg-clip-text text-transparent bg-gradient-to-r from-purple-300 via-purple-500 to-pink-600 animate-gradient-x glow-text-premium relative text-center">
          <span className="absolute inset-0 bg-clip-text text-transparent bg-gradient-to-r from-purple-300 via-purple-500 to-pink-600 animate-gradient-x blur-sm opacity-50"></span>
          <span className="relative">Create New BlindBox</span>
        </h1>

        {/* Form Section */}
        <BlindBoxFormSection
          title={title}
          description={description}
          onTitleChange={setTitle}
          onDescriptionChange={setDescription}
        />

        {/* Selected Bakugans Section */}
        <div className="bg-gray-800 rounded-lg p-6 mb-6">
          <div className="flex justify-between items-center mb-4">
            <h2 className="text-xl font-bold text-white">
              Selected Bakugan ({selectedBakugans.length}/10)
            </h2>
            {selectedBakugans.length > 0 && (
              <button
                onClick={() => setSelectedBakugans([])}
                className="text-sm text-red-400 hover:text-red-300"
              >
                Clear All
              </button>
            )}
          </div>

          <SelectedBakuganGrid
            selectedBakugans={selectedBakugans}
            stats={stats}
            onRemove={handleBakuganSelectWrapper}
            onClearAll={() => setSelectedBakugans([])}
          />

          {selectedBakugans.length > 0 && (
            <>
              {/* Video and Description for each Bakugan */}
              <BakuganMediaEditor
                selectedBakugans={selectedBakugans}
                bakuganExtras={bakuganExtras}
                uploadingVideo={uploadingVideo}
                uploadingImages={uploadingImages}
                expandedCards={expandedCards}
                onVideoUpload={handleVideoUploadWrapper}
                onImageUpload={handleImageUploadWrapper}
                onVideoRemove={handleVideoRemove}
                onImageRemove={handleImageRemove}
                onToggleDescription={toggleDescriptionItem}
                onAddCustomDescription={addCustomDescription}
                onRemoveCustomDescription={removeCustomDescription}
                onToggleExpand={toggleCardExpanded}
                onImagePreview={handleImagePreview}
              />

              {/* Stats */}
              {stats && (
                <BlindBoxStatsDisplay
                  stats={stats}
                  customPricePerSlot={customPricePerSlot}
                  onCustomPriceChange={setCustomPricePerSlot}
                />
              )}
            </>
          )}
        </div>

        {/* Bakugan Selection */}
        <AuctionBakuganSelector onSelect={handleBakuganSelectWrapper} />

        {/* Error Message */}
        {error && (
          <div className="mt-6 bg-red-900/20 border border-red-500 text-red-400 px-4 py-3 rounded-lg">
            {error}
          </div>
        )}

        {/* Image Preview Modal */}
        <ImagePreviewModal
          images={previewImages}
          currentIndex={currentPreviewIndex}
          onClose={closePreview}
          onPrevious={() => setCurrentPreviewIndex(prev => prev - 1)}
          onNext={() => setCurrentPreviewIndex(prev => prev + 1)}
          onSelectIndex={setCurrentPreviewIndex}
        />

        {/* Create Button */}
        <div className="mt-6 flex gap-4">
          <button
            onClick={() => router.back()}
            className="px-6 py-3 bg-gray-700 text-white rounded-lg font-medium hover:bg-gray-600 transition-all"
          >
            Cancel
          </button>
          <button
            onClick={handleCreate}
            disabled={creating || selectedBakugans.length !== 10 || !title.trim() || !stats?.hasRareItem}
            className="flex-1 px-6 py-3 bg-gradient-to-r from-purple-600 to-pink-600 text-white rounded-lg font-medium hover:from-purple-500 hover:to-pink-500 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
            title={
              selectedBakugans.length !== 10
                ? `Select ${10 - selectedBakugans.length} more Bakugan`
                : !stats?.hasRareItem
                ? 'Need at least 1 rare item'
                : ''
            }
          >
            {creating ? 'Creating...' : 'Create BlindBox'}
          </button>
        </div>
      </div>
    </div>
  );
}
