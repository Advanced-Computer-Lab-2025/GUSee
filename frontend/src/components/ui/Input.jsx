import React, { forwardRef } from 'react';
import './Input.css';

const Input = forwardRef(({
  label,
  error,
  hint,
  icon,
  iconPosition = 'left',
  type = 'text',
  size = 'md',
  fullWidth = true,
  className = '',
  ...props
}, ref) => {
  const wrapperClasses = [
    'input-wrapper',
    fullWidth && 'input-full',
    className
  ].filter(Boolean).join(' ');

  const inputClasses = [
    'input',
    `input-${size}`,
    icon && `input-with-icon-${iconPosition}`,
    error && 'input-error'
  ].filter(Boolean).join(' ');

  return (
    <div className={wrapperClasses}>
      {label && (
        <label className="input-label">
          {label}
        </label>
      )}
      <div className="input-container">
        {icon && iconPosition === 'left' && (
          <span className="input-icon input-icon-left">{icon}</span>
        )}
        <input
          ref={ref}
          type={type}
          className={inputClasses}
          {...props}
        />
        {icon && iconPosition === 'right' && (
          <span className="input-icon input-icon-right">{icon}</span>
        )}
      </div>
      {error && <span className="input-error-text">{error}</span>}
      {hint && !error && <span className="input-hint">{hint}</span>}
    </div>
  );
});

Input.displayName = 'Input';

export default Input;

