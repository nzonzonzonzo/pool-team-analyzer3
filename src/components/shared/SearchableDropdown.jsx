import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';

function SearchableDropdown({ options, value, onChange, placeholder, minChars = 2 }) {
  const [searchTerm, setSearchTerm] = useState('');
  const [isOpen, setIsOpen] = useState(false);
  const [focusedIndex, setFocusedIndex] = useState(-1);
  const [dropdownPosition, setDropdownPosition] = useState({ top: 0, left: 0, width: 0 });
  const dropdownRef = useRef(null);
  const inputRef = useRef(null);
  const optionsRef = useRef([]);

  // Filter options based on search term - WITH FIXED NULL CHECK
  const filteredOptions = options.filter(option => {
    // Skip null/undefined values
    if (!option) return false;
    
    // Handle the case where searchTerm might be null/undefined
    const search = searchTerm || '';
    
    try {
      // Try the normal string operation with a safety net
      return option.toLowerCase().includes(search.toLowerCase());
    } catch (e) {
      // If any error occurs, convert to string and try again
      try {
        return String(option).toLowerCase().includes(search.toLowerCase());
      } catch (e2) {
        // If all else fails, exclude this item
        console.warn('Could not filter option:', option);
        return false;
      }
    }
  });

  // Prevent viewport scrolling when dropdown opens/closes on mobile
  useEffect(() => {
    if (isOpen && filteredOptions.length > 0) {
      // Store the current scroll position to prevent unwanted jumps
      const currentScrollY = window.scrollY;
      
      // Use requestAnimationFrame to ensure DOM updates are complete
      requestAnimationFrame(() => {
        // Restore scroll position if it changed unexpectedly
        if (Math.abs(window.scrollY - currentScrollY) > 50) {
          window.scrollTo(0, currentScrollY);
        }
      });
    }
  }, [isOpen, filteredOptions.length]);
  
  // Reset focused index when filtered options change
  useEffect(() => {
    setFocusedIndex(-1);
  }, [filteredOptions.length]);
  
  // Calculate dropdown position when opened
  useEffect(() => {
    if (isOpen && inputRef.current) {
      const rect = inputRef.current.getBoundingClientRect();
      
      // Use requestAnimationFrame to ensure smooth positioning
      requestAnimationFrame(() => {
        setDropdownPosition({
          top: rect.bottom + window.scrollY + 2, // Add small gap
          left: rect.left + window.scrollX,
          width: rect.width
        });
      });
    }
  }, [isOpen]);
  
  // Handle outside click to close dropdown
  useEffect(() => {
    function handleClickOutside(event) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsOpen(false);
        // Also blur input to dismiss keyboard on mobile
        const input = dropdownRef.current.querySelector('input');
        if (input && document.activeElement === input) {
          input.blur();
        }
      }
    }
    
    // Only use mousedown for desktop, avoid touchstart which interferes with mobile taps
    document.addEventListener("mousedown", handleClickOutside);
    
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);
  
  // Handle option selection
 const handleSelect = (option) => {
    onChange(option);
    setSearchTerm('');
    setIsOpen(false);
    setFocusedIndex(-1);
    
    // Dismiss keyboard on mobile after selection
    if (dropdownRef.current) {
      const input = dropdownRef.current.querySelector('input');
      if (input) {
        input.blur();
      }
    }
  };

  // Handle keyboard navigation
  const handleKeyDown = (e) => {
    // Prevent default behavior for arrow keys
    if (["ArrowDown", "ArrowUp", "Enter", "Escape"].includes(e.key)) {
      e.preventDefault();
    }

    if (e.key === "ArrowDown") {
      // Only open dropdown if minimum chars are typed or we have a value
      if (!isOpen && (searchTerm.length >= minChars || value)) {
        setIsOpen(true);
      } else if (isOpen) {
        setFocusedIndex(prev => 
          prev < filteredOptions.length - 1 ? prev + 1 : 0
        );
      }
    } else if (e.key === "ArrowUp") {
      setFocusedIndex(prev => 
        prev > 0 ? prev - 1 : filteredOptions.length - 1
      );
    } else if (e.key === "Enter" && focusedIndex >= 0) {
      handleSelect(filteredOptions[focusedIndex]);
    } else if (e.key === "Escape") {
      setIsOpen(false);
    }
  };

  // Scroll into view when using keyboard navigation
  useEffect(() => {
    if (focusedIndex >= 0 && optionsRef.current[focusedIndex]) {
      optionsRef.current[focusedIndex].scrollIntoView({
        behavior: 'smooth',
        block: 'nearest'
      });
    }
  }, [focusedIndex]);

  // Function to check if dropdown should be shown
  const shouldShowDropdown = () => {
    return isOpen && (searchTerm.length >= minChars || value);
  };

  // Create the dropdown content
  const dropdownContent = shouldShowDropdown() ? (
    <div 
      className="fixed bg-neutral-800 border border-neutral-600 rounded-lg shadow-2xl max-h-60 overflow-auto portal-dropdown-animate"
      style={{ 
        top: dropdownPosition.top,
        left: dropdownPosition.left,
        width: dropdownPosition.width,
        zIndex: 99999,
        boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.8)'
      }}
    >
      {searchTerm.length < minChars && !value ? (
        <div className="p-2 text-neutral-500">Type at least {minChars} characters to search</div>
      ) : filteredOptions.length > 0 ? (
        filteredOptions.map((option, index) => (
          <div
            key={index}
            ref={el => optionsRef.current[index] = el}
            className={
              focusedIndex === index 
                ? "p-2 cursor-pointer text-xs bg-primary text-neutral-50" 
                : "p-2 bg-neutral-50 cursor-pointer text-xs text-neutral-600 hover:bg-primary-light hover:text-neutral-900"
            }
            onMouseDown={(e) => {
              e.preventDefault();
              e.stopPropagation();
              handleSelect(option);
            }}
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
            }}
            onMouseEnter={() => setFocusedIndex(index)}
            style={{
              transition: "all 0.2s ease"
            }}
          >
            {option}
          </div>
        ))
      ) : (
        <div className="p-2 text-neutral-500 min-h-[2rem]">No results found</div>
      )}
    </div>
  ) : null;

  return (
    <div 
      className="searchable-dropdown relative w-full" 
      ref={dropdownRef}
    >
      <div 
        ref={inputRef}
        className="flex items-center border rounded p-2 cursor-pointer bg-neutral-50 hover:bg-neutral-100"
        onClick={() => {
          if (searchTerm.length >= minChars || value) {
            setIsOpen(!isOpen);
          }
        }}
      >
        <input
          type="text"
          className="w-full bg-transparent border-none focus:outline-none text-neutral-800"
          placeholder={placeholder || "Search..."}
          value={searchTerm || value}
          onChange={(e) => {
            const newValue = e.target.value;
            setSearchTerm(newValue);
            setIsOpen(newValue.length >= minChars);
          }}
          onClick={(e) => {
            e.stopPropagation();
            if (searchTerm.length >= minChars || value) {
              setIsOpen(true);
            }
          }}
          onKeyDown={handleKeyDown}
          // Prevent mobile zoom and improve mobile behavior
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="off"
          spellCheck="false"
          inputMode="search"
        />
      </div>

      {/* Use createPortal to render dropdown outside the component tree */}
      {dropdownContent && createPortal(dropdownContent, document.body)}
    </div>
  );
}

export default SearchableDropdown;