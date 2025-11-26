import React from 'react';
import Modal from './ui/Modal';
import { Icon } from '../utils/icons';
import './ConfirmationModal.css';

const ConfirmationModal = ({
  isOpen,
  onClose,
  onConfirm,
  title,
  message,
  confirmText = 'Confirm',
  cancelText = 'Cancel',
  type = 'warning', // 'warning', 'danger', 'info'
  icon,
  details
}) => {
  if (!isOpen) return null;

  const getIcon = () => {
    if (icon) return icon;
    switch (type) {
      case 'danger':
        return <Icon name="error" size={32} />;
      case 'info':
        return <Icon name="info" size={32} />;
      default:
        return <Icon name="warning" size={32} />;
    }
  };

  const getTypeColor = () => {
    switch (type) {
      case 'danger':
        return '#EF4444';
      case 'info':
        return '#3B82F6';
      default:
        return '#F59E0B';
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      size="sm"
      className="confirmation-modal"
      closeOnOverlay={false}
    >
      <div className="confirmation-content">
        <div className="confirmation-icon" style={{ color: getTypeColor() }}>
          {getIcon()}
        </div>
        
        {title && (
          <h3 className="confirmation-title">{title}</h3>
        )}
        
        <p className="confirmation-message">{message}</p>
        
        {details && (
          <div className="confirmation-details">
            {Array.isArray(details) ? (
              <ul>
                {details.map((item, index) => (
                  <li key={index}>{item}</li>
                ))}
              </ul>
            ) : (
              <p>{details}</p>
            )}
          </div>
        )}

        <div className="confirmation-footer">
          <button
            className="confirmation-btn confirmation-btn-cancel"
            onClick={onClose}
          >
            {cancelText}
          </button>
          <button
            className="confirmation-btn confirmation-btn-confirm"
            onClick={() => {
              onConfirm();
              onClose();
            }}
            style={{ background: getTypeColor() }}
          >
            {confirmText}
          </button>
        </div>
      </div>
    </Modal>
  );
};

export default ConfirmationModal;

