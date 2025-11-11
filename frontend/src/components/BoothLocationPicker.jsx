import React, { useState, useRef, useEffect } from 'react';

const BoothLocationPicker = ({ value, onChange, mapImageSrc }) => {
  const [selectedPosition, setSelectedPosition] = useState(null);
  const [clickPosition, setClickPosition] = useState(null);
  const imageRef = useRef(null);
  const containerRef = useRef(null);

  // Initialize with value if provided (for editing existing applications)
  useEffect(() => {
    if (value && !selectedPosition) {
      // If value exists but no position selected, try to parse it
      // This handles cases where location is stored as "A3" or coordinates
      setSelectedPosition(value);
    }
  }, [value, selectedPosition]);

  const handleImageClick = (e) => {
    if (!imageRef.current) return;

    const rect = imageRef.current.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    // Calculate relative position (0-1)
    const relX = x / rect.width;
    const relY = y / rect.height;

    // Store click position for marker display
    setClickPosition({ x, y, relX, relY });

    // Generate location identifier (e.g., "A3" based on grid position)
    // You can customize this logic based on your map layout
    const locationLabel = generateLocationLabel(relX, relY);
    setSelectedPosition(locationLabel);
    
    // Call onChange with the selected location
    if (onChange) {
      onChange(locationLabel);
    }
  };

  // Generate location label based on grid position
  // Adjust this function based on your actual map layout
  const generateLocationLabel = (relX, relY) => {
    // Example: Divide map into grid (adjust rows/cols based on your map)
    // You can customize these values based on your actual map layout
    const cols = 6; // Number of columns in your map
    const rows = 4; // Number of rows in your map
    
    // Clamp values to valid range
    const col = Math.min(Math.max(Math.floor(relX * cols), 0), cols - 1);
    const row = Math.min(Math.max(Math.floor(relY * rows), 0), rows - 1);
    
    // Convert to letter-number format (A1, A2, B1, etc.)
    const colLetter = String.fromCharCode(65 + col); // A, B, C, ...
    const rowNumber = row + 1; // 1, 2, 3, ...
    
    return `${colLetter}${rowNumber}`;
  };

  // Default map image if none provided - placeholder
  // Replace this with your actual map image path
  const defaultMapImage = 'data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iNjAwIiBoZWlnaHQ9IjQwMCIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj48cmVjdCB3aWR0aD0iNjAwIiBoZWlnaHQ9IjQwMCIgZmlsbD0iI2Y1ZjVmNSIvPjx0ZXh0IHg9IjUwJSIgeT0iNTAlIiBmb250LWZhbWlseT0iQXJpYWwiIGZvbnQtc2l6ZT0iMjQiIGZpbGw9IiM5OTkiIHRleHQtYW5jaG9yPSJtaWRkbGUiIGR5PSIuM2VtIj5Cb290aCBMb2NhdGlvbiBNYXA8L3RleHQ+PHRleHQgeD0iNTAlIiB5PSI1NSUiIGZvbnQtZmFtaWx5PSJBcmlhbCIgZm9udC1zaXplPSIxNCIgZmlsbD0iIzk5OSIgdGV4dC1hbmNob3I9Im1pZGRsZSIgZHk9Ii4zZW0iPkNsaWNrIHRvIHNlbGVjdCBhIGxvY2F0aW9uPC90ZXh0Pjwvc3ZnPg==';
  
  // Use provided map image or default
  const imageSource = mapImageSrc || defaultMapImage;

  return (
    <div style={{ width: '100%' }}>
      <label style={{ display: 'block', fontWeight: 600, marginBottom: 8 }}>
        Select Booth Location on Map
      </label>
      
      <div
        ref={containerRef}
        style={{
          position: 'relative',
          width: '100%',
          border: '2px solid #ddd',
          borderRadius: '8px',
          overflow: 'hidden',
          cursor: 'crosshair',
          background: '#f9f9f9'
        }}
        onClick={handleImageClick}
      >
        <img
          ref={imageRef}
          src={imageSource}
          alt="Booth Location Map"
          style={{
            width: '100%',
            height: 'auto',
            display: 'block',
            userSelect: 'none',
            pointerEvents: 'none'
          }}
          onError={(e) => {
            // Fallback to default if image fails to load
            if (e.target.src !== defaultMapImage) {
              e.target.src = defaultMapImage;
            }
          }}
        />
        
        {/* Marker for selected position */}
        {clickPosition && (
          <div
            style={{
              position: 'absolute',
              left: `${clickPosition.x}px`,
              top: `${clickPosition.y}px`,
              transform: 'translate(-50%, -50%)',
              width: '24px',
              height: '24px',
              borderRadius: '50%',
              background: '#dc3545',
              border: '3px solid white',
              boxShadow: '0 2px 8px rgba(0,0,0,0.3)',
              pointerEvents: 'none',
              zIndex: 10
            }}
          />
        )}
      </div>
      
      {/* Display selected location */}
      {selectedPosition && (
        <div style={{ marginTop: 12, padding: 12, background: '#e8f5e9', borderRadius: '6px', border: '1px solid #c8e6c9' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span style={{ fontWeight: 600, color: '#2e7d32' }}>Selected Location:</span>
            <span style={{ 
              padding: '4px 12px', 
              background: '#2e7d32', 
              color: 'white', 
              borderRadius: '4px',
              fontWeight: '600',
              fontSize: '16px'
            }}>
              {selectedPosition}
            </span>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setSelectedPosition(null);
                setClickPosition(null);
                if (onChange) onChange('');
              }}
              style={{
                marginLeft: 'auto',
                padding: '4px 8px',
                background: '#f44336',
                color: 'white',
                border: 'none',
                borderRadius: '4px',
                cursor: 'pointer',
                fontSize: '12px'
              }}
            >
              Clear
            </button>
          </div>
        </div>
      )}
      
      {!selectedPosition && (
        <p style={{ marginTop: 8, fontSize: '13px', color: '#666', fontStyle: 'italic' }}>
          Click on the map above to select your booth location
        </p>
      )}
    </div>
  );
};

export default BoothLocationPicker;

