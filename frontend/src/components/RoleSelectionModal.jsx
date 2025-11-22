import React, { useState, useEffect } from 'react';

const RoleSelectionModal = ({ isOpen, onClose, onSave, initialSelectedRoles = [] }) => {
  const [selectedRoles, setSelectedRoles] = useState(initialSelectedRoles);

  const roles = [
    { value: 'student', label: 'Student' },
    { value: 'professor', label: 'Professor' },
    { value: 'staff', label: 'Staff' },
    { value: 'ta', label: 'TA' },
    { value: 'admin', label: 'Admin' }
  ];

  useEffect(() => {
    if (isOpen) {
      setSelectedRoles(initialSelectedRoles);
    }
  }, [isOpen, initialSelectedRoles]);

  const handleRoleToggle = (roleValue) => {
    setSelectedRoles(prev =>
      prev.includes(roleValue)
        ? prev.filter(role => role !== roleValue)
        : [...prev, roleValue]
    );
  };

  const handleSave = () => {
    onSave(selectedRoles);
    onClose();
  };

  const handleCancel = () => {
    setSelectedRoles(initialSelectedRoles);
    onClose();
  };

  if (!isOpen) return null;

  return (
    <div className="modal-overlay" style={{
      position: 'fixed',
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      backgroundColor: 'rgba(0, 0, 0, 0.5)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      zIndex: 1000
    }}>
      <div className="modal-content" style={{
        backgroundColor: 'white',
        borderRadius: '8px',
        padding: '24px',
        maxWidth: '400px',
        width: '90%',
        boxShadow: '0 4px 6px rgba(0, 0, 0, 0.1)'
      }}>
        <h3 style={{ marginTop: 0, marginBottom: '16px', color: '#333' }}>
          Select Allowed Roles
        </h3>

        <div style={{ marginBottom: '24px' }}>
          {roles.map(role => (
            <label key={role.value} style={{
              display: 'block',
              marginBottom: '8px',
              cursor: 'pointer',
              padding: '8px',
              borderRadius: '4px',
              backgroundColor: selectedRoles.includes(role.value) ? '#f0f9ff' : 'transparent'
            }}>
              <input
                type="checkbox"
                checked={selectedRoles.includes(role.value)}
                onChange={() => handleRoleToggle(role.value)}
                style={{ marginRight: '8px' }}
              />
              {role.label}
            </label>
          ))}
        </div>

        <div style={{ display: 'flex', gap: '12px', justifyContent: 'flex-end' }}>
          <button
            onClick={handleCancel}
            style={{
              padding: '8px 16px',
              border: '1px solid #ccc',
              backgroundColor: 'white',
              borderRadius: '4px',
              cursor: 'pointer'
            }}
          >
            Cancel
          </button>
          <button
            onClick={handleSave}
            style={{
              padding: '8px 16px',
              backgroundColor: '#007bff',
              color: 'white',
              border: 'none',
              borderRadius: '4px',
              cursor: 'pointer'
            }}
          >
            Save Roles
          </button>
        </div>
      </div>
    </div>
  );
};

export default RoleSelectionModal;
