import React from 'react';
import LightbulbIcon from './icons/LightbulbIcon';

const FloatingInfoButton = ({ onClick }) => (
  <button 
  className="fixed top-4 right-4 z-40 p-0 bg-transparent hover:opacity-80 transition-opacity duration-200  floating-info-button"
  onClick={onClick}
  aria-label="Show Information"
  style={{
    border: 'none',
    outline: 'none',
    boxShadow: 'none',
    WebkitAppearance: 'none',
    MozAppearance: 'none',
    appearance: 'none'
  }}
>
  <LightbulbIcon />
</button>
);

export default FloatingInfoButton;