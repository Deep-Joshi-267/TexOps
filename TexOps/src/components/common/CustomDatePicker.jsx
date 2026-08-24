import { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight, X } from 'lucide-react';
import './CustomDatePicker.css';

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
];

const DAY_NAMES = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

const formatDisplayDate = (dateStr) => {
  if (!dateStr) return '';
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return '';
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
};

const CustomDatePicker = ({
  value = '',
  onChange,
  placeholder = 'Select date',
  disabled = false,
  error = false,
  className = '',
  id,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [coords, setCoords] = useState({ top: 0, left: 0, openUpward: false });
  const containerRef = useRef(null);
  const popoverRef = useRef(null);

  // Current view state (Year & Month)
  const initialDate = value ? new Date(value) : new Date();
  const [viewYear, setViewYear] = useState(isNaN(initialDate.getTime()) ? new Date().getFullYear() : initialDate.getFullYear());
  const [viewMonth, setViewMonth] = useState(isNaN(initialDate.getTime()) ? new Date().getMonth() : initialDate.getMonth());

  // Recalculate position relative to viewport
  const updateCoords = () => {
    if (containerRef.current) {
      const rect = containerRef.current.getBoundingClientRect();
      const spaceBelow = window.innerHeight - rect.bottom;
      const openUpward = spaceBelow < 320 && rect.top > 320;

      setCoords({
        top: openUpward ? rect.top - 6 : rect.bottom + 6,
        left: rect.left,
        openUpward,
      });
    }
  };

  const handleToggleOpen = () => {
    if (disabled) return;
    if (!isOpen) {
      if (value) {
        const d = new Date(value);
        if (!isNaN(d.getTime())) {
          setViewYear(d.getFullYear());
          setViewMonth(d.getMonth());
        }
      }
      updateCoords();
    }
    setIsOpen(!isOpen);
  };

  // Outside click & scroll listeners
  useEffect(() => {
    if (!isOpen) return;

    updateCoords();

    const handleOutsideClick = (e) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target) &&
        popoverRef.current &&
        !popoverRef.current.contains(e.target)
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

  const handlePrevMonth = () => {
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear(viewYear - 1);
    } else {
      setViewMonth(viewMonth - 1);
    }
  };

  const handleNextMonth = () => {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear(viewYear + 1);
    } else {
      setViewMonth(viewMonth + 1);
    }
  };

  const handleSelectDay = (day) => {
    const monthStr = String(viewMonth + 1).padStart(2, '0');
    const dayStr = String(day).padStart(2, '0');
    const isoDate = `${viewYear}-${monthStr}-${dayStr}`;
    if (onChange) {
      onChange(isoDate);
    }
    setIsOpen(false);
  };

  const handleSelectToday = () => {
    const today = new Date();
    const year = today.getFullYear();
    const monthStr = String(today.getMonth() + 1).padStart(2, '0');
    const dayStr = String(today.getDate()).padStart(2, '0');
    const isoDate = `${year}-${monthStr}-${dayStr}`;
    if (onChange) {
      onChange(isoDate);
    }
    setIsOpen(false);
  };

  const handleClear = () => {
    if (onChange) {
      onChange('');
    }
    setIsOpen(false);
  };

  // Generate calendar days grid for current viewMonth and viewYear
  const firstDayOfWeek = new Date(viewYear, viewMonth, 1).getDay();
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
  const daysInPrevMonth = new Date(viewYear, viewMonth, 0).getDate();

  const prevMonthDays = Array.from({ length: firstDayOfWeek }, (_, i) => daysInPrevMonth - firstDayOfWeek + i + 1);
  const currentMonthDays = Array.from({ length: daysInMonth }, (_, i) => i + 1);
  const remainingCells = 42 - (prevMonthDays.length + currentMonthDays.length);
  const nextMonthDays = Array.from({ length: remainingCells }, (_, i) => i + 1);

  // Selected date components
  const selectedDateObj = value ? new Date(value) : null;
  const isSelectedValid = selectedDateObj && !isNaN(selectedDateObj.getTime());
  const selectedYear = isSelectedValid ? selectedDateObj.getFullYear() : null;
  const selectedMonth = isSelectedValid ? selectedDateObj.getMonth() : null;
  const selectedDay = isSelectedValid ? selectedDateObj.getDate() : null;

  const todayObj = new Date();
  const todayYear = todayObj.getFullYear();
  const todayMonth = todayObj.getMonth();
  const todayDay = todayObj.getDate();

  const popoverPortal = isOpen && !disabled && createPortal(
    <div
      ref={popoverRef}
      className={`custom-datepicker-popover portal ${coords.openUpward ? 'upward' : ''}`}
      style={{
        position: 'fixed',
        top: coords.openUpward ? 'auto' : `${coords.top}px`,
        bottom: coords.openUpward ? `${window.innerHeight - coords.top}px` : 'auto',
        left: `${coords.left}px`,
        zIndex: 999999,
      }}
    >
      {/* Header Month/Year Controls */}
      <div className="calendar-header">
        <button type="button" className="nav-month-btn" onClick={handlePrevMonth} title="Previous Month">
          <ChevronLeft size={16} />
        </button>
        <div className="current-month-year">
          <span className="month-text">{MONTH_NAMES[viewMonth]}</span>
          <span className="year-text">{viewYear}</span>
        </div>
        <button type="button" className="nav-month-btn" onClick={handleNextMonth} title="Next Month">
          <ChevronRight size={16} />
        </button>
      </div>

      {/* Days of Week Row */}
      <div className="calendar-weekdays">
        {DAY_NAMES.map((d) => (
          <span key={d} className="weekday-cell">{d}</span>
        ))}
      </div>

      {/* Grid of Days */}
      <div className="calendar-days-grid">
        {prevMonthDays.map((d) => (
          <button key={`prev-${d}`} type="button" className="day-cell outside-month" disabled>
            {d}
          </button>
        ))}

        {currentMonthDays.map((d) => {
          const isSelected = selectedYear === viewYear && selectedMonth === viewMonth && selectedDay === d;
          const isToday = todayYear === viewYear && todayMonth === viewMonth && todayDay === d;

          return (
            <button
              key={`curr-${d}`}
              type="button"
              className={`day-cell ${isSelected ? 'selected' : ''} ${isToday ? 'today' : ''}`}
              onClick={() => handleSelectDay(d)}
            >
              {d}
            </button>
          );
        })}

        {nextMonthDays.map((d) => (
          <button key={`next-${d}`} type="button" className="day-cell outside-month" disabled>
            {d}
          </button>
        ))}
      </div>

      {/* Quick Action Footer */}
      <div className="calendar-footer">
        <button type="button" className="btn-today" onClick={handleSelectToday}>
          Today
        </button>
        <button type="button" className="btn-clear-footer" onClick={handleClear}>
          Clear
        </button>
      </div>
    </div>,
    document.body
  );

  return (
    <div
      ref={containerRef}
      className={`custom-datepicker-container ${isOpen ? 'open' : ''} ${disabled ? 'disabled' : ''} ${error ? 'error' : ''} ${className}`}
      id={id}
    >
      {/* Trigger Button */}
      <button
        type="button"
        className="custom-datepicker-trigger"
        onClick={handleToggleOpen}
        disabled={disabled}
      >
        <div className="trigger-date-info">
          <CalendarIcon className="calendar-icon" size={16} />
          <span className={`trigger-date-text ${!value ? 'placeholder' : ''}`}>
            {value ? formatDisplayDate(value) : placeholder}
          </span>
        </div>
        {value && !disabled && (
          <button
            type="button"
            className="clear-val-btn"
            onClick={(e) => {
              e.stopPropagation();
              handleClear();
            }}
            title="Clear date"
          >
            <X size={14} />
          </button>
        )}
      </button>

      {/* Render calendar popover using Portal on document.body */}
      {popoverPortal}
    </div>
  );
};

export default CustomDatePicker;
