import React from 'react';

const LoadingState: React.FC = () => {
  return (
    <div className="max-w-5xl mx-auto">
      <div className="bg-gradient-to-b from-gray-900/70 to-gray-800/50 backdrop-blur-xl rounded-2xl p-8 border border-gray-700/50 shadow-[0_0_30px_rgba(59,130,246,0.2)]">
        <div className="animate-pulse">
          <div className="flex justify-between items-center mb-8">
            <div className="h-10 bg-gray-700/50 rounded-lg w-1/3"></div>
            <div className="h-10 bg-gray-700/50 rounded-lg w-1/6"></div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            <div className="md:col-span-2">
              <div className="h-72 bg-gray-700/50 rounded-xl mb-6"></div>
              <div className="h-8 bg-gray-700/50 rounded-lg w-1/3 mb-4"></div>
              <div className="grid grid-cols-2 gap-4 mb-6">
                <div className="h-16 bg-gray-700/50 rounded-lg"></div>
                <div className="h-16 bg-gray-700/50 rounded-lg"></div>
                <div className="h-16 bg-gray-700/50 rounded-lg"></div>
                <div className="h-16 bg-gray-700/50 rounded-lg"></div>
                <div className="h-16 bg-gray-700/50 rounded-lg col-span-2"></div>
              </div>
              <div className="h-8 bg-gray-700/50 rounded-lg w-1/3 mb-4"></div>
              <div className="grid grid-cols-2 gap-4">
                <div className="h-16 bg-gray-700/50 rounded-lg"></div>
                <div className="h-16 bg-gray-700/50 rounded-lg"></div>
                <div className="h-16 bg-gray-700/50 rounded-lg"></div>
                <div className="h-16 bg-gray-700/50 rounded-lg"></div>
              </div>
            </div>
            <div className="md:col-span-1">
              <div className="h-64 bg-gray-700/50 rounded-xl mb-6"></div>
              <div className="h-64 bg-gray-700/50 rounded-xl"></div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default LoadingState;
