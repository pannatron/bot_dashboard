import Image from 'next/image';
import { IBakugan } from '@/app/lib/models/Bakugan';
import { BakuganExtras } from './types';

interface BakuganMediaEditorProps {
  selectedBakugans: IBakugan[];
  bakuganExtras: BakuganExtras;
  uploadingVideo: string | null;
  uploadingImages: Set<string>;
  expandedCards: Set<string>;
  onVideoUpload: (bakuganId: string, file: File) => void;
  onImageUpload: (bakuganId: string, files: FileList) => void;
  onVideoRemove: (bakuganId: string) => void;
  onImageRemove: (bakuganId: string, index: number) => void;
  onToggleDescription: (bakuganId: string, item: string) => void;
  onAddCustomDescription: (bakuganId: string, text: string) => void;
  onRemoveCustomDescription: (bakuganId: string, index: number) => void;
  onToggleExpand: (bakuganId: string) => void;
  onImagePreview: (images: string[], startIndex: number) => void;
}

const DESCRIPTION_OPTIONS = [
  'มีส่วนหลวมเช่น แขนขา เขา ให้ดูวิดีโออย่างละเอียด',
  'มีสีถลอก หรือ MG จาง ให้ดูวิดีโออย่างละเอียด',
  'มีจุดหักหรือซ่อมใหญ่',
];

