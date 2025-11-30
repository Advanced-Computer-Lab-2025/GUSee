import React from 'react';
import { Icons } from '../../utils/icons';
import './StarRating.css';

const StarRating = ({ 
  rating = 0, 
  onRatingChange, 
  maxRating = 5, 
  size = 20,
  readonly = false,
  showLabel = false,
  className = '' 
}) => {
  const [hoveredRating, setHoveredRating] = React.useState(0);

  const handleStarClick = (value) => {
    if (!readonly && onRatingChange) {
      onRatingChange(value);
    }
  };

  const handleStarHover = (value) => {
    if (!readonly) {
      setHoveredRating(value);
    }
  };

  const handleMouseLeave = () => {
    if (!readonly) {
      setHoveredRating(0);
    }
  };

  const displayRating = hoveredRating || rating;

  return (
    <div className={`star-rating ${className}`} onMouseLeave={handleMouseLeave}>
      {showLabel && (
        <span className="star-rating-label">
          {rating > 0 ? `${rating.toFixed(1)}` : 'Not rated'}
        </span>
      )}
      <div className="star-rating-stars">
        {Array.from({ length: maxRating }, (_, index) => {
          const starValue = index + 1;
          const StarIcon = starValue <= displayRating ? Icons.star : Icons.starEmpty;
          
          return (
            <span
              key={index}
              className={`star ${!readonly ? 'star-interactive' : ''} ${starValue <= displayRating ? 'star-filled' : ''}`}
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                handleStarClick(starValue);
              }}
              onMouseEnter={() => handleStarHover(starValue)}
              style={{ cursor: readonly ? 'default' : 'pointer' }}
              role="button"
              tabIndex={readonly ? -1 : 0}
              onKeyDown={(e) => {
                if (!readonly && (e.key === 'Enter' || e.key === ' ')) {
                  e.preventDefault();
                  handleStarClick(starValue);
                }
              }}
            >
              <StarIcon size={size} style={{ pointerEvents: 'none' }} />
            </span>
          );
        })}
      </div>
    </div>
  );
};

export default StarRating;

