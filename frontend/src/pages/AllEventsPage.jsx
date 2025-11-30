import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Card, Button, Select, Input, Modal, StarRating } from '../components/ui';
import { eventAPI, registrationAPI, ratingAPI, bazaarAPI, workshopAPI, gymSessionAPI } from '../services/api';
import { Icons } from '../utils/icons';
import './AllEventsPage.css';

const AllEventsPage = () => {
  const navigate = useNavigate();
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');

  // Get user role to determine if registration is allowed
  const userRole = localStorage.getItem('userRole');
  const canRegister = ['student', 'staff', 'ta', 'professor'].includes(userRole);
  const canDelete = ['event_office', 'admin'].includes(userRole);
  const canEdit = ['event_office', 'admin'].includes(userRole);
  
  // Modal state for event registration
  const [selectedEvent, setSelectedEvent] = useState(null);
  const [showRegistrationModal, setShowRegistrationModal] = useState(false);
  const [registrationFormData, setRegistrationFormData] = useState({
    name: '',
    email: '',
    idNumber: ''
  });
  const [registrationErrors, setRegistrationErrors] = useState({});
  const [registering, setRegistering] = useState(false);
  const [registrationMessage, setRegistrationMessage] = useState({ type: '', text: '' });

  // Rating state
  const [eventRatings, setEventRatings] = useState({}); // { eventId: { averageRating, totalRatings, ratings: [] } }
  const [userRatings, setUserRatings] = useState({}); // { eventId: { rating, comment, canRate } }
  const [selectedRatingEvent, setSelectedRatingEvent] = useState(null);
  const [showRatingModal, setShowRatingModal] = useState(false);
  const [ratingFormData, setRatingFormData] = useState({ rating: 0, comment: '' });
  const [submittingRating, setSubmittingRating] = useState(false);
  const [ratingMessage, setRatingMessage] = useState({ type: '', text: '' });

  // Delete state
  const [selectedDeleteEvent, setSelectedDeleteEvent] = useState(null);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteMessage, setDeleteMessage] = useState({ type: '', text: '' });

  // Edit state (for bazaars)
  const [selectedEditBazaar, setSelectedEditBazaar] = useState(null);
  const [showEditModal, setShowEditModal] = useState(false);
  const [editFormData, setEditFormData] = useState({
    name: '',
    startDate: '',
    endDate: '',
    location: '',
    description: '',
    registrationDeadline: ''
  });
  const [editErrors, setEditErrors] = useState({});
  const [updating, setUpdating] = useState(false);
  const [editMessage, setEditMessage] = useState({ type: '', text: '' });

  useEffect(() => {
    fetchEvents();
    // Debug: Log user role and registration permission
    console.log('AllEventsPage - User Role:', userRole, 'Can Register:', canRegister);
    
    // Pre-fill form with user data from localStorage
    const userData = localStorage.getItem('userData');
    if (userData) {
      try {
        const user = JSON.parse(userData);
        setRegistrationFormData({
          name: `${user.firstName || ''} ${user.lastName || ''}`.trim() || '',
          email: user.email || '',
          idNumber: user.idNumber || ''
        });
      } catch (e) {
        console.error('Error parsing user data:', e);
      }
    }
  }, [userRole, canRegister]);

  // Fetch ratings for all events when events are loaded
  useEffect(() => {
    if (events.length > 0 && canRegister) {
      fetchAllRatings();
    }
  }, [events, canRegister]);

  const fetchAllRatings = async () => {
    // Fetch all event ratings
    const ratingsPromises = events.map(async (event) => {
      try {
        const ratingsResponse = await ratingAPI.getEventRatings(event.type, event.id);
        if (ratingsResponse.success) {
          return {
            eventId: event.id,
            ratings: {
              averageRating: ratingsResponse.averageRating,
              totalRatings: ratingsResponse.totalRatings
            }
          };
        }
      } catch (err) {
        console.error(`Error fetching ratings for event ${event.id}:`, err);
      }
      return null;
    });

    const ratingsResults = await Promise.all(ratingsPromises);
    const ratingsMap = {};
    ratingsResults.forEach(result => {
      if (result) {
        ratingsMap[result.eventId] = result.ratings;
      }
    });
    setEventRatings(ratingsMap);

    // Fetch user's own ratings and eligibility
    if (canRegister) {
      const userRatingsPromises = events.map(async (event) => {
        try {
          const [userRatingResponse, eligibilityResponse] = await Promise.all([
            ratingAPI.getUserRating(event.type, event.id),
            ratingAPI.checkRatingEligibility(event.type, event.id)
          ]);
          
          return {
            eventId: event.id,
            userRating: {
              rating: userRatingResponse.success && userRatingResponse.rating ? userRatingResponse.rating.rating : 0,
              comment: userRatingResponse.success && userRatingResponse.rating ? userRatingResponse.rating.comment : '',
              canRate: eligibilityResponse.success ? eligibilityResponse.canRate : false,
              reason: eligibilityResponse.success ? eligibilityResponse.reason : ''
            }
          };
        } catch (err) {
          console.error(`Error fetching user rating/eligibility for event ${event.id}:`, err);
          return null;
        }
      });

      const userRatingsResults = await Promise.all(userRatingsPromises);
      const userRatingsMap = {};
      userRatingsResults.forEach(result => {
        if (result) {
          userRatingsMap[result.eventId] = result.userRating;
        }
      });
      setUserRatings(userRatingsMap);
    }
  };

  const fetchEvents = async () => {
    try {
      setLoading(true);
      setError('');
      console.log('Fetching events...');
      const response = await eventAPI.getAllEvents();
      console.log('Events response:', response);
      if (response && response.events) {
        setEvents(response.events);
      } else if (response && Array.isArray(response)) {
        // Handle case where response is directly an array
        setEvents(response);
      } else {
        setEvents([]);
        setError('Invalid response format from server');
      }
    } catch (err) {
      console.error('Error fetching events:', err);
      setError(err.message || 'Failed to fetch events');
      setEvents([]); // Set empty array on error
    } finally {
      setLoading(false);
    }
  };

  const getEventTypeLabel = (type) => {
    const typeMap = {
      'bazaar': 'Bazaar',
      'trip': 'Trip',
      'conference': 'Conference',
      'workshop': 'Workshop',
      'gymSession': 'Gym Session'
    };
    return typeMap[type] || type;
  };

  const getEventTypeIcon = (type) => {
    const iconMap = {
      'bazaar': Icons.bazaar,
      'trip': Icons.trip,
      'conference': Icons.conference,
      'workshop': Icons.workshop,
      'gymSession': Icons.gym
    };
    return iconMap[type] || Icons.calendar;
  };

  const getStatusBadge = (status) => {
    const statusMap = {
      'upcoming': { label: 'Upcoming', class: 'status-upcoming' },
      'ongoing': { label: 'Ongoing', class: 'status-ongoing' },
      'approved': { label: 'Approved', class: 'status-approved' },
      'published': { label: 'Published', class: 'status-approved' },
      'pending': { label: 'Pending', class: 'status-pending' },
      'completed': { label: 'Completed', class: 'status-completed' },
      'cancelled': { label: 'Cancelled', class: 'status-cancelled' },
      'archived': { label: 'Archived', class: 'status-completed' },
      'rejected': { label: 'Rejected', class: 'status-cancelled' }
    };
    const statusInfo = statusMap[status] || { label: status, class: 'status-default' };
    return <span className={`status-badge ${statusInfo.class}`}>{statusInfo.label}</span>;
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

  const formatDateForInput = (dateString) => {
    if (!dateString) return '';
    const date = new Date(dateString);
    // Format as YYYY-MM-DDTHH:mm for datetime-local input
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    const hours = String(date.getHours()).padStart(2, '0');
    const minutes = String(date.getMinutes()).padStart(2, '0');
    return `${year}-${month}-${day}T${hours}:${minutes}`;
  };

  // Check if a bazaar can be edited (hasn't started yet)
  const canEditBazaar = (event) => {
    if (event.type !== 'bazaar') return false;
    const now = new Date();
    const startDate = new Date(event.startDate);
    return startDate > now;
  };

  const formatDateOnly = (dateString) => {
    if (!dateString) return 'N/A';
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
  };

  const handleOpenRegistrationModal = (event) => {
    setSelectedEvent(event);
    setRegistrationFormData({
      name: registrationFormData.name || '',
      email: registrationFormData.email || '',
      idNumber: registrationFormData.idNumber || ''
    });
    setRegistrationErrors({});
    setRegistrationMessage({ type: '', text: '' });
    setShowRegistrationModal(true);
  };

  const handleCloseRegistrationModal = () => {
    setShowRegistrationModal(false);
    setSelectedEvent(null);
    setRegistrationErrors({});
    setRegistrationMessage({ type: '', text: '' });
  };

  const handleRegistrationChange = (e) => {
    const { name, value } = e.target;
    setRegistrationFormData(prev => ({
      ...prev,
      [name]: value
    }));
    if (registrationErrors[name]) {
      setRegistrationErrors(prev => ({
        ...prev,
        [name]: ''
      }));
    }
    if (registrationMessage.text) {
      setRegistrationMessage({ type: '', text: '' });
    }
  };

  const validateRegistrationForm = () => {
    const newErrors = {};

    if (!registrationFormData.name.trim()) {
      newErrors.name = 'Name is required';
    }

    if (!registrationFormData.email.trim()) {
      newErrors.email = 'Email is required';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(registrationFormData.email)) {
      newErrors.email = 'Please enter a valid email address';
    }

    if (!registrationFormData.idNumber.trim()) {
      newErrors.idNumber = 'Student/Staff ID is required';
    }

    setRegistrationErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleOpenRatingModal = async (event) => {
    setSelectedRatingEvent(event);
    
    // Check if user can rate
    try {
      const eligibilityResponse = await ratingAPI.checkRatingEligibility(event.type, event.id);
      if (!eligibilityResponse.canRate) {
        setRatingMessage({
          type: 'error',
          text: eligibilityResponse.reason || 'You cannot rate this event'
        });
        // Still open modal to show the error message
        setShowRatingModal(true);
        return;
      }

      // Get user's existing rating if any
      const userRatingResponse = await ratingAPI.getUserRating(event.type, event.id);
      if (userRatingResponse.success && userRatingResponse.rating) {
        setRatingFormData({
          rating: userRatingResponse.rating.rating,
          comment: userRatingResponse.rating.comment || ''
        });
      } else {
        setRatingFormData({ rating: 0, comment: '' });
      }

      setRatingMessage({ type: '', text: '' });
      setShowRatingModal(true);
    } catch (err) {
      console.error('Error checking rating eligibility:', err);
      setRatingMessage({
        type: 'error',
        text: err.message || 'Error checking rating eligibility'
      });
      setShowRatingModal(true);
    }
  };

  const handleCloseRatingModal = () => {
    setShowRatingModal(false);
    setSelectedRatingEvent(null);
    setRatingFormData({ rating: 0, comment: '' });
    setRatingMessage({ type: '', text: '' });
  };

  const handleRatingChange = (rating) => {
    setRatingFormData(prev => ({ ...prev, rating }));
  };

  const handleCommentChange = (e) => {
    setRatingFormData(prev => ({ ...prev, comment: e.target.value }));
    if (ratingMessage.text) {
      setRatingMessage({ type: '', text: '' });
    }
  };

  const handleSubmitRating = async (e) => {
    e.preventDefault();

    // Allow submission with just a comment (rating is optional)
    if (ratingFormData.rating === 0 && !ratingFormData.comment.trim()) {
      setRatingMessage({ type: 'error', text: 'Please provide a rating or a comment' });
      return;
    }

    // If rating is 0 but comment exists, set a default rating of 3 (neutral)
    const ratingToSubmit = ratingFormData.rating === 0 ? 3 : ratingFormData.rating;

    setSubmittingRating(true);
    setRatingMessage({ type: '', text: '' });

    try {
      const response = await ratingAPI.submitRating(
        selectedRatingEvent.type,
        selectedRatingEvent.id,
        {
          rating: ratingToSubmit,
          comment: ratingFormData.comment.trim()
        }
      );

      setRatingMessage({
        type: 'success',
        text: response.message || (ratingFormData.rating === 0 ? 'Comment submitted successfully!' : 'Rating and comment submitted successfully!')
      });

      // Refresh ratings
      await fetchAllRatings();

      // Close modal after 2 seconds
      setTimeout(() => {
        handleCloseRatingModal();
      }, 2000);

    } catch (error) {
      console.error('Error submitting rating/comment:', error);
      setRatingMessage({
        type: 'error',
        text: error.message || 'Failed to submit. Please try again.'
      });
    } finally {
      setSubmittingRating(false);
    }
  };

  const handleSubmitRegistration = async (e) => {
    e.preventDefault();

    if (!validateRegistrationForm()) {
      return;
    }

    setRegistering(true);
    setRegistrationMessage({ type: '', text: '' });

    try {
      const response = await registrationAPI.registerForEvent(selectedEvent.type, selectedEvent.id, {
        name: registrationFormData.name.trim(),
        email: registrationFormData.email.trim(),
        idNumber: registrationFormData.idNumber.trim()
      });

      setRegistrationMessage({
        type: 'success',
        text: response.message || 'Successfully registered for the event!'
      });

      // Close modal and refresh events after 2 seconds
      setTimeout(() => {
        handleCloseRegistrationModal();
        fetchEvents(); // Refresh the events list
      }, 2000);

    } catch (error) {
      console.error('Error registering for event:', error);
      setRegistrationMessage({
        type: 'error',
        text: error.message || 'Failed to register for the event. Please try again.'
      });
    } finally {
      setRegistering(false);
    }
  };

  // Edit bazaar handlers
  const handleOpenEditModal = (event) => {
    if (event.type !== 'bazaar') return;
    
    setSelectedEditBazaar(event);
    setEditFormData({
      name: event.name || '',
      startDate: formatDateForInput(event.startDate),
      endDate: formatDateForInput(event.endDate),
      location: event.location || '',
      description: event.description || '',
      registrationDeadline: formatDateForInput(event.registrationDeadline)
    });
    setEditErrors({});
    setEditMessage({ type: '', text: '' });
    setShowEditModal(true);
  };

  const handleCloseEditModal = () => {
    setShowEditModal(false);
    setSelectedEditBazaar(null);
    setEditFormData({
      name: '',
      startDate: '',
      endDate: '',
      location: '',
      description: '',
      registrationDeadline: ''
    });
    setEditErrors({});
    setEditMessage({ type: '', text: '' });
  };

  const handleEditFormChange = (e) => {
    const { name, value } = e.target;
    setEditFormData(prev => ({ ...prev, [name]: value }));
    if (editErrors[name]) {
      setEditErrors(prev => ({ ...prev, [name]: '' }));
    }
    setEditMessage({ type: '', text: '' });
  };

  const validateEditForm = () => {
    const errors = {};
    if (!editFormData.name.trim()) {
      errors.name = 'Name is required';
    }
    if (!editFormData.startDate) {
      errors.startDate = 'Start date is required';
    }
    if (!editFormData.endDate) {
      errors.endDate = 'End date is required';
    }
    if (!editFormData.location.trim()) {
      errors.location = 'Location is required';
    }
    if (!editFormData.description.trim()) {
      errors.description = 'Description is required';
    }
    if (!editFormData.registrationDeadline) {
      errors.registrationDeadline = 'Registration deadline is required';
    }

    // Validate date logic
    if (editFormData.startDate && editFormData.endDate) {
      const start = new Date(editFormData.startDate);
      const end = new Date(editFormData.endDate);
      if (end <= start) {
        errors.endDate = 'End date must be after start date';
      }
    }

    if (editFormData.startDate && editFormData.registrationDeadline) {
      const start = new Date(editFormData.startDate);
      const deadline = new Date(editFormData.registrationDeadline);
      if (deadline >= start) {
        errors.registrationDeadline = 'Registration deadline must be before the bazaar start date';
      }
    }

    const now = new Date();
    if (editFormData.registrationDeadline) {
      const deadline = new Date(editFormData.registrationDeadline);
      if (deadline < now) {
        errors.registrationDeadline = 'Registration deadline cannot be in the past';
      }
    }

    setEditErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmitEdit = async (e) => {
    e.preventDefault();
    if (!validateEditForm()) {
      setEditMessage({ type: 'error', text: 'Please correct the errors in the form.' });
      return;
    }
    if (!selectedEditBazaar) return;

    setUpdating(true);
    setEditMessage({ type: '', text: '' });

    try {
      const response = await bazaarAPI.updateBazaar(selectedEditBazaar.id, editFormData);

      setEditMessage({
        type: 'success',
        text: response.message || 'Bazaar updated successfully!'
      });

      // Close modal and refresh events after 2 seconds
      setTimeout(() => {
        handleCloseEditModal();
        fetchEvents();
      }, 2000);

    } catch (error) {
      console.error('Error updating bazaar:', error);
      setEditMessage({
        type: 'error',
        text: error.message || 'Failed to update bazaar. Please try again.'
      });
    } finally {
      setUpdating(false);
    }
  };

  // Filter events based on search term, type, and status
  const filteredEvents = (events || []).filter(event => {
    if (!event || !event.name) return false;
    
    const matchesSearch = event.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         (event.description && event.description.toLowerCase().includes(searchTerm.toLowerCase())) ||
                         (event.location && event.location.toLowerCase().includes(searchTerm.toLowerCase()));
    
    const matchesType = typeFilter === 'all' || event.type === typeFilter;
    const matchesStatus = statusFilter === 'all' || event.status === statusFilter;

    return matchesSearch && matchesType && matchesStatus;
  });

  const renderEventDetails = (event) => {
    if (!event || !event.id) {
      console.warn('Invalid event data:', event);
      return null;
    }
    
    const EventIcon = getEventTypeIcon(event.type);
    
    // Debug: Check if button should show for this event
    const isWorkshopOrTrip = event.type === 'workshop' || event.type === 'trip';
    const shouldShowButton = isWorkshopOrTrip && canRegister;
    if (isWorkshopOrTrip) {
      console.log('Event registration check:', {
        eventType: event.type,
        eventName: event.name,
        canRegister,
        userRole,
        shouldShowButton
      });
    }

    return (
      <Card key={event.id} variant="default" padding="lg" className="event-card" data-event-id={event.id}>
        <div className="event-header">
          <div className="event-icon-wrapper">
            <EventIcon size={32} />
          </div>
          <div className="event-title-section">
            <h3 className="event-name">{event.name}</h3>
            <div className="event-meta">
              <span className="event-type">{getEventTypeLabel(event.type)}</span>
              {getStatusBadge(event.status)}
            </div>
          </div>
        </div>

        <div className="event-content">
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

            {event.registrationDeadline && (
              <div className="event-detail">
                <strong>Registration Deadline:</strong>
                <span>{formatDate(event.registrationDeadline)}</span>
              </div>
            )}

            {event.type === 'gymSession' && event.time && (
              <div className="event-detail">
                <strong>Time:</strong>
                <span>{event.time}</span>
              </div>
            )}

            {event.type === 'gymSession' && event.duration && (
              <div className="event-detail">
                <strong>Duration:</strong>
                <span>{event.duration} minutes</span>
              </div>
            )}

            {event.type === 'gymSession' && event.sessionType && (
              <div className="event-detail">
                <strong>Session Type:</strong>
                <span>{event.sessionType
                  .replace(/([A-Z])/g, ' $1')
                  .replace(/^./, str => str.toUpperCase())
                  .trim()}</span>
              </div>
            )}

            {event.type === 'gymSession' && event.maxParticipants && (
              <div className="event-detail">
                <strong>Max Participants:</strong>
                <span>{event.maxParticipants}</span>
              </div>
            )}

            {event.type === 'gymSession' && event.registeredCount !== undefined && event.maxParticipants && (
              <div className="event-detail">
                <strong>Registered:</strong>
                <span>{event.registeredCount} / {event.maxParticipants}</span>
              </div>
            )}

            {event.price !== undefined && (
              <div className="event-detail">
                <strong>Price:</strong>
                <span>${event.price.toFixed(2)}</span>
              </div>
            )}

            {event.capacity !== undefined && (
              <div className="event-detail">
                <strong>Capacity:</strong>
                <span>{event.registeredCount || 0} / {event.capacity}</span>
              </div>
            )}

            {event.requiredBudget !== undefined && (
              <div className="event-detail">
                <strong>Required Budget:</strong>
                <span>${event.requiredBudget.toFixed(2)}</span>
              </div>
            )}

            {event.fundingSource && (
              <div className="event-detail">
                <strong>Funding Source:</strong>
                <span>{event.fundingSource === 'GUC' ? 'GUC' : 'External'}</span>
              </div>
            )}

            {event.facultyResponsible && (
              <div className="event-detail">
                <strong>Faculty Responsible:</strong>
                <span>{event.facultyResponsible}</span>
              </div>
            )}

            {event.participatingProfessors && event.participatingProfessors.length > 0 && (
              <div className="event-detail full-width">
                <strong>Participating Professors:</strong>
                <span>{event.participatingProfessors.join(', ')}</span>
              </div>
            )}

            {event.websiteLink && (
              <div className="event-detail full-width">
                <strong>Website:</strong>
                <a href={event.websiteLink} target="_blank" rel="noopener noreferrer" className="event-link">
                  {event.websiteLink}
                </a>
              </div>
            )}
          </div>

          {event.fullAgenda && (
            <div className="event-field">
              <strong>Full Agenda:</strong>
              <p className="event-agenda">{event.fullAgenda}</p>
            </div>
          )}

          {event.extraRequiredResources && (
            <div className="event-field">
              <strong>Extra Required Resources:</strong>
              <p>{event.extraRequiredResources}</p>
            </div>
          )}

          {event.type === 'bazaar' && event.vendors && event.vendors.length > 0 && (
            <div className="event-field">
              <strong>Participating Vendors:</strong>
              <div className="vendors-list">
                {event.vendors.map((vendor, index) => (
                  <div key={index} className="vendor-item">
                    {vendor.companyName || vendor.name}
                  </div>
                ))}
              </div>
            </div>
          )}

          {event.type === 'bazaar' && (!event.vendors || event.vendors.length === 0) && (
            <div className="event-field">
              <strong>Participating Vendors:</strong>
              <p className="text-muted">No vendors registered yet</p>
            </div>
          )}

          {/* Ratings Display */}
          <div className="event-ratings">
            {eventRatings[event.id] && eventRatings[event.id].totalRatings > 0 ? (
              <div className="event-rating-summary">
                <StarRating 
                  rating={eventRatings[event.id].averageRating} 
                  readonly 
                  showLabel 
                  size={18}
                />
                <span className="rating-count">
                  ({eventRatings[event.id].totalRatings} {eventRatings[event.id].totalRatings === 1 ? 'rating' : 'ratings'})
                </span>
              </div>
            ) : (
              <div className="event-rating-summary">
                <span className="rating-label-text">Not rated</span>
                <StarRating 
                  rating={0} 
                  readonly 
                  size={18}
                />
                <span className="rating-count">(0 ratings)</span>
              </div>
            )}
          </div>

          {/* Rate button - only for students, staff, TA, professors who can rate */}
          {canRegister && userRatings[event.id] && userRatings[event.id].canRate && (
            <div className="event-actions">
              <Button
                variant="secondary"
                onClick={() => handleOpenRatingModal(event)}
                fullWidth
              >
                <Icons.star size={16} style={{ marginRight: '0.5rem' }} />
                {userRatings[event.id].rating > 0 ? 'Update Rating' : 'Rate'}
              </Button>
            </div>
          )}

          {/* Registration button for workshops and trips - only for students, staff, TA, and professors */}
          {shouldShowButton && (
            <div className="event-actions" style={{ display: 'block', visibility: 'visible', opacity: 1 }}>
              <Button
                variant="primary"
                onClick={() => handleOpenRegistrationModal(event)}
                fullWidth
                style={{ display: 'block', width: '100%', visibility: 'visible', opacity: 1 }}
              >
                <Icons.ticket size={16} style={{ marginRight: '0.5rem' }} />
                Register for {event.type === 'workshop' ? 'Workshop' : 'Trip'}
              </Button>
            </div>
          )}

          {/* Edit button for bazaars that haven't started */}
          {canEdit && event.type === 'bazaar' && canEditBazaar(event) && (
            <div className="event-actions">
              <Button
                variant="secondary"
                onClick={() => handleOpenEditModal(event)}
                fullWidth
              >
                <Icons.edit size={16} style={{ marginRight: '0.5rem' }} />
                Edit Bazaar
              </Button>
            </div>
          )}

          {/* Delete button for Event Office/Admin */}
          {canDelete && (
            <div className="event-actions">
              <Button
                variant="danger"
                onClick={() => {
                  setSelectedDeleteEvent(event);
                  setShowDeleteModal(true);
                }}
                fullWidth
              >
                <Icons.delete size={16} style={{ marginRight: '0.5rem' }} />
                Delete Event
              </Button>
            </div>
          )}
        </div>
      </Card>
    );
  };

  const handleDeleteEvent = async () => {
    if (!selectedDeleteEvent) return;

    try {
      setDeleting(true);
      setDeleteMessage({ type: '', text: '' });

      let response;
      switch (selectedDeleteEvent.type) {
        case 'bazaar':
          response = await bazaarAPI.deleteBazaar(selectedDeleteEvent.id);
          break;
        case 'trip':
          response = await bazaarAPI.deleteTrip(selectedDeleteEvent.id);
          break;
        case 'conference':
          response = await bazaarAPI.deleteConference(selectedDeleteEvent.id);
          break;
        case 'workshop':
          response = await workshopAPI.deleteWorkshop(selectedDeleteEvent.id);
          break;
        case 'gymSession':
          response = await gymSessionAPI.deleteGymSession(selectedDeleteEvent.id);
          break;
        default:
          throw new Error('Unknown event type');
      }

      if (response.success) {
        setDeleteMessage({ type: 'success', text: response.message || 'Event deleted successfully' });
        setShowDeleteModal(false);
        setSelectedDeleteEvent(null);
        // Refresh events after 1 second
        setTimeout(() => {
          fetchEvents();
        }, 1000);
      }
    } catch (err) {
      console.error('Error deleting event:', err);
      setDeleteMessage({
        type: 'error',
        text: err.message || 'Failed to delete event. Please try again.'
      });
    } finally {
      setDeleting(false);
    }
  };

  if (loading) {
    return (
      <div className="all-events-page">
        <div className="loading-state">
          <p>Loading events...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="all-events-page">
        <div className="error-state">
          <p>{error}</p>
          <Button onClick={fetchEvents} variant="primary">Retry</Button>
        </div>
      </div>
    );
  }

  return (
    <div className="all-events-page">
      <div className="page-header">
        <h1>All Events</h1>
        <p>Browse and discover all events - past, ongoing, and upcoming</p>
      </div>

      <div className="filters-section">
        <div className="filter-group">
          <Input
            type="text"
            placeholder="Search events..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="search-input"
          />
        </div>
        <div className="filter-group">
          <Select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            options={[
              { value: 'all', label: 'All Types' },
              { value: 'bazaar', label: 'Bazaars' },
              { value: 'trip', label: 'Trips' },
              { value: 'conference', label: 'Conferences' },
              { value: 'workshop', label: 'Workshops' },
              { value: 'gymSession', label: 'Gym Sessions' }
            ]}
          />
        </div>
        <div className="filter-group">
          <Select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            options={[
              { value: 'all', label: 'All Statuses' },
              { value: 'upcoming', label: 'Upcoming' },
              { value: 'ongoing', label: 'Ongoing' },
              { value: 'approved', label: 'Approved' },
              { value: 'published', label: 'Published' },
              { value: 'pending', label: 'Pending' },
              { value: 'archived', label: 'Archived' }
            ]}
          />
        </div>
      </div>

      <div className="events-stats">
        <p>Showing {filteredEvents.length} of {events?.length || 0} events</p>
      </div>

      {filteredEvents.length === 0 ? (
        <div className="empty-state">
          <Icons.calendar size={64} />
          <p>{events.length === 0 ? 'No events available' : 'No events found matching your criteria'}</p>
        </div>
      ) : (
        <div className="events-grid">
          {filteredEvents.map(event => renderEventDetails(event)).filter(Boolean)}
        </div>
      )}

      {/* Registration Modal */}
      {selectedEvent && (
        <Modal
          isOpen={showRegistrationModal}
          onClose={handleCloseRegistrationModal}
          title={`Register for ${selectedEvent.type === 'workshop' ? 'Workshop' : 'Trip'}`}
          description={selectedEvent.name}
          size="md"
          closeOnOverlay={!registering}
        >
          <div className="event-registration-modal">
            <div className="event-summary-modal">
              <div className="event-summary-item">
                <strong>Location:</strong>
                <span>{selectedEvent.location || 'N/A'}</span>
              </div>
              <div className="event-summary-item">
                <strong>Start Date:</strong>
                <span>{formatDate(selectedEvent.startDate)}</span>
              </div>
              <div className="event-summary-item">
                <strong>End Date:</strong>
                <span>{formatDate(selectedEvent.endDate)}</span>
              </div>
              {selectedEvent.price !== undefined && (
                <div className="event-summary-item">
                  <strong>Price:</strong>
                  <span>${selectedEvent.price.toFixed(2)}</span>
                </div>
              )}
              {selectedEvent.capacity !== undefined && (
                <div className="event-summary-item">
                  <strong>Capacity:</strong>
                  <span>{selectedEvent.registeredCount || 0} / {selectedEvent.capacity}</span>
                </div>
              )}
              {selectedEvent.registrationDeadline && (
                <div className="event-summary-item">
                  <strong>Registration Deadline:</strong>
                  <span>{formatDate(selectedEvent.registrationDeadline)}</span>
                </div>
              )}
            </div>

            <form onSubmit={handleSubmitRegistration} className="registration-form-modal">
              <Input
                label="Full Name"
                name="name"
                value={registrationFormData.name}
                onChange={handleRegistrationChange}
                error={registrationErrors.name}
                placeholder="Enter your full name"
                required
              />

              <Input
                label="Email"
                name="email"
                type="email"
                value={registrationFormData.email}
                onChange={handleRegistrationChange}
                error={registrationErrors.email}
                placeholder="Enter your email address"
                required
              />

              <Input
                label="Student/Staff ID"
                name="idNumber"
                value={registrationFormData.idNumber}
                onChange={handleRegistrationChange}
                error={registrationErrors.idNumber}
                placeholder="Enter your student or staff ID"
                required
              />

              {registrationMessage.text && (
                <div className={`form-message form-message-${registrationMessage.type}`}>
                  {registrationMessage.text}
                </div>
              )}

              <Modal.Footer>
                <Button
                  type="button"
                  variant="secondary"
                  onClick={handleCloseRegistrationModal}
                  disabled={registering}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  variant="primary"
                  loading={registering}
                  disabled={registering}
                >
                  Register for {selectedEvent.type === 'workshop' ? 'Workshop' : 'Trip'}
                </Button>
              </Modal.Footer>
            </form>
          </div>
        </Modal>
      )}

      {/* Rating Modal */}
      {selectedRatingEvent && (
        <Modal
          isOpen={showRatingModal}
          onClose={handleCloseRatingModal}
          title="Rate & Comment on This Event"
          description={selectedRatingEvent.name}
          size="md"
          closeOnOverlay={!submittingRating}
        >
          <form onSubmit={handleSubmitRating} className="rating-form-modal">
            <div className="rating-form-section">
              <label className="rating-label">Your Rating (Optional)</label>
              <div className="rating-stars-container">
                <StarRating
                  rating={ratingFormData.rating}
                  onRatingChange={handleRatingChange}
                  size={40}
                  showLabel
                />
              </div>
              {ratingFormData.rating > 0 && (
                <p className="rating-selected-text">
                  You selected {ratingFormData.rating} {ratingFormData.rating === 1 ? 'star' : 'stars'}
                </p>
              )}
              <p className="rating-help-text">
                You can provide a rating, a comment, or both
              </p>
            </div>

            <div className="rating-form-section">
              <label className="rating-label">Your Comment (Optional)</label>
              <textarea
                name="comment"
                value={ratingFormData.comment}
                onChange={handleCommentChange}
                placeholder="Share your experience with this event..."
                rows={4}
                maxLength={500}
                className="rating-comment-input"
              />
              <span className="rating-comment-hint">
                {ratingFormData.comment.length} / 500 characters
              </span>
            </div>

            {ratingMessage.text && (
              <div className={`form-message form-message-${ratingMessage.type}`}>
                {ratingMessage.text}
              </div>
            )}

            <Modal.Footer>
              <Button
                type="button"
                variant="secondary"
                onClick={handleCloseRatingModal}
                disabled={submittingRating}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                variant="primary"
                loading={submittingRating}
                disabled={submittingRating || (ratingFormData.rating === 0 && !ratingFormData.comment.trim())}
              >
                {userRatings[selectedRatingEvent.id]?.rating > 0 
                  ? 'Update Rating/Comment' 
                  : ratingFormData.rating > 0 && ratingFormData.comment.trim()
                    ? 'Submit Rating & Comment'
                    : ratingFormData.rating > 0
                      ? 'Submit Rating'
                      : 'Submit Comment'}
              </Button>
            </Modal.Footer>
          </form>
        </Modal>
      )}

      {/* Delete Confirmation Modal */}
      <Modal
        isOpen={showDeleteModal}
        onClose={() => {
          setShowDeleteModal(false);
          setSelectedDeleteEvent(null);
          setDeleteMessage({ type: '', text: '' });
        }}
        title="Delete Event"
        description="Are you sure you want to delete this event?"
        size="sm"
        closeOnOverlay={!deleting}
      >
        {selectedDeleteEvent && (
          <div className="delete-confirmation-content">
            {deleteMessage.text && (
              <div className={`message message-${deleteMessage.type}`}>
                {deleteMessage.type === 'success' ? <Icons.success size={20} /> : <Icons.error size={20} />}
                <span>{deleteMessage.text}</span>
              </div>
            )}
            <div className="delete-warning">
              <Icons.warning size={32} />
              <p>This action cannot be undone. The event will be permanently deleted.</p>
              <p><strong>Note:</strong> Events with registrations cannot be deleted.</p>
            </div>
            <div className="event-to-delete-info">
              <p><strong>Event Name:</strong> {selectedDeleteEvent.name}</p>
              <p><strong>Type:</strong> {getEventTypeLabel(selectedDeleteEvent.type)}</p>
              <p><strong>Start Date:</strong> {formatDate(selectedDeleteEvent.startDate)}</p>
            </div>
            <Modal.Footer>
              <Button
                variant="secondary"
                onClick={() => {
                  setShowDeleteModal(false);
                  setSelectedDeleteEvent(null);
                  setDeleteMessage({ type: '', text: '' });
                }}
                disabled={deleting}
              >
                Cancel
              </Button>
              <Button
                variant="danger"
                onClick={handleDeleteEvent}
                loading={deleting}
                disabled={deleting}
              >
                {deleting ? 'Deleting...' : 'Delete Event'}
              </Button>
            </Modal.Footer>
          </div>
        )}

        {/* Edit Bazaar Modal */}
        {selectedEditBazaar && (
          <Modal
            isOpen={showEditModal}
            onClose={handleCloseEditModal}
            title="Edit Bazaar"
            description={`Edit details for ${selectedEditBazaar.name}`}
            size="lg"
            closeOnOverlay={!updating}
          >
            <form onSubmit={handleSubmitEdit} className="edit-bazaar-form">
              <Input
                label="Bazaar Name"
                name="name"
                value={editFormData.name}
                onChange={handleEditFormChange}
                placeholder="Enter bazaar name"
                error={editErrors.name}
                required
              />

              <div className="form-row">
                <Input
                  label="Start Date & Time"
                  name="startDate"
                  type="datetime-local"
                  value={editFormData.startDate}
                  onChange={handleEditFormChange}
                  error={editErrors.startDate}
                  required
                />
                <Input
                  label="End Date & Time"
                  name="endDate"
                  type="datetime-local"
                  value={editFormData.endDate}
                  onChange={handleEditFormChange}
                  error={editErrors.endDate}
                  required
                />
              </div>

              <Input
                label="Location"
                name="location"
                value={editFormData.location}
                onChange={handleEditFormChange}
                placeholder="Enter location"
                error={editErrors.location}
                required
              />

              <div className="form-field">
                <label htmlFor="description" className="input-label">
                  Description <span className="required">*</span>
                </label>
                <textarea
                  id="description"
                  name="description"
                  value={editFormData.description}
                  onChange={handleEditFormChange}
                  placeholder="Enter bazaar description"
                  rows={4}
                  className={`input ${editErrors.description ? 'input-error' : ''}`}
                  required
                />
                {editErrors.description && (
                  <span className="error-message">{editErrors.description}</span>
                )}
              </div>

              <Input
                label="Registration Deadline"
                name="registrationDeadline"
                type="datetime-local"
                value={editFormData.registrationDeadline}
                onChange={handleEditFormChange}
                error={editErrors.registrationDeadline}
                required
              />

              {editMessage.text && (
                <div className={`form-message form-message-${editMessage.type}`}>
                  {editMessage.text}
                </div>
              )}

              <Modal.Footer>
                <Button
                  type="button"
                  variant="secondary"
                  onClick={handleCloseEditModal}
                  disabled={updating}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  variant="primary"
                  loading={updating}
                  disabled={updating}
                >
                  {updating ? 'Updating...' : 'Update Bazaar'}
                </Button>
              </Modal.Footer>
            </form>
          </Modal>
        )}
      </Modal>
    </div>
  );
};

export default AllEventsPage;

