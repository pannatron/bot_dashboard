interface ImagePreviewModalProps {
  images: string[];
  currentIndex: number;
  onClose: () => void;
  onPrevious: () => void;
  onNext: () => void;
  onSelectIndex: (index: number) => void;
}

export default function ImagePreviewModal({
  images,
  currentIndex,
  onClose,
  onPrevious,
  onNext,
  onSelectIndex,
}: ImagePreviewModalProps) {
  if (images.length === 0) return null;

  return (
    <div 
      className="fixed inset-0 bg-black/95 z-50 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div className="relative max-w-5xl max-h-[90vh] w-full h-full flex items-center justify-center">
        {/* Close button */}
        <button
          type="button"
          onClick={onClose}
          className="absolute top-4 right-4 bg-red-600 hover:bg-red-500 text-white rounded-full w-10 h-10 flex items-center justify-center text-xl z-20"
        >
          ✕
        </button>
        
        {/* Image counter */}
        <div className="absolute top-4 left-4 bg-black/70 text-white px-4 py-2 rounded-lg z-20">
          {currentIndex + 1} / {images.length}
        </div>
        
        {/* Main image */}
        <img
          src={images[currentIndex]}
          alt={`Preview ${currentIndex + 1}`}
          className="max-w-full max-h-full object-contain rounded relative z-10"
          onClick={(e) => e.stopPropagation()}
        />
        
        {/* Previous button */}
        {images.length > 1 && currentIndex > 0 && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onPrevious();
            }}
            className="absolute left-4 top-1/2 -translate-y-1/2 bg-black/60 hover:bg-black/80 text-white rounded-full w-12 h-12 flex items-center justify-center text-2xl z-30 backdrop-blur-sm border-2 border-white/30 shadow-lg"
          >
            ‹
          </button>
        )}
        
        {/* Next button */}
        {images.length > 1 && currentIndex < images.length - 1 && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onNext();
            }}
            className="absolute right-4 top-1/2 -translate-y-1/2 bg-black/60 hover:bg-black/80 text-white rounded-full w-12 h-12 flex items-center justify-center text-2xl z-30 backdrop-blur-sm border-2 border-white/30 shadow-lg"
          >
            ›
          </button>
        )}
        
        {/* Thumbnail navigation */}
        {images.length > 1 && (
          <div className="absolute bottom-4 left-1/2 transform -translate-x-1/2 flex gap-2 bg-black/70 p-2 rounded-lg z-20 max-w-full overflow-x-auto">
            {images.map((img, idx) => (
              <button
                key={idx}
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectIndex(idx);
                }}
                className={`flex-shrink-0 w-16 h-16 rounded overflow-hidden border-2 transition-all ${
                  idx === currentIndex 
                    ? 'border-blue-500 scale-110' 
                    : 'border-white/30 hover:border-white/60'
                }`}
              >
                <img
                  src={img}
                  alt={`Thumbnail ${idx + 1}`}
                  className="w-full h-full object-cover"
                />
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
