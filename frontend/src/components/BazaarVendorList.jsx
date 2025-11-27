import React, { useState } from 'react';
import { Icon } from '../utils/icons';

const BazaarVendorList = ({ vendors, vendorCount, compact = false }) => {
  const [isExpanded, setIsExpanded] = useState(false);
  
  if (!vendors || vendorCount === 0) {
    return (
      <div style={{ 
        marginTop: 12, 
        padding: 12, 
        background: '#FEF3C7', 
        borderRadius: 6,
        fontSize: 13,
        color: '#92400E',
        textAlign: 'center'
      }}>
        No vendors registered yet
      </div>
    );
  }

  if (compact) {
    // Compact version - just show count
    return (
      <div style={{ fontSize: 14, color: '#666', marginTop: 8 }}>
        <Icon name="vendor" size={14} style={{ marginRight: 6, verticalAlign: 'middle' }} />
        {vendorCount} Registered Vendor{vendorCount !== 1 ? 's' : ''}
      </div>
    );
  }

  // Extract only company names
  const companyNames = vendors
    .map(vendor => vendor.companyName || vendor.name || 'Unknown Vendor')
    .filter(name => name && name !== 'Unknown Vendor');

  return (
    <div style={{ marginTop: 12, borderTop: '1px solid #E5E7EB', paddingTop: 12 }}>
      <button
        onClick={() => setIsExpanded(!isExpanded)}
        style={{
          width: '100%',
          padding: '8px 12px',
          background: '#F9FAFB',
          border: '1px solid #E5E7EB',
          borderRadius: 6,
          cursor: 'pointer',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          fontSize: 14,
          fontWeight: 500,
          color: '#374151'
        }}
      >
        <span>
          <Icon name="vendor" size={14} style={{ marginRight: 6, verticalAlign: 'middle' }} />
          View Registered Vendors ({vendorCount})
        </span>
        <span>{isExpanded ? '▼' : '▶'}</span>
      </button>
      
      {isExpanded && (
        <div style={{ marginTop: 12, maxHeight: '300px', overflowY: 'auto' }}>
          {companyNames.length > 0 ? (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              {companyNames.map((companyName, idx) => (
                <div
                  key={idx}
                  style={{
                    padding: '8px 12px',
                    background: '#F3F4F6',
                    borderRadius: 6,
                    fontSize: 14,
                    color: '#374151',
                    fontWeight: 500
                  }}
                >
                  {companyName}
                </div>
              ))}
            </div>
          ) : (
            <div style={{ padding: 12, textAlign: 'center', color: '#6B7280', fontSize: 13 }}>
              No vendor information available
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default BazaarVendorList;

