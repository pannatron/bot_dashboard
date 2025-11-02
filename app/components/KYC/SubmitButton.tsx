interface SubmitButtonProps {
  canSubmit: boolean;
  uploading: boolean;
  onSubmit: () => void;
  buttonText?: string;
  loadingText?: string;
  helpText?: string;
}

const SubmitButton = ({ 
  canSubmit, 
  uploading, 
  onSubmit, 
  buttonText = "Submit All Documents for Review",
  loadingText = "Submitting Documents...",
  helpText = "Please select all required documents before submitting"
}: SubmitButtonProps) => {
  return (
    <div className="border-t border-gray-700 pt-6">
      <button
        onClick={onSubmit}
        disabled={!canSubmit || uploading}
        className="w-full bg-purple-600 text-white py-3 px-4 rounded-lg hover:bg-purple-500 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center space-x-2 font-medium"
      >
        {uploading ? (
          <>
            <svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
            </svg>
            <span>{loadingText}</span>
          </>
        ) : (
          <>
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <span>{buttonText}</span>
          </>
        )}
      </button>
      
      {!canSubmit && (
        <p className="text-xs text-gray-400 mt-2 text-center">
          {helpText}
        </p>
      )}
    </div>
  );
};

export default SubmitButton;
