import React, { forwardRef } from 'react';
import './Select.css';

const Select = forwardRef(({
  label,
  error,
  hint,
  options = [],
  placeholder = 'Select an option',
  size = 'md',
  fullWidth = true,
  className = '',
  ...props
}, ref) => {
  const wrapperClasses = [
    'select-wrapper',
    fullWidth && 'select-full',
    className
  ].filter(Boolean).join(' ');

  const selectClasses = [
    'select',
    `select-${size}`,
    error && 'select-error'
  ].filter(Boolean).join(' ');

  return (
    <div className={wrapperClasses}>
      {label && (
        <label className="select-label">
          {label}
        </label>
      )}
      <div className="select-container">
        <select ref={ref} className={selectClasses} {...props}>
          {placeholder && (
            <option value="" disabled>
              {placeholder}
            </option>
          )}
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        <span className="select-arrow">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="6 9 12 15 18 9" />
          </svg>
        </span>
      </div>
      {error && <span className="select-error-text">{error}</span>}
      {hint && !error && <span className="select-hint">{hint}</span>}
    </div>
  );
});

Select.displayName = 'Select';

export default Select;

