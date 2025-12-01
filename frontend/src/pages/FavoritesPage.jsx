import React, { useState, useEffect } from 'react';
import { Card, Button } from '../components/ui';
import { favoriteAPI, eventAPI } from '../services/api';
import { Icons } from '../utils/icons';
import './FavoritesPage.css';

const FavoritesPage = () => {
  const [favorites, setFavorites] = useState([]);
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    fetchFavorites();
  }, []);

  const fetchFavorites = async () => {
    try {
      setLoading(true);
      setError('');
      
      // Fetch user's favorites list
      const favoritesResponse = await favoriteAPI.getFavorites();
      
      if (favoritesResponse.success) {
        const favoritesList = favoritesResponse.favorites || [];
        setFavorites(favoritesList);

        // Fetch event details for each favorite
        if (favoritesList.length > 0) {
          await fetchEventDetails(favoritesList);
        } else {
          setEvents([]);
        }
      } else {
        setError(favoritesResponse.message || 'Failed to fetch favorites');
      }
    } catch (err) {
      console.error('Error fetching favorites:', err);
      setError(err.message || 'Failed to fetch favorites');
    } finally {
      setLoading(false);
    }
  };

  const fetchEventDetails = async (favoritesList) => {
    try {
      // Fetch all events
      const allEventsResponse = await eventAPI.getAllEvents();
      
      if (allEventsResponse.success) {
        const allEvents = allEventsResponse.events || [];
        
        // Match favorites with events
        const favoriteEvents = favoritesList.map(fav => {
          const event = allEvents.find(e => 
            e.id === fav.eventId && e.type === fav.eventType
          );
          return event ? { ...event, addedAt: fav.addedAt } : null;
        }).filter(event => event !== null); // Remove events that no longer exist

        setEvents(favoriteEvents);
      } else {
        setError('Failed to fetch event details');
      }
    } catch (err) {
      console.error('Error fetching event details:', err);
      setError('Failed to fetch event details');
    }
  };

  const handleRemoveFavorite = async (event) => {
    try {
      const response = await favoriteAPI.removeFromFavorites(event.id, event.type);
      
      if (response.success) {
        // Remove from local state
        setEvents(prev => prev.filter(e => e.id !== event.id));
        setFavorites(prev => prev.filter(f => 
          !(f.eventId === event.id && f.eventType === event.type)
        ));
      } else {
        alert(response.message || 'Failed to remove from favorites');
      }
    } catch (err) {
      console.error('Error removing favorite:', err);
      alert(err.message || 'Failed to remove from favorites');
    }
  };

  const getEventTypeIcon = (type) => {
    const iconMap = {
      bazaar: Icons.bazaar,
      trip: Icons.trip,
      workshop: Icons.workshop,
      conference: Icons.conference,
      gymSession: Icons.gym
    };
    return iconMap[type] || Icons.calendar;
  };

  const getEventTypeLabel = (type) => {
    const labelMap = {
      bazaar: 'Bazaar',
      trip: 'Trip',
      workshop: 'Workshop',
      conference: 'Conference',
      gymSession: 'Gym Session'
    };
    return labelMap[type] || type;
  };

  const formatDate = (dateString) => {
    if (!dateString) return 'N/A';
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  if (loading) {
    return (
      <div className="favorites-page">
      <div className="loading-state">
        <Icons.loading size={48} />
        <p>Loading your favorites...</p>
      </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="favorites-page">
      <div className="error-state">
        <Icons.error size={48} />
        <p>{error}</p>
        <Button onClick={fetchFavorites} variant="primary">Retry</Button>
      </div>
      </div>
    );
  }

  return (
    <div className="favorites-page">
      <div className="page-header">
        <h1>My Favorites</h1>
        <p>View all your favorite events</p>
      </div>

      {events.length === 0 ? (
        <div className="empty-state">
          <Icons.heartEmpty size={64} />
          <p>No favorites yet</p>
          <p className="empty-hint">
            Start adding events to your favorites by clicking the heart icon on any event
          </p>
        </div>
      ) : (
        <div className="favorites-grid">
          {events.map((event) => {
            const EventIcon = getEventTypeIcon(event.type);
            
            return (
              <Card key={`${event.type}-${event.id}`} variant="default" padding="lg" className="favorite-card">
                <div className="favorite-card-header">
                  <div className="event-icon-wrapper">
                    <EventIcon size={32} />
                  </div>
                  <div className="event-title-section">
                    <h3 className="event-name">{event.name}</h3>
                    <div className="event-meta">
                      <span className="event-type">{getEventTypeLabel(event.type)}</span>
                    </div>
                  </div>
                  <button
                    className="remove-favorite-button"
                    onClick={() => handleRemoveFavorite(event)}
                    title="Remove from favorites"
                  >
                    <Icons.heartFilled size={20} style={{ color: '#ef4444' }} />
                  </button>
                </div>

                <div className="favorite-card-content">
                  {event.description && (
                    <div className="event-field">
                      <strong>Description:</strong>
                      <p>{event.description}</p>
                    </div>
                  )}

                  <div className="event-details-grid">
                    <div className="event-detail">
                      <strong>Start Date:</strong>
                      <span>{formatDate(event.startDate)}</span>
                    </div>
                    <div className="event-detail">
                      <strong>End Date:</strong>
                      <span>{formatDate(event.endDate)}</span>
                    </div>

                    {event.location && (
                      <div className="event-detail">
                        <strong>Location:</strong>
                        <span>{event.location}</span>
                      </div>
                    )}

                    {event.price !== undefined && (
                      <div className="event-detail">
                        <strong>Price:</strong>
                        <span>${event.price.toFixed(2)}</span>
                      </div>
                    )}
                  </div>

                  {event.addedAt && (
                    <div className="added-date">
                      <Icons.calendar size={14} />
                      <span>Added to favorites: {formatDate(event.addedAt)}</span>
                    </div>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default FavoritesPage;

