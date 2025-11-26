import React, { useEffect } from 'react';
import { Icon } from '../utils/icons';
import './Toast.css';

const Toast = ({ message, type = 'info', isVisible, onClose, duration = 5000 }) => {
  useEffect(() => {
    if (isVisible && duration > 0) {
      const timer = setTimeout(() => {
        onClose();
      }, duration);
      return () => clearTimeout(timer);
    }
  }, [isVisible, duration, onClose]);

  if (!isVisible) return null;

  const getIcon = () => {
    switch (type) {
      case 'success':
        return <Icon name="success" size={20} />;
      case 'error':
        return <Icon name="error" size={20} />;
      case 'warning':
        return <Icon name="warning" size={20} />;
      default:
        return <Icon name="info" size={20} />;
    }
  };

  const getTypeClass = () => {
    return `toast toast-${type}`;
  };

  return (
    <div className={getTypeClass()}>
      <div className="toast-icon">
        {getIcon()}
      </div>
      <div className="toast-message">
        {message}
      </div>
      <button className="toast-close" onClick={onClose} aria-label="Close">
        <Icon name="close" size={16} />
      </button>
    </div>
  );
};

export default Toast;

