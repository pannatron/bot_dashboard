import { formatFileSize } from './utils';

interface DocumentUploadProps {
  title: string;
  description: string;
  documentType: 'identity' | 'bank';
  selectedFile: File | null;
  currentDocumentUrl?: string;
  uploading: boolean;
  onFileSelect: (file: File, documentType: 'identity' | 'bank') => void;
  onFileRemove: () => void;
  buttonColor: string;
  iconColor: string;
}

const DocumentUpload = ({
  title,
  description,
  documentType,
  selectedFile,
  currentDocumentUrl,
  uploading,
  onFileSelect,
  onFileRemove,
  buttonColor,
  iconColor,
}: DocumentUploadProps) => {
  return (
    <div className="border-t border-gray-700 pt-6">
      <div className="flex items-center justify-between mb-3">
        <h4 className="text-md font-medium text-gray-200">
          {title}
          <span className="text-red-400 ml-1">*</span>
        </h4>
        {currentDocumentUrl && (
          <a
            href={currentDocumentUrl}
            target="_blank"
            rel="noopener noreferrer"
            className={`inline-flex items-center px-2 py-1 rounded text-xs ${buttonColor} text-white hover:opacity-80 transition-colors`}
          >
            <svg className="w-3 h-3 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 616 0z" />
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
            </svg>
            View Current
          </a>
        )}
      </div>
      <p className="text-xs text-gray-400 mb-3">
        {description}
      </p>
      
      <div className="space-y-3">
        <div className="relative">
          <input
            type="file"
            accept="image/jpeg,image/jpg,image/png,application/pdf"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) {
                onFileSelect(file, documentType);
              }
            }}
            disabled={uploading}
            className="absolute inset-0 w-full h-full opacity-0 cursor-pointer disabled:cursor-not-allowed"
            id={`file-upload-${documentType}`}
          />
          <label
            htmlFor={`file-upload-${documentType}`}
            className={`
              flex items-center justify-center w-full h-12 px-4 border-2 border-dashed border-gray-600 rounded-lg cursor-pointer transition-all duration-200
              ${uploading ? 'opacity-50 cursor-not-allowed' : 'hover:border-gray-500 hover:bg-gray-800/50'}
              bg-gray-800/30
            `}
          >
            <div className="flex items-center space-x-2">
              <svg className="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
              </svg>
              <span className="text-sm text-gray-300 font-medium">
                {uploading ? 'Uploading...' : 'Choose File'}
              </span>
            </div>
          </label>
        </div>
        
        {selectedFile && (
          <div className="flex items-center justify-between p-3 bg-gray-700/30 rounded-lg border border-gray-600">
            <div className="flex items-center space-x-2">
              <svg className={`w-4 h-4 ${iconColor}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
              <span className="text-sm text-gray-300">{selectedFile.name}</span>
              <span className="text-xs text-gray-400">({formatFileSize(selectedFile.size)} MB)</span>
            </div>
            <button
              onClick={onFileRemove}
              className="text-red-400 hover:text-red-300 transition-colors"
              disabled={uploading}
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

export default DocumentUpload;
