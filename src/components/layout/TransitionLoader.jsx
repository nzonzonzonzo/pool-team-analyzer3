import React from 'react';

const TransitionLoader = () => {
  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex justify-center items-center z-50">
      <div className="bg-neutral-800 p-6 rounded-lg text-center border border-neutral-600">
        <div className="animate-spin w-8 h-8 border-2 border-primary border-t-transparent rounded-full mx-auto mb-4"></div>
        <p className="text-neutral-200 text-sm">Calculating optimal matchup...</p>
      </div>
    </div>
  );
};

export default TransitionLoader;