export default function BakuganMediaEditor({
  selectedBakugans,
  bakuganExtras,
  uploadingVideo,
  uploadingImages,
  expandedCards,
  onVideoUpload,
  onImageUpload,
  onVideoRemove,
  onImageRemove,
  onToggleDescription,
  onAddCustomDescription,
  onRemoveCustomDescription,
  onToggleExpand,
  onImagePreview,
}: BakuganMediaEditorProps) {
  return (
    <div className="mt-6">
      <h3 className="text-lg font-semibold text-white mb-3">
        Add Video & Description (Optional)
      </h3>
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-2">
        {selectedBakugans.map((bakugan) => {
          const bakuganId = bakugan._id?.toString() || '';
          const extras = bakuganExtras[bakuganId] || {};
          const isUploadingVideo = uploadingVideo === bakuganId;
          const isUploadingImages = uploadingImages.has(bakuganId);
          const isExpanded = expandedCards.has(bakuganId);
          const hasContent = extras.videoUrl || (extras.imageUrls && extras.imageUrls.length > 0) || 
                            (extras.descriptionItems && extras.descriptionItems.length > 0) ||
                            (extras.customDescriptions && extras.customDescriptions.length > 0);

          return (
            <div
              key={bakuganId}
              className={`bg-gray-700 rounded-lg transition-all duration-700 ease-[cubic-bezier(0.4,0,0.2,1)] ${
                isExpanded ? 'col-span-2 md:col-span-3 lg:col-span-5 ring-2 ring-blue-500/50 shadow-lg shadow-blue-500/20' : 'overflow-hidden'
              }`}
            >
              {/* Compact Header - Always Visible */}
              <button
                onClick={() => onToggleExpand(bakuganId)}
                className="w-full flex items-center gap-2 p-2 hover:bg-gradient-to-r hover:from-blue-900/50 hover:to-cyan-900/50 transition-all duration-300 ease-in-out hover:shadow-lg hover:shadow-blue-500/20 border-b border-transparent hover:border-blue-500/30 relative group"
              >
                {/* Animated underline effect */}
                <div className="absolute bottom-0 left-0 w-0 h-0.5 bg-gradient-to-r from-blue-400 to-cyan-400 group-hover:w-full transition-all duration-500 ease-out"></div>
                {bakugan.imageUrl && (
                  <Image
                    src={bakugan.imageUrl}
                    alt={bakugan.names[0]}
                    width={32}
                    height={32}
                    className="rounded object-cover flex-shrink-0"
                  />
                )}
                <div className="flex-1 min-w-0 text-left">
                  <h4 className="text-cyan-400 font-semibold text-xs truncate">
                    {bakugan.names[0]}
                  </h4>
                  <p className="text-[10px] text-gray-400">
                    ฿{bakugan.currentPrice.toLocaleString()}
                  </p>
                </div>
                <div className="flex items-center gap-1 flex-shrink-0">
                  {!isExpanded && (
                    <div className="flex gap-0.5">
                      {(extras.videoUrl || (extras.imageUrls && extras.imageUrls.length > 0)) ? (
                        <span className="text-[10px] text-green-400 bg-green-900/30 px-1 py-0.5 rounded">
                          ✓ Media
                        </span>
                      ) : (
                        <span className="text-[10px] text-orange-400 bg-orange-900/30 px-1 py-0.5 rounded">
                          ! No Media
                        </span>
                      )}
                      {((extras.descriptionItems && extras.descriptionItems.length > 0) || 
                        (extras.customDescriptions && extras.customDescriptions.length > 0)) ? (
                        <span className="text-[10px] text-blue-400 bg-blue-900/30 px-1 py-0.5 rounded">
                          ✓ Description
                        </span>
                      ) : (
                        <span className="text-[10px] text-orange-400 bg-orange-900/30 px-1 py-0.5 rounded">
                          ! No Desc
                        </span>
                      )}
                    </div>
                  )}
                  <span className="text-white text-xs">
                    {isExpanded ? '▲' : '▼'}
                  </span>
                </div>
              </button>

              {/* Expandable Content - Full Width Layout */}
              <div className={`transition-all duration-700 ease-[cubic-bezier(0.4,0,0.2,1)] overflow-hidden ${
                isExpanded ? 'max-h-[2000px] opacity-100' : 'max-h-0 opacity-0'
              }`}>
                <div className="p-4 border-t border-blue-500/30">
                  <div className="grid md:grid-cols-2 gap-4">
                    {/* Video & Images Section */}
                    <div className={`transition-all duration-500 ${isExpanded ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-2'}`} style={{ transitionDelay: '0.1s' }}>
                      <label className="block text-sm font-medium text-transparent bg-clip-text bg-gradient-to-r from-blue-400 to-cyan-400 mb-2">
                        Video & Images (Optional)
                      </label>
                      
                      {/* Video */}
                      {extras.videoUrl ? (
                        <div className="space-y-2 mb-3">
                          <video
                            src={extras.videoUrl}
                            controls
                            className="w-full rounded bg-black"
                            style={{ maxHeight: '200px' }}
                          />
                          <button
                            onClick={() => onVideoRemove(bakuganId)}
                            className="w-full px-3 py-1.5 bg-red-600 hover:bg-red-500 text-white text-xs rounded transition-all duration-200 hover:shadow-lg hover:scale-105"
                          >
                            Remove Video
                          </button>
                        </div>
                      ) : (
                        <div className="relative mb-3">
                          <input
                            type="file"
                            accept="video/*"
                            onChange={(e) => {
                              const file = e.target.files?.[0];
                              if (file) {
                                onVideoUpload(bakuganId, file);
                              }
                            }}
                            disabled={isUploadingVideo}
                            className="w-full px-3 py-2 bg-gray-600 border border-gray-500 rounded text-white text-sm file:mr-2 file:py-1 file:px-3 file:rounded file:border-0 file:text-sm file:bg-blue-600 file:text-white hover:file:bg-blue-700 file:transition-all file:duration-200 disabled:opacity-50 transition-all duration-200 hover:border-blue-500"
                          />
                          {isUploadingVideo && (
                            <div className="absolute inset-0 flex items-center justify-center bg-gray-600/80 rounded">
                              <div className="flex items-center gap-2 text-white text-sm">
                                <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white"></div>
                                <span>Uploading video...</span>
                              </div>
                            </div>
                          )}
                        </div>
                      )}

                      {/* Images */}
                      <div className="relative mb-2">
                        <input
                          type="file"
                          accept="image/*"
                          multiple
                          onChange={(e) => {
                            const files = e.target.files;
                            if (files && files.length > 0) {
                              onImageUpload(bakuganId, files);
                            }
                          }}
                          disabled={isUploadingImages}
                          className="w-full px-3 py-2 bg-gray-600 border border-gray-500 rounded text-white text-sm file:mr-2 file:py-1 file:px-3 file:rounded file:border-0 file:text-sm file:bg-blue-600 file:text-white hover:file:bg-blue-700 file:transition-all file:duration-200 disabled:opacity-50 transition-all duration-200 hover:border-blue-500"
                        />
                        {isUploadingImages && (
                          <div className="absolute inset-0 flex items-center justify-center bg-gray-600/80 rounded">
                            <div className="flex items-center gap-2 text-white text-sm">
                              <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white"></div>
                              <span>Uploading images...</span>
                            </div>
                          </div>
                        )}
                      </div>

                      {/* Display uploaded images */}
                      {extras.imageUrls && extras.imageUrls.length > 0 && (
                        <div className="grid grid-cols-2 gap-2">
                          {extras.imageUrls.slice(0, 2).map((url, index) => {
                            const remainingCount = extras.imageUrls!.length - 2;
                            const isSecondImage = index === 1;
                            const hasMoreImages = extras.imageUrls!.length > 2;
                            
                            return (
                              <div key={index} className="relative group">
                                <div className="relative w-full h-24 bg-gray-800 rounded overflow-hidden flex items-center justify-center">
                                  {url ? (
                                    <img
                                      src={url}
                                      alt={`รูปที่ ${index + 1}`}
                                      className="w-full h-full object-cover"
                                      onError={(e) => {
                                        const target = e.target as HTMLImageElement;
                                        target.style.display = 'none';
                                        console.error('Image load error:', url);
                                      }}
                                      onLoad={(e) => {
                                        const target = e.target as HTMLImageElement;
                                        target.style.display = 'block';
                                      }}
                                    />
                                  ) : (
                                    <div className="text-gray-500 text-xs">Loading...</div>
                                  )}
                                  
                                  {/* +X indicator on second image if there are more than 2 images */}
                                  {isSecondImage && hasMoreImages && (
                                    <div className="absolute inset-0 bg-black/60 flex items-center justify-center">
                                      <span className="text-white text-2xl font-bold">
                                        +{remainingCount}
                                      </span>
                                    </div>
                                  )}
                                  
                                  {/* Preview button */}
                                  <button
                                    type="button"
                                    onClick={() => onImagePreview(extras.imageUrls || [], index)}
                                    className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-all duration-300 flex items-center justify-center z-10"
                                  >
                                    <span className="text-white text-2xl">🔍</span>
                                  </button>
                                </div>
                                {/* Delete button */}
                                <button
                                  type="button"
                                  onClick={() => onImageRemove(bakuganId, index)}
                                  className="absolute top-1 right-1 bg-red-600 hover:bg-red-500 text-white rounded-full w-6 h-6 flex items-center justify-center text-xs z-20 transition-all duration-200 hover:scale-110 hover:shadow-lg"
                                >
                                  ✕
                                </button>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    {/* Description Section - Checkbox List */}
                    <div className={`transition-all duration-500 ${isExpanded ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-2'}`} style={{ transitionDelay: '0.2s' }}>
                      <label className="block text-sm font-medium text-transparent bg-clip-text bg-gradient-to-r from-blue-400 to-cyan-400 mb-2">
                        Description (Optional)
                      </label>
                      
                      {/* Predefined options */}
                      <div className="space-y-2 mb-3">
                        {DESCRIPTION_OPTIONS.map((option, index) => (
                          <label
                            key={index}
                            className="flex items-start gap-2 p-2 bg-gray-600 rounded hover:bg-gray-550 cursor-pointer transition-all duration-200 hover:shadow-md hover:scale-[1.02]"
                          >
                            <input
                              type="checkbox"
                              checked={(extras.descriptionItems || []).includes(option)}
                              onChange={() => onToggleDescription(bakuganId, option)}
                              className="mt-1 flex-shrink-0"
                            />
                            <span className="text-sm text-white">{option}</span>
                          </label>
                        ))}
                      </div>

                      {/* Custom descriptions */}
                      <div className="space-y-2">
                        <p className="text-xs text-gray-400 font-medium">Other:</p>
                        {(extras.customDescriptions || []).map((desc, index) => (
                          <div key={index} className="flex items-start gap-2 p-2 bg-gray-600 rounded transition-all duration-200 hover:bg-gray-550 hover:shadow-md">
                            <span className="text-sm text-white flex-1">• {desc}</span>
                            <button
                              onClick={() => onRemoveCustomDescription(bakuganId, index)}
                              className="text-red-400 hover:text-red-300 text-xs flex-shrink-0 transition-all duration-200 hover:scale-110"
                            >
                              Remove
                            </button>
                          </div>
                        ))}
                        
                        {/* Add new custom description */}
                        <div className="flex gap-2">
                          <input
                            type="text"
                            placeholder="Add other descriptions..."
                            onKeyPress={(e) => {
                              if (e.key === 'Enter') {
                                const target = e.target as HTMLInputElement;
                                onAddCustomDescription(bakuganId, target.value);
                                target.value = '';
                              }
                            }}
                            className="flex-1 px-3 py-2 bg-gray-600 border border-gray-500 rounded text-white text-sm placeholder-gray-400 focus:outline-none focus:border-blue-500 transition-all duration-200 focus:shadow-lg focus:shadow-blue-500/20"
                          />
                          <button
                            onClick={(e) => {
                              const input = e.currentTarget.previousElementSibling as HTMLInputElement;
                              onAddCustomDescription(bakuganId, input.value);
                              input.value = '';
                            }}
                            className="px-3 py-2 bg-blue-600 hover:bg-blue-500 text-white text-sm rounded transition-all duration-200 hover:shadow-lg hover:scale-105"
                          >
                            Add
                          </button>
                        </div>
                        <p className="text-xs text-gray-500">Press Enter or 'Add' button to add text</p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
