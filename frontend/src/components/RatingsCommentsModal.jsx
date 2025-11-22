import React, { useEffect, useState } from 'react';
import PropTypes from 'prop-types';
import { eventAPI } from '../services/api';

const RatingsCommentsModal = ({ eventType, eventId, isOpen, onClose }) => {
  const [reviews, setReviews] = useState({ ratings: [], comments: [], event: null });
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (isOpen) {
      fetchReviews();
    }
  }, [isOpen]);

  const fetchReviews = async () => {
    setLoading(true);
    try {
      const response = await eventAPI.getEventReviews(eventType, eventId);
      if (response.success) {
        setReviews({
          ratings: response.ratings || [],
          comments: response.comments || [],
          event: response.event || null
        });
      }
    } catch (error) {
      console.error('Error fetching reviews:', error);
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="modal-overlay" style={{
      position: "fixed", top: 0, left:0, right:0, bottom:0,
      backgroundColor: "rgba(0,0,0,0.5)",
      display: "flex", justifyContent: "center", alignItems: "center",
      zIndex: 1000,
      overflowY: "auto",
      padding: "20px"
    }}>
      <div className="modal-content" style={{
        backgroundColor: "white",
        maxWidth: "600px",
        width: "100%",
        borderRadius: "8px",
        padding: "20px",
        maxHeight: "90vh",
        overflowY: "auto"
      }}>
        <h2>{reviews.event ? `${reviews.event.name} - Ratings & Comments` : "Event Ratings & Comments"}</h2>
        <button style={{ float: "right", cursor: "pointer" }} onClick={onClose}>Close</button>

        {loading ? (
          <p>Loading reviews...</p>
        ) : (
          <>
            <section>
              <h3>Ratings ({reviews.ratings.length})</h3>
              {reviews.ratings.length === 0 ? (
                <p>No ratings yet.</p>
              ) : (
                <ul style={{ listStyleType: "none", paddingLeft: 0 }}>
                  {reviews.ratings.map(rating => (
                    <li key={rating._id} style={{ padding: "8px", borderBottom: "1px solid #ccc" }}>
                      <strong>{rating.userName}</strong> rated <strong>{rating.rating}/5</strong> <br />
                      {rating.comment && <em>"{rating.comment}"</em>} <br />
                      <small>{new Date(rating.createdAt).toLocaleString()}</small>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section style={{ marginTop: "20px" }}>
              <h3>Comments ({reviews.comments.length})</h3>
              {reviews.comments.length === 0 ? (
                <p>No comments yet.</p>
              ) : (
                <ul style={{ listStyleType: "none", paddingLeft: 0 }}>
                  {reviews.comments.map(comment => (
                    <li key={comment._id} style={{ padding: "8px", borderBottom: "1px solid #ccc" }}>
                      <strong>{comment.userName}</strong> said: <br />
                      <em>"{comment.comment}"</em> <br />
                      <small>{new Date(comment.createdAt).toLocaleString()}</small>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </>
        )}
      </div>
    </div>
  );
};

RatingsCommentsModal.propTypes = {
  eventType: PropTypes.string.isRequired,
  eventId: PropTypes.string.isRequired,
  isOpen: PropTypes.bool.isRequired,
  onClose: PropTypes.func.isRequired
};

export default RatingsCommentsModal;
