import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Card, Button, Select, Input, Modal, StarRating } from '../components/ui';
import { eventAPI, registrationAPI, ratingAPI, bazaarAPI, workshopAPI, gymSessionAPI, favoriteAPI, archiveAPI, waitlistAPI } from '../services/api';
import WaitlistManagement from '../components/WaitlistManagement';
import RegisteredStudentsManagement from '../components/RegisteredStudentsManagement';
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
  const [professorNameFilter, setProfessorNameFilter] = useState('all');
  const [locationFilter, setLocationFilter] = useState('all');
  const [startDateFilter, setStartDateFilter] = useState('');
  const [endDateFilter, setEndDateFilter] = useState('');
  const [sortBy, setSortBy] = useState('date-asc'); // 'date-asc', 'date-desc', 'name-asc', 'name-desc'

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
  const [showWaitlistOption, setShowWaitlistOption] = useState(false);
  const [loadingWaitlist, setLoadingWaitlist] = useState(false);
  const [waitlistPosition, setWaitlistPosition] = useState(null);

  // Rating state
  const [eventRatings, setEventRatings] = useState({}); // { eventId: { averageRating, totalRatings, ratings: [] } }
  const [allRatingsData, setAllRatingsData] = useState({}); // { eventId: { ratings: [], averageRating, totalRatings } }
  const [userRatings, setUserRatings] = useState({}); // { eventId: { rating, comment, canRate } }
  const [selectedRatingEvent, setSelectedRatingEvent] = useState(null);
  const [showRatingModal, setShowRatingModal] = useState(false);
  const [ratingFormData, setRatingFormData] = useState({ rating: 0, comment: '' });
  const [submittingRating, setSubmittingRating] = useState(false);
  const [ratingMessage, setRatingMessage] = useState({ type: '', text: '' });
  const [expandedRatingsEventId, setExpandedRatingsEventId] = useState(null); // Track which event's ratings are expanded
  const [loadingRatings, setLoadingRatings] = useState({}); // Track loading state for each event
  
  // Favorites state
  const [favorites, setFavorites] = useState({}); // { eventId: true/false }
  const [togglingFavorite, setTogglingFavorite] = useState({}); // Track which event is being toggled

  // Delete state
  const [selectedDeleteEvent, setSelectedDeleteEvent] = useState(null);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteMessage, setDeleteMessage] = useState({ type: '', text: '' });

  // Archive state (event office only)
  const [selectedArchiveEvent, setSelectedArchiveEvent] = useState(null);
  const [showArchiveModal, setShowArchiveModal] = useState(false);
  const [archiving, setArchiving] = useState(false);
  const [archiveMessage, setArchiveMessage] = useState({ type: '', text: '' });

  // Cancel gym session state (event office only)
  const [selectedCancelEvent, setSelectedCancelEvent] = useState(null);
  const [showCancelModal, setShowCancelModal] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [cancelMessage, setCancelMessage] = useState({ type: '', text: '' });

  // Edit state (for bazaars and trips)
  const [selectedEditEvent, setSelectedEditEvent] = useState(null);
  const [showEditModal, setShowEditModal] = useState(false);
  const [editFormData, setEditFormData] = useState({
    name: '',
    startDate: '',
    endDate: '',
    location: '',
    description: '',
    registrationDeadline: '',
    price: '',
    capacity: ''
  });
  const [editErrors, setEditErrors] = useState({});
  const [updating, setUpdating] = useState(false);
  const [editMessage, setEditMessage] = useState({ type: '', text: '' });

  // Waitlist management state (for events/admin)
  const [selectedWaitlistEvent, setSelectedWaitlistEvent] = useState(null);
  const [showWaitlistModal, setShowWaitlistModal] = useState(false);
  
  // Registered students management state (for events/admin)
  const [selectedRegistrationsEvent, setSelectedRegistrationsEvent] = useState(null);
  const [showRegistrationsModal, setShowRegistrationsModal] = useState(false);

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
    if (events.length > 0) {
      fetchAllRatings();
    }
  }, [events]);

  const fetchAllRatings = async () => {
    // Fetch all event ratings (summary only for performance)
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

    // Fetch user's own ratings and eligibility (only for users who can rate)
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

  // Fetch detailed ratings and comments for a specific event
  const fetchEventRatingsDetails = async (event) => {
    const eventKey = event.id;
    
    // If already loaded, just toggle expansion
    if (allRatingsData[eventKey]) {
      setExpandedRatingsEventId(expandedRatingsEventId === eventKey ? null : eventKey);
      return;
    }

    // Otherwise, fetch the data
    setLoadingRatings(prev => ({ ...prev, [eventKey]: true }));
    try {
      const ratingsResponse = await ratingAPI.getEventRatings(event.type, event.id);
      if (ratingsResponse.success) {
        setAllRatingsData(prev => ({
          ...prev,
          [eventKey]: {
            ratings: ratingsResponse.ratings || [],
            averageRating: ratingsResponse.averageRating || 0,
            totalRatings: ratingsResponse.totalRatings || 0
          }
        }));
        setExpandedRatingsEventId(eventKey);
      } else {
        console.error('Failed to fetch ratings:', ratingsResponse.message);
      }
    } catch (err) {
      console.error(`Error fetching detailed ratings for event ${event.id}:`, err);
    } finally {
      setLoadingRatings(prev => ({ ...prev, [eventKey]: false }));
    }
  };

  // Fetch favorite status for all events
  const fetchAllFavorites = async () => {
    if (!canRegister) return;

    const favoritesPromises = events.map(async (event) => {
      try {
        const response = await favoriteAPI.checkFavorite(event.id, event.type);
        if (response.success) {
          return {
            eventId: event.id,
            isFavorite: response.isFavorite
          };
        }
      } catch (err) {
        console.error(`Error checking favorite for event ${event.id}:`, err);
      }
      return null;
    });

    const favoritesResults = await Promise.all(favoritesPromises);
    const favoritesMap = {};
    favoritesResults.forEach(result => {
      if (result) {
        favoritesMap[result.eventId] = result.isFavorite;
      }
    });
    setFavorites(favoritesMap);
  };

  // Toggle favorite status
  const handleToggleFavorite = async (event) => {
    if (!canRegister) return;

    const eventKey = event.id;
    const isCurrentlyFavorite = favorites[eventKey];

    setTogglingFavorite(prev => ({ ...prev, [eventKey]: true }));

    try {
      let response;
      if (isCurrentlyFavorite) {
        response = await favoriteAPI.removeFromFavorites(event.id, event.type);
      } else {
        response = await favoriteAPI.addToFavorites(event.id, event.type);
      }

      if (response.success) {
        setFavorites(prev => ({
          ...prev,
          [eventKey]: !isCurrentlyFavorite
        }));
      } else {
        alert(response.message || 'Failed to update favorite');
      }
    } catch (err) {
      console.error('Error toggling favorite:', err);
      alert(err.message || 'Failed to update favorite. Please try again.');
    } finally {
      setTogglingFavorite(prev => ({ ...prev, [eventKey]: false }));
    }
  };

  const fetchEvents = async () => {
    try {
      setLoading(true);
      setError('');
      console.log('Fetching events...');
      const response = await eventAPI.getAllEvents();
      console.log('Events response:', response);
      
      let eventsList = [];
      if (response && response.events) {
        eventsList = response.events;
      } else if (response && Array.isArray(response)) {
        // Handle case where response is directly an array
        eventsList = response;
      } else {
        setEvents([]);
        setError('Invalid response format from server');
        return;
      }
      
      // Filter out archived events - they should only appear in Archived Events page
      const nonArchivedEvents = eventsList.filter(event => {
        return !event.archived && event.status !== 'archived';
      });
      
      console.log(`Filtered out ${eventsList.length - nonArchivedEvents.length} archived events`);
      setEvents(nonArchivedEvents);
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

  const hasEventEnded = (event) => {
    if (!event) return false;
    const referenceDate = event.endDate || event.startDate || event.date;
    if (!referenceDate) return false;
    const normalizedDate = new Date(referenceDate);
    if (Number.isNaN(normalizedDate.getTime())) return false;
    return normalizedDate < new Date();
  };

  const canArchiveEvent = (event) => {
    if (userRole !== 'event_office' || !event) return false;
    return !event.archived && hasEventEnded(event);
  };

  const canEditBazaar = (event) => !!event && canEdit;

  const canEditTrip = (event) => !!event && canEdit;

  const canEditConference = (event) => !!event && canEdit;

  const canEditGymSession = (event) => !!event && canEdit;


  const formatDateOnly = (dateString) => {
    if (!dateString) return 'N/A';
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
  };

  // Helper function to check if event is at full capacity
  const isEventFull = (event) => {
    if (event.type === 'gymSession') {
      return event.maxParticipants && event.registeredCount >= event.maxParticipants;
    } else if (event.capacity !== undefined) {
      return event.registeredCount >= event.capacity;
    }
    return false;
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
    setShowWaitlistOption(false);
    setWaitlistPosition(null);
    setShowRegistrationModal(true);
  };

  const handleOpenWaitlistModal = (event) => {
    setSelectedEvent(event);
    setRegistrationFormData({
      name: registrationFormData.name || '',
      email: registrationFormData.email || '',
      idNumber: registrationFormData.idNumber || ''
    });
    setRegistrationErrors({});
    setRegistrationMessage({ 
      type: 'info', 
      text: 'This event is at full capacity. Join the waitlist to be notified when a spot opens up.' 
    });
    setShowWaitlistOption(true);
    setWaitlistPosition(null);
    setShowRegistrationModal(true);
  };

  const handleCloseRegistrationModal = () => {
    setShowRegistrationModal(false);
    setSelectedEvent(null);
    setRegistrationErrors({});
    setRegistrationMessage({ type: '', text: '' });
    setShowWaitlistOption(false);
    setWaitlistPosition(null);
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
      // Check if error indicates waitlist is available
      if (error.data?.waitlistAvailable || error.message?.includes('full capacity')) {
        setShowWaitlistOption(true);
        setRegistrationMessage({
          type: 'info',
          text: 'This event is at full capacity. Would you like to join the waitlist?'
        });
      } else {
        setRegistrationMessage({
          type: 'error',
          text: error.message || 'Failed to register for the event. Please try again.'
        });
      }
    } finally {
      setRegistering(false);
    }
  };

  const handleJoinWaitlist = async (e) => {
    e.preventDefault();

    if (!validateRegistrationForm()) {
      return;
    }

    if (!selectedEvent) return;

    setLoadingWaitlist(true);
    setRegistrationMessage({ type: '', text: '' });

    try {
      const response = await waitlistAPI.joinWaitlist(
        selectedEvent.type,
        selectedEvent.id,
        registrationFormData.name.trim(),
        registrationFormData.email.trim(),
        registrationFormData.idNumber.trim()
      );

      setWaitlistPosition(response.waitlist?.position);
      setRegistrationMessage({
        type: 'success',
        text: `Successfully joined the waitlist! Your position is #${response.waitlist?.position || 'N/A'}. You'll be notified if a spot opens up.`
      });

      // Close modal and refresh events after 3 seconds
      setTimeout(() => {
        handleCloseRegistrationModal();
        fetchEvents(); // Refresh the events list
      }, 3000);

    } catch (error) {
      console.error('Error joining waitlist:', error);
      setRegistrationMessage({
        type: 'error',
        text: error.message || 'Failed to join the waitlist. Please try again.'
      });
    } finally {
      setLoadingWaitlist(false);
    }
  };

  // Edit event handlers (for bazaars and trips)
  const handleOpenEditModal = (event) => {
    if (event.type !== 'bazaar' && event.type !== 'trip' && event.type !== 'conference' && event.type !== 'gymSession') return;
    
    setSelectedEditEvent(event);
    let baseFormData = {};
    
    if (event.type === 'gymSession') {
      // Gym session: only date, time, and duration can be edited
      // Format date as YYYY-MM-DD (not datetime-local)
      let dateValue = '';
      if (event.startDate) {
        const date = new Date(event.startDate);
        const year = date.getFullYear();
        const month = String(date.getMonth() + 1).padStart(2, '0');
        const day = String(date.getDate()).padStart(2, '0');
        dateValue = `${year}-${month}-${day}`;
      }
      baseFormData = {
        date: dateValue,
        time: event.time || '',
        duration: event.duration !== undefined ? event.duration.toString() : ''
      };
    } else {
      // Bazaar, Trip, or Conference
      baseFormData = {
        name: event.name || '',
        startDate: formatDateForInput(event.startDate),
        endDate: formatDateForInput(event.endDate),
        location: event.location || '',
        description: event.description || '',
        registrationDeadline: formatDateForInput(event.registrationDeadline)
      };
      
      // Add trip-specific fields
      if (event.type === 'trip') {
        baseFormData.price = event.price !== undefined ? event.price.toString() : '';
        baseFormData.capacity = event.capacity !== undefined ? event.capacity.toString() : '';
      }
      
      // Add conference-specific fields
      if (event.type === 'conference') {
        baseFormData.fullAgenda = event.fullAgenda || '';
        baseFormData.websiteLink = event.websiteLink || '';
        baseFormData.requiredBudget = event.requiredBudget !== undefined ? event.requiredBudget.toString() : '';
        baseFormData.fundingSource = event.fundingSource || 'GUC';
        baseFormData.extraRequiredResources = event.extraRequiredResources || '';
        // Remove location and registrationDeadline for conferences
        delete baseFormData.location;
        delete baseFormData.registrationDeadline;
      }
    }
    
    setEditFormData(baseFormData);
    setEditErrors({});
    setEditMessage({ type: '', text: '' });
    setShowEditModal(true);
  };

  const handleCloseEditModal = () => {
    setShowEditModal(false);
    setSelectedEditEvent(null);
    setEditFormData({
      name: '',
      startDate: '',
      endDate: '',
      location: '',
      description: '',
      price: '',
      capacity: '',
      fullAgenda: '',
      websiteLink: '',
      requiredBudget: '',
      fundingSource: 'GUC',
      extraRequiredResources: '',
      registrationDeadline: '',
      date: '',
      time: '',
      duration: ''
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
    
    // Gym session validations (only date, time, duration)
    if (selectedEditEvent && selectedEditEvent.type === 'gymSession') {
      if (!editFormData.date) {
        errors.date = 'Date is required';
      }
      if (!editFormData.time || !editFormData.time.trim()) {
        errors.time = 'Time is required';
      } else {
        // Validate time format (HH:MM)
        const timeRegex = /^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/;
        if (!timeRegex.test(editFormData.time.trim())) {
          errors.time = 'Time must be in HH:MM format (24-hour format)';
        }
      }
      if (!editFormData.duration || editFormData.duration.trim() === '') {
        errors.duration = 'Duration is required';
      } else {
        const duration = parseInt(editFormData.duration);
        if (isNaN(duration) || duration < 1) {
          errors.duration = 'Duration must be at least 1 minute';
        }
      }
      
      // Check if new date and time is in the past
      if (editFormData.date && editFormData.time) {
        const newSessionDateTime = new Date(editFormData.date);
        const [hours, minutes] = editFormData.time.split(':');
        if (hours && minutes) {
          newSessionDateTime.setHours(parseInt(hours, 10), parseInt(minutes, 10), 0, 0);
        }
        const now = new Date();
        if (newSessionDateTime < now) {
          errors.date = 'Gym session date and time cannot be in the past';
        }
      }
      
      setEditErrors(errors);
      return Object.keys(errors).length === 0;
    }
    
    // Other event types validations
    if (!editFormData.name.trim()) {
      errors.name = 'Name is required';
    }
    if (!editFormData.startDate) {
      errors.startDate = 'Start date is required';
    }
    if (!editFormData.endDate) {
      errors.endDate = 'End date is required';
    }
    if (!editFormData.description.trim()) {
      errors.description = 'Description is required';
    }

    // Bazaar and Trip validations
    if (selectedEditEvent && (selectedEditEvent.type === 'bazaar' || selectedEditEvent.type === 'trip')) {
      if (!editFormData.location.trim()) {
        errors.location = 'Location is required';
      }
      if (!editFormData.registrationDeadline) {
        errors.registrationDeadline = 'Registration deadline is required';
      }
    }

    // Trip-specific validations
    if (selectedEditEvent && selectedEditEvent.type === 'trip') {
      if (!editFormData.price || editFormData.price.trim() === '') {
        errors.price = 'Price is required';
      } else {
        const price = parseFloat(editFormData.price);
        if (isNaN(price) || price < 0) {
          errors.price = 'Price must be a positive number';
        }
      }
      if (!editFormData.capacity || editFormData.capacity.trim() === '') {
        errors.capacity = 'Capacity is required';
      } else {
        const capacity = parseInt(editFormData.capacity);
        if (isNaN(capacity) || capacity < 1) {
          errors.capacity = 'Capacity must be at least 1';
        }
      }
    }

    // Conference-specific validations
    if (selectedEditEvent && selectedEditEvent.type === 'conference') {
      if (!editFormData.fullAgenda.trim()) {
        errors.fullAgenda = 'Full agenda is required';
      }
      if (!editFormData.websiteLink.trim()) {
        errors.websiteLink = 'Website link is required';
      } else {
        // Validate URL format
        try {
          new URL(editFormData.websiteLink);
        } catch (e) {
          errors.websiteLink = 'Invalid website link format. Please provide a valid URL (e.g., https://example.com)';
        }
      }
      if (!editFormData.requiredBudget || editFormData.requiredBudget.trim() === '') {
        errors.requiredBudget = 'Required budget is required';
      } else {
        const budget = parseFloat(editFormData.requiredBudget);
        if (isNaN(budget) || budget < 0) {
          errors.requiredBudget = 'Required budget must be a positive number';
        }
      }
      if (!editFormData.fundingSource) {
        errors.fundingSource = 'Funding source is required';
      }
    }


    // Validate date logic
    if (editFormData.startDate && editFormData.endDate) {
      const start = new Date(editFormData.startDate);
      const end = new Date(editFormData.endDate);
      if (end <= start) {
        errors.endDate = 'End date must be after start date';
      }
    }

    // Registration deadline validation (only for bazaars and trips)
    if (selectedEditEvent && (selectedEditEvent.type === 'bazaar' || selectedEditEvent.type === 'trip')) {
      if (editFormData.startDate && editFormData.registrationDeadline) {
        const start = new Date(editFormData.startDate);
        const deadline = new Date(editFormData.registrationDeadline);
        if (deadline >= start) {
          errors.registrationDeadline = 'Registration deadline must be before the start date';
        }
      }

      const now = new Date();
      if (editFormData.registrationDeadline) {
        const deadline = new Date(editFormData.registrationDeadline);
        if (deadline < now) {
          errors.registrationDeadline = 'Registration deadline cannot be in the past';
        }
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
    if (!selectedEditEvent) return;

    setUpdating(true);
    setEditMessage({ type: '', text: '' });

    try {
      let response;
      if (selectedEditEvent.type === 'bazaar') {
        response = await bazaarAPI.updateBazaar(selectedEditEvent.id, editFormData);
      } else if (selectedEditEvent.type === 'trip') {
        // Ensure capacity and price are sent as numbers, and dates are ISO strings
        const tripData = {
          ...editFormData,
          capacity: parseInt(editFormData.capacity, 10),
          price: parseFloat(editFormData.price),
          startDate: new Date(editFormData.startDate).toISOString(),
          endDate: new Date(editFormData.endDate).toISOString(),
          registrationDeadline: new Date(editFormData.registrationDeadline).toISOString()
        };
        console.log('Sending trip update data:', tripData);
        response = await bazaarAPI.updateTrip(selectedEditEvent.id, tripData);
      } else if (selectedEditEvent.type === 'conference') {
        response = await bazaarAPI.updateConference(selectedEditEvent.id, editFormData);
      } else if (selectedEditEvent.type === 'gymSession') {
        // Only send allowed fields for gym sessions
        const payload = {
          date: editFormData.date,
          time: editFormData.time,
          duration: editFormData.duration
        };
        response = await gymSessionAPI.updateGymSession(selectedEditEvent.id, payload);
      } else {
        throw new Error('Invalid event type for editing');
      }

      const eventTypeName = selectedEditEvent.type === 'bazaar' ? 'Bazaar' : 
                           selectedEditEvent.type === 'trip' ? 'Trip' : 
                           selectedEditEvent.type === 'conference' ? 'Conference' : 
                           selectedEditEvent.type === 'gymSession' ? 'Gym session' : 
                           selectedEditEvent.type;

      setEditMessage({
        type: 'success',
        text: response.message || `${eventTypeName} updated successfully!`
      });

      // Close modal and refresh events after 2 seconds
      setTimeout(() => {
        handleCloseEditModal();
        fetchEvents();
      }, 2000);

    } catch (error) {
      console.error(`Error updating ${selectedEditEvent.type}:`, error);
      setEditMessage({
        type: 'error',
        text: error.message || `Failed to update ${selectedEditEvent.type}. Please try again.`
      });
    } finally {
      setUpdating(false);
    }
  };

  // Extract unique locations and professor names from events for filter dropdowns
  const getUniqueLocations = () => {
    const locations = new Set();
    (events || []).forEach(event => {
      if (event.location && event.location.trim()) {
        locations.add(event.location);
      }
    });
    return Array.from(locations).sort();
  };

  const getUniqueProfessorNames = () => {
    const professors = new Set();
    (events || []).forEach(event => {
      // For workshops and conferences, get professor from createdBy
      if ((event.type === 'workshop' || event.type === 'conference') && event.createdBy) {
        const firstName = event.createdBy.firstName || '';
        const lastName = event.createdBy.lastName || '';
        const email = event.createdBy.email || '';
        
        if (firstName || lastName) {
          const fullName = `${firstName} ${lastName}`.trim();
          if (fullName) {
            professors.add(fullName);
          }
        } else if (email) {
          // Use email if name is not available
          professors.add(email);
        }
      }
      
      // For workshops, also include participating professors
      if (event.type === 'workshop' && event.participatingProfessors && Array.isArray(event.participatingProfessors)) {
        event.participatingProfessors.forEach(prof => {
          if (prof && prof.trim()) {
            professors.add(prof.trim());
          }
        });
      }
    });
    return Array.from(professors).sort();
  };

  // Filter events based on search term, type, status, professor name, location, and date
  const filteredEvents = (events || []).filter(event => {
    if (!event || !event.name) return false;
    
    // Search term filter (text search)
    const searchLower = searchTerm.toLowerCase().trim();
    let matchesSearch = false;
    
    if (!searchLower) {
      // If search term is empty, match all events
      matchesSearch = true;
    } else {
      // Search by event name
      const matchesName = event.name.toLowerCase().includes(searchLower);
      
      // Search by description
      const matchesDescription = event.description && event.description.toLowerCase().includes(searchLower);
      
      // Search by location
      const matchesLocation = event.location && event.location.toLowerCase().includes(searchLower);
      
      // Search by professor/creator name (from createdBy)
      let matchesCreator = false;
      if (event.createdBy) {
        const firstName = (event.createdBy.firstName || '').toLowerCase();
        const lastName = (event.createdBy.lastName || '').toLowerCase();
        const email = (event.createdBy.email || '').toLowerCase();
        const fullName = `${firstName} ${lastName}`.trim().toLowerCase();
        
        matchesCreator = firstName.includes(searchLower) ||
                        lastName.includes(searchLower) ||
                        fullName.includes(searchLower) ||
                        email.includes(searchLower);
      }
      
      // Search by participating professors (for workshops)
      let matchesParticipatingProfessors = false;
      if (event.type === 'workshop' && event.participatingProfessors && Array.isArray(event.participatingProfessors)) {
        matchesParticipatingProfessors = event.participatingProfessors.some(prof => 
          prof && prof.toLowerCase().includes(searchLower)
        );
      }
      
      // Search by faculty responsible (for workshops)
      const matchesFaculty = event.type === 'workshop' && 
                            event.facultyResponsible && 
                            event.facultyResponsible.toLowerCase().includes(searchLower);
      
      matchesSearch = matchesName || matchesDescription || matchesLocation || 
                     matchesCreator || matchesParticipatingProfessors || matchesFaculty;
    }
    
    // Type filter
    const matchesType = typeFilter === 'all' || event.type === typeFilter;
    
    // Status filter
    const effectiveStatus = event.archived ? 'archived' : event.status;
    const matchesStatus = statusFilter === 'all' || effectiveStatus === statusFilter;
    
    // Professor name filter (for workshops and conferences)
    let matchesProfessor = true;
    if (professorNameFilter !== 'all' && (event.type === 'workshop' || event.type === 'conference')) {
      matchesProfessor = false;
      
      // Check createdBy
      if (event.createdBy) {
        const firstName = event.createdBy.firstName || '';
        const lastName = event.createdBy.lastName || '';
        const email = event.createdBy.email || '';
        const fullName = `${firstName} ${lastName}`.trim();
        
        if (fullName === professorNameFilter || email === professorNameFilter) {
          matchesProfessor = true;
        }
      }
      
      // For workshops, also check participating professors
      if (!matchesProfessor && event.type === 'workshop' && event.participatingProfessors && Array.isArray(event.participatingProfessors)) {
        matchesProfessor = event.participatingProfessors.some(prof => 
          prof && prof.trim() === professorNameFilter
        );
      }
    }
    
    // Location filter
    const matchesLocationFilter = locationFilter === 'all' || 
                                 (event.location && event.location === locationFilter);
    
    // Date filter
    let matchesDate = true;
    if (startDateFilter || endDateFilter) {
      const eventStartDate = event.startDate ? new Date(event.startDate) : null;
      
      if (startDateFilter) {
        const filterStartDate = new Date(startDateFilter);
        filterStartDate.setHours(0, 0, 0, 0);
        if (eventStartDate) {
          eventStartDate.setHours(0, 0, 0, 0);
          if (eventStartDate < filterStartDate) {
            matchesDate = false;
          }
        } else {
          matchesDate = false;
        }
      }
      
      if (endDateFilter && matchesDate) {
        const filterEndDate = new Date(endDateFilter);
        filterEndDate.setHours(23, 59, 59, 999);
        if (eventStartDate) {
          if (eventStartDate > filterEndDate) {
            matchesDate = false;
          }
        } else {
          matchesDate = false;
        }
      }
    }

    // Exclude archived events (safety filter - backend should already exclude them)
    // Double-check: if event.archived is true or undefined but status is 'archived', exclude it
    const isNotArchived = !event.archived && event.status !== 'archived';

    return matchesSearch && matchesType && matchesStatus && matchesProfessor && matchesLocationFilter && matchesDate && isNotArchived;
  });

  // Sort filtered events
  const sortedEvents = [...filteredEvents].sort((a, b) => {
    if (sortBy === 'date-asc') {
      // Sort by start date ascending (earliest first)
      const dateA = a.startDate ? new Date(a.startDate).getTime() : 0;
      const dateB = b.startDate ? new Date(b.startDate).getTime() : 0;
      return dateA - dateB;
    } else if (sortBy === 'date-desc') {
      // Sort by start date descending (latest first)
      const dateA = a.startDate ? new Date(a.startDate).getTime() : 0;
      const dateB = b.startDate ? new Date(b.startDate).getTime() : 0;
      return dateB - dateA;
    } else if (sortBy === 'name-asc') {
      // Sort by name ascending (A-Z)
      const nameA = (a.name || '').toLowerCase();
      const nameB = (b.name || '').toLowerCase();
      return nameA.localeCompare(nameB);
    } else if (sortBy === 'name-desc') {
      // Sort by name descending (Z-A)
      const nameA = (a.name || '').toLowerCase();
      const nameB = (b.name || '').toLowerCase();
      return nameB.localeCompare(nameA);
    }
    return 0;
  });

  const renderEventDetails = (event) => {
    if (!event || !event.id) {
      console.warn('Invalid event data:', event);
      return null;
    }
    
    const EventIcon = getEventTypeIcon(event.type);
    // Don't show archived status in AllEventsPage - archived events should be filtered out
    // But if one slips through, don't display it as "Archived"
    const eventStatus = event.archived || event.status === 'archived' ? 'completed' : event.status;
    
    // Debug: Check if button should show for this event
    const isWorkshopOrTripOrGymSession = event.type === 'workshop' || event.type === 'trip' || event.type === 'gymSession';
    const shouldShowButton = isWorkshopOrTripOrGymSession && canRegister;
    if (isWorkshopOrTripOrGymSession) {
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
            <div className="event-title-row">
              <h3 className="event-name">{event.name}</h3>
              {/* Favorite button - only for users who can favorite */}
              {canRegister && (
                <button
                  className="favorite-button"
                  onClick={() => handleToggleFavorite(event)}
                  disabled={togglingFavorite[event.id]}
                  title={favorites[event.id] ? 'Remove from favorites' : 'Add to favorites'}
                >
                  {togglingFavorite[event.id] ? (
                    <Icons.loading size={20} />
                  ) : favorites[event.id] ? (
                    <Icons.heartFilled size={20} style={{ color: '#ef4444' }} />
                  ) : (
                    <Icons.heartEmpty size={20} />
                  )}
                </button>
              )}
            </div>
            <div className="event-meta">
              <span className="event-type">{getEventTypeLabel(event.type)}</span>
              {getStatusBadge(eventStatus)}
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
                <span style={{ 
                  fontWeight: 'bold',
                  color: event.registeredCount >= event.maxParticipants ? '#ef4444' : 
                         event.registeredCount >= event.maxParticipants * 0.8 ? '#f59e0b' : '#10b981'
                }}>
                  {event.registeredCount} / {event.maxParticipants}
                </span>
                {event.registeredCount >= event.maxParticipants && (
                  <span style={{ marginLeft: '0.5rem', color: '#ef4444', fontSize: '0.875rem' }}>
                    (Full)
                  </span>
                )}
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
                <span style={{ 
                  fontWeight: 'bold',
                  color: (event.registeredCount || 0) >= event.capacity ? '#ef4444' : 
                         (event.registeredCount || 0) >= event.capacity * 0.8 ? '#f59e0b' : '#10b981'
                }}>
                  {event.registeredCount || 0} / {event.capacity}
                </span>
                {(event.registeredCount || 0) >= event.capacity && (
                  <span style={{ marginLeft: '0.5rem', color: '#ef4444', fontSize: '0.875rem' }}>
                    (Full)
                  </span>
                )}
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
            
            {/* View All Ratings Button - Available to all authenticated users */}
            {(eventRatings[event.id]?.totalRatings > 0 || expandedRatingsEventId === event.id) && (
              <div className="view-ratings-section">
                <Button
                  variant="text"
                  onClick={() => fetchEventRatingsDetails(event)}
                  className="view-ratings-button"
                  disabled={loadingRatings[event.id]}
                >
                  {loadingRatings[event.id] ? (
                    <>
                      <Icons.loading size={14} style={{ marginRight: '0.5rem' }} />
                      Loading...
                    </>
                  ) : expandedRatingsEventId === event.id ? (
                    <>
                      <Icons.chevronUp size={14} style={{ marginRight: '0.5rem' }} />
                      Hide Ratings & Comments
                    </>
                  ) : (
                    <>
                      <Icons.chevronDown size={14} style={{ marginRight: '0.5rem' }} />
                      View All Ratings & Comments
                    </>
                  )}
                </Button>
              </div>
            )}

            {/* Expanded Ratings and Comments Section */}
            {expandedRatingsEventId === event.id && allRatingsData[event.id] && (
              <div className="all-ratings-section">
                <h4 className="ratings-section-title">
                  All Ratings & Comments ({allRatingsData[event.id].totalRatings})
                </h4>
                {allRatingsData[event.id].ratings.length > 0 ? (
                  <div className="ratings-list">
                    {allRatingsData[event.id].ratings.map((ratingItem) => (
                      <div key={ratingItem.id} className="rating-item">
                        <div className="rating-item-header">
                          <div className="rating-user-info">
                            <span className="rating-user-name">
                              {ratingItem.user?.firstName} {ratingItem.user?.lastName}
                            </span>
                            <span className="rating-date">
                              {formatDate(ratingItem.createdAt)}
                            </span>
                          </div>
                          <StarRating 
                            rating={ratingItem.rating} 
                            readonly 
                            size={16}
                          />
                        </div>
                        {ratingItem.comment && (
                          <div className="rating-comment">
                            <p>{ratingItem.comment}</p>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="no-ratings-text">No ratings or comments yet.</p>
                )}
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
              {isEventFull(event) ? (
                <Button
                  variant="secondary"
                  onClick={() => handleOpenWaitlistModal(event)}
                  fullWidth
                  style={{ display: 'block', width: '100%', visibility: 'visible', opacity: 1 }}
                >
                  <Icons.people size={16} style={{ marginRight: '0.5rem' }} />
                  Join Waitlist for {event.type === 'workshop' ? 'Workshop' : event.type === 'trip' ? 'Trip' : 'Gym Session'}
                </Button>
              ) : (
                <Button
                  variant="primary"
                  onClick={() => handleOpenRegistrationModal(event)}
                  fullWidth
                  style={{ display: 'block', width: '100%', visibility: 'visible', opacity: 1 }}
                >
                  <Icons.ticket size={16} style={{ marginRight: '0.5rem' }} />
                  Register for {event.type === 'workshop' ? 'Workshop' : event.type === 'trip' ? 'Trip' : 'Gym Session'}
                </Button>
              )}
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

          {/* Edit button for trips that haven't started */}
          {canEdit && event.type === 'trip' && canEditTrip(event) && (
            <div className="event-actions">
              <Button
                variant="secondary"
                onClick={() => handleOpenEditModal(event)}
                fullWidth
              >
                <Icons.edit size={16} style={{ marginRight: '0.5rem' }} />
                Edit Trip
              </Button>
            </div>
          )}

          {/* Edit button for conferences that haven't started */}
          {canEdit && event.type === 'conference' && canEditConference(event) && (
            <div className="event-actions">
              <Button
                variant="secondary"
                onClick={() => handleOpenEditModal(event)}
                fullWidth
              >
                <Icons.edit size={16} style={{ marginRight: '0.5rem' }} />
                Edit Conference
              </Button>
            </div>
          )}

          {/* Edit button for gym sessions that haven't started */}
          {canEdit && event.type === 'gymSession' && canEditGymSession(event) && (
            <div className="event-actions">
              <Button
                variant="secondary"
                onClick={() => handleOpenEditModal(event)}
                fullWidth
              >
                <Icons.edit size={16} style={{ marginRight: '0.5rem' }} />
                Edit Gym Session
              </Button>
            </div>
          )}

          {/* Capacity & Waitlist Management for Events/Admin */}
          {(canEdit || canDelete) && (event.type === 'workshop' || event.type === 'trip' || event.type === 'gymSession') && (
            <div className="event-actions" style={{ marginTop: '1rem', paddingTop: '1rem', borderTop: '1px solid #e0e0e0' }}>
              {/* Capacity Display */}
              {(event.capacity !== undefined || (event.type === 'gymSession' && event.maxParticipants)) && (
                <div style={{ 
                  padding: '0.75rem', 
                  backgroundColor: '#f8f9fa', 
                  borderRadius: '4px', 
                  marginBottom: '0.75rem',
                  border: '1px solid #e0e0e0'
                }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
                    <strong>Capacity Status:</strong>
                    <span style={{ 
                      fontWeight: 'bold',
                      fontSize: '1.1rem',
                      color: (event.registeredCount || 0) >= (event.capacity || event.maxParticipants) ? '#ef4444' : 
                             (event.registeredCount || 0) >= (event.capacity || event.maxParticipants) * 0.8 ? '#f59e0b' : '#10b981'
                    }}>
                      {event.registeredCount || 0} / {event.capacity || event.maxParticipants}
                    </span>
                  </div>
                  <div style={{ 
                    width: '100%', 
                    height: '8px', 
                    backgroundColor: '#e0e0e0', 
                    borderRadius: '4px',
                    overflow: 'hidden'
                  }}>
                    <div style={{
                      width: `${Math.min(100, ((event.registeredCount || 0) / (event.capacity || event.maxParticipants)) * 100)}%`,
                      height: '100%',
                      backgroundColor: (event.registeredCount || 0) >= (event.capacity || event.maxParticipants) ? '#ef4444' : 
                                     (event.registeredCount || 0) >= (event.capacity || event.maxParticipants) * 0.8 ? '#f59e0b' : '#10b981',
                      transition: 'width 0.3s ease'
                    }} />
                  </div>
                  {(event.registeredCount || 0) >= (event.capacity || event.maxParticipants) && (
                    <p style={{ fontSize: '0.875rem', color: '#ef4444', marginTop: '0.5rem', marginBottom: 0 }}>
                      Event is at full capacity
                    </p>
                  )}
                </div>
              )}
              
              {/* Manage Waitlist Button */}
              <Button
                variant="secondary"
                onClick={() => {
                  setSelectedWaitlistEvent(event);
                  setShowWaitlistModal(true);
                }}
                fullWidth
                style={{ marginBottom: '0.5rem' }}
              >
                <Icons.people size={16} style={{ marginRight: '0.5rem' }} />
                Manage Waitlist
              </Button>
              
              {/* View Registered Students Button */}
              <Button
                variant="primary"
                onClick={() => {
                  setSelectedRegistrationsEvent(event);
                  setShowRegistrationsModal(true);
                }}
                fullWidth
              >
                <Icons.users size={16} style={{ marginRight: '0.5rem' }} />
                View Registered Students ({event.registeredCount || 0})
              </Button>
            </div>
          )}

          {/* Archive button for Event Office */}
          {canArchiveEvent(event) && (
            <div className="event-actions">
              <Button
                variant="outline"
                onClick={() => handleOpenArchiveModal(event)}
                fullWidth
              >
                <Icons.archive size={16} style={{ marginRight: '0.5rem' }} />
                Archive Event
              </Button>
            </div>
          )}

          {/* Cancel button for Gym Sessions (Event Office/Admin only) */}
          {event.type === 'gymSession' && canDelete && event.status !== 'cancelled' && (
            <div className="event-actions">
              <Button
                variant="warning"
                onClick={() => {
                  setSelectedCancelEvent(event);
                  setCancelMessage({ type: '', text: '' });
                  setShowCancelModal(true);
                }}
                fullWidth
              >
                <Icons.cancel size={16} style={{ marginRight: '0.5rem' }} />
                Cancel Session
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

  const handleOpenArchiveModal = (event) => {
    setSelectedArchiveEvent(event);
    setArchiveMessage({ type: '', text: '' });
    setShowArchiveModal(true);
  };

  const handleCloseArchiveModal = () => {
    if (archiving) return;
    setShowArchiveModal(false);
    setSelectedArchiveEvent(null);
    setArchiveMessage({ type: '', text: '' });
  };

  const handleArchiveEvent = async () => {
    if (!selectedArchiveEvent) return;
    try {
      setArchiving(true);
      setArchiveMessage({ type: '', text: '' });
      const response = await archiveAPI.archiveEvent(selectedArchiveEvent.type, selectedArchiveEvent.id);
      if (response.success) {
        setArchiveMessage({ type: 'success', text: response.message || 'Event archived successfully' });
        setTimeout(() => {
          handleCloseArchiveModal();
          fetchEvents();
        }, 800);
      }
    } catch (err) {
      console.error('Error archiving event:', err);
      setArchiveMessage({
        type: 'error',
        text: err.message || 'Failed to archive event. Please try again.'
      });
    } finally {
      setArchiving(false);
    }
  };

  const handleCancelGymSession = async () => {
    if (!selectedCancelEvent) return;
    try {
      setCancelling(true);
      setCancelMessage({ type: '', text: '' });
      console.log('Attempting to cancel gym session:', selectedCancelEvent);
      const response = await gymSessionAPI.cancelGymSession(selectedCancelEvent.id);
      if (response.success) {
        setCancelMessage({ type: 'success', text: response.message || 'Gym session cancelled successfully' });
        setTimeout(() => {
          setShowCancelModal(false);
          setSelectedCancelEvent(null);
          setCancelMessage({ type: '', text: '' });
          fetchEvents();
        }, 800);
      }
    } catch (err) {
      console.error('Error cancelling gym session:', err);
      setCancelMessage({
        type: 'error',
        text: err.message || 'Failed to cancel gym session. Please try again.'
      });
    } finally {
      setCancelling(false);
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
        <div className="filters-row">
          <div className="filter-group">
            <label className="filter-label">Search</label>
            <Input
              type="text"
              placeholder="Search by event name, professor name, or type..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="search-input"
            />
          </div>
          <div className="filter-group">
            <label className="filter-label">Type</label>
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
            <label className="filter-label">Professor</label>
            <Select
              value={professorNameFilter}
              onChange={(e) => setProfessorNameFilter(e.target.value)}
              options={[
                { value: 'all', label: 'All Professors' },
                ...getUniqueProfessorNames().map(prof => ({
                  value: prof,
                  label: prof
                }))
              ]}
            />
          </div>
          <div className="filter-group">
            <label className="filter-label">Location</label>
            <Select
              value={locationFilter}
              onChange={(e) => setLocationFilter(e.target.value)}
              options={[
                { value: 'all', label: 'All Locations' },
                ...getUniqueLocations().map(loc => ({
                  value: loc,
                  label: loc
                }))
              ]}
            />
          </div>
          <div className="filter-group">
            <label className="filter-label">Start Date</label>
            <Input
              type="date"
              placeholder="Start Date"
              value={startDateFilter}
              onChange={(e) => setStartDateFilter(e.target.value)}
              className="date-filter-input"
            />
          </div>
          <div className="filter-group">
            <label className="filter-label">End Date</label>
            <Input
              type="date"
              placeholder="End Date"
              value={endDateFilter}
              onChange={(e) => setEndDateFilter(e.target.value)}
              className="date-filter-input"
            />
          </div>
          {(professorNameFilter !== 'all' || locationFilter !== 'all' || startDateFilter || endDateFilter) && (
            <div className="filter-group">
              <label className="filter-label" style={{ visibility: 'hidden' }}>Clear</label>
              <Button
                variant="secondary"
                onClick={() => {
                  setProfessorNameFilter('all');
                  setLocationFilter('all');
                  setStartDateFilter('');
                  setEndDateFilter('');
                }}
                style={{ whiteSpace: 'nowrap' }}
              >
                Clear Filters
              </Button>
            </div>
          )}
        </div>
        <div className="filters-row">
          <div className="filter-group">
            <label className="filter-label">Status</label>
            <Select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              options={[
                { value: 'all', label: 'All Statuses' },
                { value: 'upcoming', label: 'Upcoming' },
                { value: 'ongoing', label: 'Ongoing' },
                { value: 'approved', label: 'Approved' },
                { value: 'published', label: 'Published' },
                { value: 'pending', label: 'Pending' }
              ]}
            />
          </div>
          <div className="filter-group">
            <label className="filter-label">Sort By</label>
            <Select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              options={[
                { value: 'date-asc', label: 'Date (Earliest First)' },
                { value: 'date-desc', label: 'Date (Latest First)' },
                { value: 'name-asc', label: 'Name (A-Z)' },
                { value: 'name-desc', label: 'Name (Z-A)' }
              ]}
            />
          </div>
        </div>
      </div>

      <div className="events-stats">
        <p>Showing {sortedEvents.length} of {events?.length || 0} events</p>
      </div>

      {sortedEvents.length === 0 ? (
        <div className="empty-state">
          <Icons.calendar size={64} />
          <p>{events.length === 0 ? 'No events available' : 'No events found matching your criteria'}</p>
        </div>
      ) : (
        <div className="events-grid">
          {sortedEvents.map(event => renderEventDetails(event)).filter(Boolean)}
        </div>
      )}

      {/* Registration Modal */}
      {selectedEvent && (
        <Modal
          isOpen={showRegistrationModal}
          onClose={handleCloseRegistrationModal}
          title={showWaitlistOption 
            ? `Join Waitlist for ${selectedEvent.type === 'workshop' ? 'Workshop' : selectedEvent.type === 'trip' ? 'Trip' : 'Gym Session'}`
            : `Register for ${selectedEvent.type === 'workshop' ? 'Workshop' : selectedEvent.type === 'trip' ? 'Trip' : 'Gym Session'}`}
          description={selectedEvent.name}
          size="md"
          closeOnOverlay={!registering && !loadingWaitlist}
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

            <form onSubmit={showWaitlistOption ? handleJoinWaitlist : handleSubmitRegistration} className="registration-form-modal">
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
                  {waitlistPosition && (
                    <div style={{ marginTop: '10px', fontWeight: 'bold' }}>
                      Your waitlist position: #{waitlistPosition}
                    </div>
                  )}
                </div>
              )}

              <Modal.Footer>
                <Button
                  type="button"
                  variant="secondary"
                  onClick={handleCloseRegistrationModal}
                  disabled={registering || loadingWaitlist}
                >
                  Cancel
                </Button>
                {showWaitlistOption ? (
                  <>
                    <Button
                      type="button"
                      variant="secondary"
                      onClick={() => {
                        setShowWaitlistOption(false);
                        setRegistrationMessage({ type: '', text: '' });
                      }}
                      disabled={registering || loadingWaitlist}
                    >
                      Try Register Again
                    </Button>
                    <Button
                      type="button"
                      variant="primary"
                      onClick={handleJoinWaitlist}
                      loading={loadingWaitlist}
                      disabled={registering || loadingWaitlist}
                    >
                      Join Waitlist
                    </Button>
                  </>
                ) : (
                  <Button
                    type="submit"
                    variant="primary"
                    loading={registering}
                    disabled={registering || loadingWaitlist}
                  >
                    Register for {selectedEvent.type === 'workshop' ? 'Workshop' : selectedEvent.type === 'trip' ? 'Trip' : 'Gym Session'}
                  </Button>
                )}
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
      </Modal>

      {/* Cancel Gym Session Confirmation Modal */}
      <Modal
        isOpen={showCancelModal}
        onClose={() => {
          if (cancelling) return;
          setShowCancelModal(false);
          setSelectedCancelEvent(null);
          setCancelMessage({ type: '', text: '' });
        }}
        title="Cancel Gym Session"
        description="Are you sure you want to cancel this gym session?"
        size="sm"
        closeOnOverlay={!cancelling}
      >
        {selectedCancelEvent && (
          <div className="cancel-confirmation-content">
            {cancelMessage.text && (
              <div className={`message message-${cancelMessage.type}`}>
                {cancelMessage.type === 'success' ? <Icons.success size={20} /> : <Icons.error size={20} />}
                <span>{cancelMessage.text}</span>
              </div>
            )}
            <div className="cancel-warning">
              <Icons.warning size={32} />
              <p>This will cancel the gym session and notify all registered participants.</p>
            </div>
            <div className="session-to-cancel-info">
              <p><strong>Session Type:</strong> {selectedCancelEvent.type === 'gymSession' ? selectedCancelEvent.sessionType || 'Gym Session' : selectedCancelEvent.name}</p>
              <p><strong>Date:</strong> {formatDate(selectedCancelEvent.date)}</p>
              <p><strong>Time:</strong> {selectedCancelEvent.time}</p>
              <p><strong>Status:</strong> <span style={{ color: selectedCancelEvent.status === 'cancelled' ? '#dc3545' : '#28a745' }}>{selectedCancelEvent.status === 'cancelled' ? 'Cancelled' : 'Active'}</span></p>
            </div>
            <Modal.Footer>
              <Button
                variant="secondary"
                onClick={() => {
                  setShowCancelModal(false);
                  setSelectedCancelEvent(null);
                  setCancelMessage({ type: '', text: '' });
                }}
                disabled={cancelling}
              >
                Keep Session
              </Button>
              <Button
                variant="warning"
                onClick={handleCancelGymSession}
                loading={cancelling}
                disabled={cancelling}
              >
                {cancelling ? 'Cancelling...' : 'Cancel Session'}
              </Button>
            </Modal.Footer>
          </div>
        )}
      </Modal>

      {/* Edit Event Modal (Bazaar, Trip, Conference, or Gym Session) */}
      {selectedEditEvent && (
        <Modal
          isOpen={showEditModal}
          onClose={handleCloseEditModal}
          title={`Edit ${selectedEditEvent.type === 'bazaar' ? 'Bazaar' : selectedEditEvent.type === 'trip' ? 'Trip' : selectedEditEvent.type === 'conference' ? 'Conference' : 'Gym Session'}`}
          description={selectedEditEvent.type === 'gymSession' ? `Edit date, time, and duration for ${selectedEditEvent.sessionType || 'gym session'}` : `Edit details for ${selectedEditEvent.name}`}
          size="lg"
          closeOnOverlay={!updating}
        >
          <form onSubmit={handleSubmitEdit} className="edit-bazaar-form">
              {/* Gym Session fields (only date, time, duration) */}
              {selectedEditEvent.type === 'gymSession' ? (
                <>
                  <Input
                    label="Date"
                    name="date"
                    type="date"
                    value={editFormData.date || ''}
                    onChange={handleEditFormChange}
                    error={editErrors.date}
                    required
                  />
                  <Input
                    label="Time"
                    name="time"
                    type="time"
                    value={editFormData.time}
                    onChange={handleEditFormChange}
                    placeholder="HH:MM (24-hour format)"
                    error={editErrors.time}
                    required
                  />
                  <Input
                    label="Duration (minutes)"
                    name="duration"
                    type="number"
                    min="1"
                    value={editFormData.duration}
                    onChange={handleEditFormChange}
                    placeholder="Enter duration in minutes"
                    error={editErrors.duration}
                    required
                  />
                </>
              ) : (
                <>
                  <Input
                    label={`${selectedEditEvent.type === 'bazaar' ? 'Bazaar' : selectedEditEvent.type === 'trip' ? 'Trip' : 'Conference'} Name`}
                    name="name"
                    value={editFormData.name}
                    onChange={handleEditFormChange}
                    placeholder={`Enter ${selectedEditEvent.type === 'bazaar' ? 'bazaar' : selectedEditEvent.type === 'trip' ? 'trip' : 'conference'} name`}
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

              {/* Location field (only for bazaars and trips) */}
              {(selectedEditEvent.type === 'bazaar' || selectedEditEvent.type === 'trip') && (
                <Input
                  label="Location"
                  name="location"
                  value={editFormData.location}
                  onChange={handleEditFormChange}
                  placeholder="Enter location"
                  error={editErrors.location}
                  required
                />
              )}

              {/* Trip-specific fields */}
              {selectedEditEvent.type === 'trip' && (
                <div className="form-row">
                  <Input
                    label="Price ($)"
                    name="price"
                    type="number"
                    step="0.01"
                    min="0"
                    value={editFormData.price}
                    onChange={handleEditFormChange}
                    placeholder="Enter price"
                    error={editErrors.price}
                    required
                  />
                  <Input
                    label="Capacity"
                    name="capacity"
                    type="number"
                    min="1"
                    value={editFormData.capacity}
                    onChange={handleEditFormChange}
                    placeholder="Enter capacity"
                    error={editErrors.capacity}
                    required
                  />
                </div>
              )}

              <div className="form-field">
                <label htmlFor="description" className="input-label">
                  Description <span className="required">*</span>
                </label>
                <textarea
                  id="description"
                  name="description"
                  value={editFormData.description}
                  onChange={handleEditFormChange}
                  placeholder={`Enter ${selectedEditEvent.type} description`}
                  rows={4}
                  className={`input ${editErrors.description ? 'input-error' : ''}`}
                  required
                />
                {editErrors.description && (
                  <span className="error-message">{editErrors.description}</span>
                )}
              </div>

              {/* Registration Deadline (only for bazaars and trips) */}
              {(selectedEditEvent.type === 'bazaar' || selectedEditEvent.type === 'trip') && (
                <Input
                  label="Registration Deadline"
                  name="registrationDeadline"
                  type="datetime-local"
                  value={editFormData.registrationDeadline}
                  onChange={handleEditFormChange}
                  error={editErrors.registrationDeadline}
                  required
                />
              )}

              {/* Conference-specific fields */}
              {selectedEditEvent.type === 'conference' && (
                <>
                  <div className="form-field">
                    <label htmlFor="fullAgenda" className="input-label">
                      Full Agenda <span className="required">*</span>
                    </label>
                    <textarea
                      id="fullAgenda"
                      name="fullAgenda"
                      value={editFormData.fullAgenda}
                      onChange={handleEditFormChange}
                      placeholder="Enter full agenda"
                      rows={6}
                      className={`input ${editErrors.fullAgenda ? 'input-error' : ''}`}
                      required
                    />
                    {editErrors.fullAgenda && (
                      <span className="error-message">{editErrors.fullAgenda}</span>
                    )}
                  </div>

                  <Input
                    label="Website Link"
                    name="websiteLink"
                    type="url"
                    value={editFormData.websiteLink}
                    onChange={handleEditFormChange}
                    placeholder="https://example.com"
                    error={editErrors.websiteLink}
                    required
                  />

                  <div className="form-row">
                    <Input
                      label="Required Budget ($)"
                      name="requiredBudget"
                      type="number"
                      step="0.01"
                      min="0"
                      value={editFormData.requiredBudget}
                      onChange={handleEditFormChange}
                      placeholder="Enter required budget"
                      error={editErrors.requiredBudget}
                      required
                    />
                    <div className="form-field">
                      <label htmlFor="fundingSource" className="input-label">
                        Funding Source <span className="required">*</span>
                      </label>
                      <select
                        id="fundingSource"
                        name="fundingSource"
                        value={editFormData.fundingSource}
                        onChange={handleEditFormChange}
                        className={`input ${editErrors.fundingSource ? 'input-error' : ''}`}
                        required
                      >
                        <option value="external">External</option>
                        <option value="GUC">GUC</option>
                      </select>
                      {editErrors.fundingSource && (
                        <span className="error-message">{editErrors.fundingSource}</span>
                      )}
                    </div>
                  </div>

                  <div className="form-field">
                    <label htmlFor="extraRequiredResources" className="input-label">
                      Extra Required Resources
                    </label>
                    <textarea
                      id="extraRequiredResources"
                      name="extraRequiredResources"
                      value={editFormData.extraRequiredResources}
                      onChange={handleEditFormChange}
                      placeholder="Enter any extra required resources"
                      rows={3}
                      className="input"
                    />
                  </div>
                </>
              )}
                </>
              )}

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
                  {updating ? 'Updating...' : `Update ${selectedEditEvent.type === 'bazaar' ? 'Bazaar' : selectedEditEvent.type === 'trip' ? 'Trip' : selectedEditEvent.type === 'conference' ? 'Conference' : 'Gym Session'}`}
                </Button>
              </Modal.Footer>
            </form>
          </Modal>
        )}

      {/* Archive Event Modal */}
      {selectedArchiveEvent && (
        <Modal
          isOpen={showArchiveModal}
          onClose={handleCloseArchiveModal}
          title="Archive Event"
          description="Archived events remain accessible only to the Events Office."
          size="sm"
          closeOnOverlay={!archiving}
        >
          <div className="delete-confirmation-content">
            {archiveMessage.text && (
              <div className={`message message-${archiveMessage.type}`}>
                {archiveMessage.type === 'success' ? <Icons.success size={20} /> : <Icons.error size={20} />}
                <span>{archiveMessage.text}</span>
              </div>
            )}
            <div className="delete-warning">
              <Icons.warning size={32} />
              <p>Only past events can be archived. Archived events are hidden from all other roles.</p>
            </div>
            <div className="event-to-delete-info">
              <p><strong>Event Name:</strong> {selectedArchiveEvent.name}</p>
              <p><strong>Type:</strong> {getEventTypeLabel(selectedArchiveEvent.type)}</p>
              <p><strong>Ended On:</strong> {formatDate(selectedArchiveEvent.endDate || selectedArchiveEvent.startDate)}</p>
            </div>
            <Modal.Footer>
              <Button
                variant="secondary"
                onClick={handleCloseArchiveModal}
                disabled={archiving}
              >
                Cancel
              </Button>
              <Button
                variant="outline"
                onClick={handleArchiveEvent}
                loading={archiving}
                disabled={archiving}
              >
                {archiving ? 'Archiving...' : 'Archive Event'}
              </Button>
            </Modal.Footer>
          </div>
        </Modal>
      )}

      {/* Waitlist Management Modal */}
      {selectedWaitlistEvent && (
        <Modal
          isOpen={showWaitlistModal}
          onClose={() => {
            setShowWaitlistModal(false);
            setSelectedWaitlistEvent(null);
            // Refresh events to get updated capacity
            fetchEvents();
          }}
          title="Waitlist Management"
          description={selectedWaitlistEvent.name}
          size="large"
        >
          <WaitlistManagement
            eventType={selectedWaitlistEvent.type}
            eventId={selectedWaitlistEvent.id}
            eventName={selectedWaitlistEvent.name}
          />
        </Modal>
      )}

      {/* Registered Students Management Modal */}
      {selectedRegistrationsEvent && (
        <Modal
          isOpen={showRegistrationsModal}
          onClose={() => {
            setShowRegistrationsModal(false);
            setSelectedRegistrationsEvent(null);
            // Refresh events to get updated registration count
            fetchEvents();
          }}
          title="Registered Students"
          description={selectedRegistrationsEvent.name}
          size="large"
        >
          <RegisteredStudentsManagement
            eventType={selectedRegistrationsEvent.type}
            eventId={selectedRegistrationsEvent.id}
            eventName={selectedRegistrationsEvent.name}
          />
        </Modal>
      )}
    </div>
  );
};

export default AllEventsPage;

