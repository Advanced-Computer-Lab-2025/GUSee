import React, { useState, useEffect } from 'react';
import { Card, Button, Input } from '../components/ui';
import { ratingAPI, eventAPI } from '../services/api';
import { Icons } from '../utils/icons';
import './ManageCommentsPage.css';

const ManageCommentsPage = () => {
  const [ratings, setRatings] = useState([]);
  const [events, setEvents] = useState({}); // Cache event details
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [filterType, setFilterType] = useState('all'); // 'all', 'with-comments', 'no-comments'
  const [deletingId, setDeletingId] = useState(null);

  useEffect(() => {
    fetchRatings();
  }, []);

  const fetchRatings = async () => {
    try {
      setLoading(true);
      setError('');
      
      const response = await ratingAPI.getAllRatings();
      
      if (response.success) {
        setRatings(response.ratings || []);
        // Fetch event details for all unique events
        await fetchEventDetails(response.ratings || []);
      } else {
        setError(response.message || 'Failed to fetch ratings');
      }
    } catch (err) {
      console.error('Error fetching ratings:', err);
      setError(err.message || 'Failed to fetch ratings');
    } finally {
      setLoading(false);
    }
  };

  const fetchEventDetails = async (ratingsList) => {
    try {
      // Get unique event IDs
      const eventIds = [...new Set(ratingsList.map(r => ({ type: r.eventType, id: r.eventId })))];
      
      // Fetch all events
      const allEventsResponse = await eventAPI.getAllEvents();
      
      if (allEventsResponse.success) {
        const allEvents = allEventsResponse.events || [];
        const eventsMap = {};
        
        // Map events by type and id
        eventIds.forEach(({ type, id }) => {
          const event = allEvents.find(e => e.type === type && e.id === id);
          if (event) {
            eventsMap[`${type}-${id}`] = event;
          }
        });
        
        setEvents(eventsMap);
      }
    } catch (err) {
      console.error('Error fetching event details:', err);
    }
  };

  const handleDeleteRating = async (rating) => {
    const confirmed = window.confirm(
      `Are you sure you want to delete this ${rating.comment ? 'comment' : 'rating'}? This action cannot be undone.`
    );

    if (!confirmed) {
      return;
    }

    try {
      setDeletingId(rating.id);
      const response = await ratingAPI.deleteRating(rating.id);
      
      if (response.success) {
        // Remove from local state
        setRatings(prev => prev.filter(r => r.id !== rating.id));
        alert('Rating/comment deleted successfully');
      } else {
        alert(response.message || 'Failed to delete rating');
      }
    } catch (err) {
      console.error('Error deleting rating:', err);
      alert(err.message || 'Failed to delete rating. Please try again.');
    } finally {
      setDeletingId(null);
    }
  };

  const getEventTypeLabel = (type) => {
    const labelMap = {
      bazaar: 'Bazaar',
      trip: 'Trip',
      workshop: 'Workshop',
      conference: 'Conference',
      booth: 'Booth'
    };
    return labelMap[type] || type;
  };

  const formatDate = (dateString) => {
    if (!dateString) return 'N/A';
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  // Filter ratings
  const filteredRatings = ratings.filter(rating => {
    // Search filter
    if (searchTerm) {
      const searchLower = searchTerm.toLowerCase();
      const matchesUser = `${rating.user.firstName} ${rating.user.lastName}`.toLowerCase().includes(searchLower) ||
                         rating.user.email.toLowerCase().includes(searchLower);
      const matchesComment = rating.comment?.toLowerCase().includes(searchLower);
      const event = events[`${rating.eventType}-${rating.eventId}`];
      const matchesEvent = event?.name?.toLowerCase().includes(searchLower);
      
      if (!matchesUser && !matchesComment && !matchesEvent) {
        return false;
      }
    }

    // Type filter
    if (filterType === 'with-comments' && !rating.comment) {
      return false;
    }
    if (filterType === 'no-comments' && rating.comment) {
      return false;
    }

    return true;
  });

  if (loading) {
    return (
      <div className="manage-comments-page">
        <div className="loading-state">
          <Icons.loading size={48} />
          <p>Loading comments and ratings...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="manage-comments-page">
        <div className="error-state">
          <Icons.error size={48} />
          <p>{error}</p>
          <Button onClick={fetchRatings} variant="primary">Retry</Button>
        </div>
      </div>
    );
  }

  return (
    <div className="manage-comments-page">
      <div className="page-header">
        <h1>Manage Comments & Ratings</h1>
        <p>View and delete inappropriate comments or ratings</p>
      </div>

      <div className="filters-section">
        <div className="filter-group">
          <label className="filter-label">Search</label>
          <Input
            type="text"
            placeholder="Search by user, comment, or event..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="search-input"
          />
        </div>
        <div className="filter-group">
          <label className="filter-label">Filter</label>
          <select
            value={filterType}
            onChange={(e) => setFilterType(e.target.value)}
            className="filter-select"
          >
            <option value="all">All Ratings</option>
            <option value="with-comments">With Comments</option>
            <option value="no-comments">Ratings Only</option>
          </select>
        </div>
      </div>

      <div className="stats-section">
        <div className="stat-card">
          <span className="stat-label">Total Ratings</span>
          <span className="stat-value">{ratings.length}</span>
        </div>
        <div className="stat-card">
          <span className="stat-label">With Comments</span>
          <span className="stat-value">{ratings.filter(r => r.comment).length}</span>
        </div>
        <div className="stat-card">
          <span className="stat-label">Displayed</span>
          <span className="stat-value">{filteredRatings.length}</span>
        </div>
      </div>

      {filteredRatings.length === 0 ? (
        <div className="empty-state">
          <Icons.comment size={64} />
          <p>No ratings found</p>
          <p className="empty-hint">
            {searchTerm || filterType !== 'all' 
              ? 'Try adjusting your search or filters'
              : 'No ratings have been submitted yet'}
          </p>
        </div>
      ) : (
        <div className="ratings-list">
          {filteredRatings.map((rating) => {
            const event = events[`${rating.eventType}-${rating.eventId}`];
            
            return (
              <Card key={rating.id} variant="default" padding="lg" className="rating-card">
                <div className="rating-card-header">
                  <div className="rating-user-info">
                    <div className="user-name">
                      {rating.user.firstName} {rating.user.lastName}
                    </div>
                    <div className="user-email">{rating.user.email}</div>
                  </div>
                  <div className="rating-stars">
                    {[...Array(5)].map((_, i) => (
                      <Icons.star
                        key={i}
                        size={16}
                        style={{
                          color: i < rating.rating ? '#fbbf24' : '#d1d5db'
                        }}
                      />
                    ))}
                    <span className="rating-value">{rating.rating}/5</span>
                  </div>
                </div>

                <div className="rating-event-info">
                  <div className="event-type-badge">
                    {getEventTypeLabel(rating.eventType)}
                  </div>
                  <div className="event-name">
                    {event ? event.name : `Event ID: ${rating.eventId}`}
                  </div>
                </div>

                {rating.comment && (
                  <div className="rating-comment">
                    <strong>Comment:</strong>
                    <p>{rating.comment}</p>
                  </div>
                )}

                <div className="rating-footer">
                  <div className="rating-date">
                    <Icons.calendar size={14} />
                    <span>Posted: {formatDate(rating.createdAt)}</span>
                  </div>
                  <Button
                    variant="danger"
                    onClick={() => handleDeleteRating(rating)}
                    disabled={deletingId === rating.id}
                    className="delete-button"
                  >
                    {deletingId === rating.id ? (
                      <>
                        <Icons.loading size={14} style={{ marginRight: '0.5rem' }} />
                        Deleting...
                      </>
                    ) : (
                      <>
                        <Icons.delete size={14} style={{ marginRight: '0.5rem' }} />
                        Delete
                      </>
                    )}
                  </Button>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default ManageCommentsPage;

