import { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown, Check } from 'lucide-react';
import './CustomSelect.css';

const CustomSelect = ({
  options = [],
  value = '',
  onChange,
  placeholder = '-- Select --',
  disabled = false,
  error = false,
  className = '',
  id,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [coords, setCoords] = useState({ top: 0, left: 0, width: 0, openUpward: false });
  const containerRef = useRef(null);
  const dropdownRef = useRef(null);

  // Normalize options array to [{ value, label }]
  const normalizedOptions = options.map((opt) => {
    if (typeof opt === 'object' && opt !== null) {
      return { value: String(opt.value), label: String(opt.label) };
    }
    return { value: String(opt), label: String(opt) };
  });

  const selectedOption = normalizedOptions.find((opt) => String(opt.value) === String(value));

  // Recalculate position relative to viewport
  const updateCoords = () => {
    if (containerRef.current) {
      const rect = containerRef.current.getBoundingClientRect();
      const spaceBelow = window.innerHeight - rect.bottom;
      const openUpward = spaceBelow < 230 && rect.top > 230;

      setCoords({
        top: openUpward ? rect.top - 4 : rect.bottom + 4,
        left: rect.left,
        width: rect.width,
        openUpward,
      });
    }
  };

  // Outside click & scroll listeners
  useEffect(() => {
    if (!isOpen) return;

    updateCoords();

    const handleOutsideClick = (e) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target) &&
        dropdownRef.current &&
        !dropdownRef.current.contains(e.target)
      ) {
        setIsOpen(false);
      }
    };

    const handleScrollOrResize = () => {
      updateCoords();
    };

    document.addEventListener('mousedown', handleOutsideClick);
    window.addEventListener('scroll', handleScrollOrResize, true);
    window.addEventListener('resize', handleScrollOrResize);

    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      window.removeEventListener('scroll', handleScrollOrResize, true);
      window.removeEventListener('resize', handleScrollOrResize);
    };
  }, [isOpen]);

  // Escape key listener
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && isOpen) {
        setIsOpen(false);
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isOpen]);

  const handleSelectOption = (optValue) => {
    if (onChange) {
      onChange(optValue);
    }
    setIsOpen(false);
  };

  const handleToggleOpen = () => {
    if (disabled) return;
    if (!isOpen) {
      updateCoords();
    }
    setIsOpen(!isOpen);
  };

  const dropdownPortal = isOpen && !disabled && createPortal(
    <div
      ref={dropdownRef}
      className={`custom-select-dropdown portal ${coords.openUpward ? 'upward' : ''}`}
      style={{
        position: 'fixed',
        top: coords.openUpward ? 'auto' : `${coords.top}px`,
        bottom: coords.openUpward ? `${window.innerHeight - coords.top}px` : 'auto',
        left: `${coords.left}px`,
        minWidth: `${coords.width}px`,
        width: 'max-content',
        maxWidth: '420px',
        zIndex: 999999,
      }}
    >
      <ul className="options-list">
        {normalizedOptions.length === 0 ? (
          <li className="no-options-item">No options available</li>
        ) : (
          normalizedOptions.map((opt) => {
            const isSelected = String(opt.value) === String(value);
            return (
              <li key={opt.value}>
                <button
                  type="button"
                  className={`option-item ${isSelected ? 'selected' : ''}`}
                  onClick={() => handleSelectOption(opt.value)}
                >
                  <span className="option-text">{opt.label}</span>
                  {isSelected && <Check className="check-icon" size={16} />}
                </button>
              </li>
            );
          })
        )}
      </ul>
    </div>,
    document.body
  );

  return (
    <div
      ref={containerRef}
      className={`custom-select-container ${isOpen ? 'open' : ''} ${disabled ? 'disabled' : ''} ${error ? 'error' : ''} ${className}`}
      id={id}
    >
      {/* Trigger Button */}
      <button
        type="button"
        className="custom-select-trigger"
        onClick={handleToggleOpen}
        disabled={disabled}
      >
        <span className={`trigger-label ${!selectedOption ? 'placeholder' : ''}`}>
          {selectedOption ? selectedOption.label : placeholder}
        </span>
        <ChevronDown className={`chevron-icon ${isOpen ? 'rotated' : ''}`} size={16} />
      </button>

      {/* Render dropdown using Portal on document.body */}
      {dropdownPortal}
    </div>
  );
};

export default CustomSelect;
