import { useState, useCallback } from 'react';
import { IBakugan } from '@/app/lib/models/Bakugan';
import { BakuganExtras, BlindBoxStats } from '@/app/components/BlindBox/types';

export function useBlindBoxCreation() {
  const [selectedBakugans, setSelectedBakugans] = useState<IBakugan[]>([]);
  const [bakuganExtras, setBakuganExtras] = useState<BakuganExtras>({});
  const [expandedCards, setExpandedCards] = useState<Set<string>>(new Set());
  const [uploadingVideo, setUploadingVideo] = useState<string | null>(null);
  const [uploadingImages, setUploadingImages] = useState<Set<string>>(new Set());

  const handleBakuganSelect = useCallback((bakugan: IBakugan, onError: (msg: string) => void) => {
    const isSelected = selectedBakugans.some(b => b._id?.toString() === bakugan._id?.toString());
    
    if (isSelected) {
      setSelectedBakugans(selectedBakugans.filter(b => b._id?.toString() !== bakugan._id?.toString()));
      const bakuganId = bakugan._id?.toString();
      if (bakuganId) {
        const newExtras = { ...bakuganExtras };
        delete newExtras[bakuganId];
        setBakuganExtras(newExtras);
      }
    } else {
      if (selectedBakugans.length >= 10) {
        onError('You can select a maximum of 10 Bakugan only');
        return;
      }
      setSelectedBakugans([...selectedBakugans, bakugan]);
    }
  }, [selectedBakugans, bakuganExtras]);

  const handleVideoUpload = useCallback(async (bakuganId: string, file: File, onError: (msg: string) => void) => {
    if (!file.type.startsWith('video/')) {
      onError('Please select a valid video file');
      return;
    }

    if (file.size > 100 * 1024 * 1024) {
      onError('Video file size must be less than 100MB');
      return;
    }

    try {
      setUploadingVideo(bakuganId);

      const formData = new FormData();
      formData.append('file', file);
      formData.append('upload_preset', 'bakugan_videos');
      formData.append('resource_type', 'video');

      const response = await fetch(
        `https://api.cloudinary.com/v1_1/${process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME}/video/upload`,
        {
          method: 'POST',
          body: formData,
        }
      );

      const data = await response.json();

      if (data.secure_url) {
        setBakuganExtras((prev) => ({
          ...prev,
          [bakuganId]: {
            ...prev[bakuganId],
            videoUrl: data.secure_url,
          },
        }));
      } else {
        onError('Failed to upload video');
      }
    } catch (error) {
      console.error('Error uploading video:', error);
      onError('Error uploading video');
    } finally {
      setUploadingVideo(null);
    }
  }, []);

  const handleImageUpload = useCallback(async (bakuganId: string, files: FileList, onError: (msg: string) => void) => {
    const uploadPromises = Array.from(files).map(async (file) => {
      if (!file.type.startsWith('image/')) {
        return null;
      }

      if (file.size > 10 * 1024 * 1024) {
        onError('Image file size must be less than 10MB');
        return null;
      }

      const formData = new FormData();
      formData.append('file', file);

      const response = await fetch('/api/upload/image', {
        method: 'POST',
        body: formData,
      });

      if (!response.ok) {
        console.error('Upload failed:', response.status, response.statusText);
        return null;
      }

      const data = await response.json();
      return data.url;
    });

    try {
      setUploadingImages((prev) => new Set(prev).add(bakuganId));

      const urls = await Promise.all(uploadPromises);
      const validUrls = urls.filter((url): url is string => url !== null);

      if (validUrls.length > 0) {
        setBakuganExtras((prev) => ({
          ...prev,
          [bakuganId]: {
            ...prev[bakuganId],
            imageUrls: [...(prev[bakuganId]?.imageUrls || []), ...validUrls],
          },
        }));
      }
    } catch (error) {
      console.error('Error uploading images:', error);
      onError('Error uploading images');
    } finally {
      setUploadingImages((prev) => {
        const newSet = new Set(prev);
        newSet.delete(bakuganId);
        return newSet;
      });
    }
  }, []);

  const toggleDescriptionItem = useCallback((bakuganId: string, item: string) => {
    setBakuganExtras((prev) => {
      const current = prev[bakuganId]?.descriptionItems || [];
      const newItems = current.includes(item)
        ? current.filter((i) => i !== item)
        : [...current, item];
      
      return {
        ...prev,
        [bakuganId]: {
          ...prev[bakuganId],
          descriptionItems: newItems,
        },
      };
    });
  }, []);

  const addCustomDescription = useCallback((bakuganId: string, text: string) => {
    if (!text.trim()) return;
    
    setBakuganExtras((prev) => ({
      ...prev,
      [bakuganId]: {
        ...prev[bakuganId],
        customDescriptions: [...(prev[bakuganId]?.customDescriptions || []), text.trim()],
      },
    }));
  }, []);

  const removeCustomDescription = useCallback((bakuganId: string, index: number) => {
    setBakuganExtras((prev) => ({
      ...prev,
      [bakuganId]: {
        ...prev[bakuganId],
        customDescriptions: (prev[bakuganId]?.customDescriptions || []).filter((_, i) => i !== index),
      },
    }));
  }, []);

  const toggleCardExpanded = useCallback((bakuganId: string) => {
    setExpandedCards((prev) => {
      const newSet = new Set(prev);
      if (newSet.has(bakuganId)) {
        newSet.delete(bakuganId);
      } else {
        newSet.add(bakuganId);
      }
      return newSet;
    });
  }, []);

  const calculateStats = useCallback((): BlindBoxStats | null => {
    if (selectedBakugans.length === 0) return null;

    const totalValue = selectedBakugans.reduce((sum, b) => sum + b.currentPrice, 0);
    const averageValue = totalValue / 10;
    const profitMargin = totalValue * 0.2;
    const recommendedPricePerSlot = Math.ceil((totalValue + profitMargin) / 10);
    const rareThreshold = averageValue * 1.5;
    const rareItems = selectedBakugans.filter(b => b.currentPrice >= rareThreshold);

    const aboveAverage = selectedBakugans
      .filter(b => b.currentPrice > averageValue)
      .sort((a, b) => b.currentPrice - a.currentPrice)
      .slice(0, 3);
    
    const top3AboveAverageIds = new Set(
      aboveAverage
        .map(b => b._id?.toString())
        .filter((id): id is string => id !== undefined)
    );

    return {
      totalValue,
      averageValue,
      recommendedPricePerSlot,
      profitMargin,
      rareThreshold,
      rareItems,
      hasRareItem: rareItems.length > 0,
      top3AboveAverageIds
    };
  }, [selectedBakugans]);

  return {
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
  };
}
