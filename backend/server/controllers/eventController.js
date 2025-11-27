const Bazaar = require('../models/Bazaar');
const Trip = require('../models/Trip');
const Workshop = require('../models/Workshop');
const Conference = require('../models/Conference');
const GymSession = require('../models/GymSession');
const User = require('../models/User');
const Registration = require('../models/Registration');
const BazaarApplication = require('../models/BazaarApplication');
const BoothApplication = require('../models/BoothApplication');
const mongoose = require('mongoose');
const QRCode = require('qrcode');
const crypto = require('crypto');
const { sendCommentWarningEmail,sendVendorApplicationAcceptedEmail, sendVendorApplicationRejectedEmail } = require('../utils/emailService');

// We'll discover the existing Event Office ID from your data
let EVENT_OFFICE_OBJECT_ID = null;

/**
 * Get all events with advanced filtering and sorting - FIXED VERSION
 */
exports.getAllEventsWithFilters = async (req, res) => {
  try {
    const {
      search, // General search (name only for backward compatibility)
      name, // Search by name only
      description, // Search by description only
      location, // Search by location only
      type,
      professor,
      dateFrom,
      dateTo,
      minRating,
      sortBy = 'startDate',
      sortOrder = 'asc',
      page = 1,
      limit = 12
    } = req.query;

    console.log('🔍 Filtering events with params:', req.query);

    // Build individual queries for each event type
    const bazaarQuery = { deleted: { $ne: true } };
    const tripQuery = { deleted: { $ne: true } };
    const workshopQuery = { deleted: { $ne: true } };
    const conferenceQuery = { deleted: { $ne: true } };
    const gymSessionQuery = { deleted: { $ne: true } };

    // Apply name search filter (name field only)
    const nameSearch = name || search; // Support both 'name' and 'search' for backward compatibility
    if (nameSearch && nameSearch.trim() !== '') {
      const nameRegex = new RegExp(nameSearch.trim(), 'i');
      const nameQuery = { name: nameRegex };

      Object.assign(bazaarQuery, nameQuery);
      Object.assign(tripQuery, nameQuery);
      Object.assign(workshopQuery, nameQuery);
      Object.assign(conferenceQuery, nameQuery);
      Object.assign(gymSessionQuery, nameQuery);
    }

    // Apply description search filter (description field only)
    if (description && description.trim() !== '') {
      const descRegex = new RegExp(description.trim(), 'i');
      const descQuery = { description: descRegex };

      Object.assign(bazaarQuery, descQuery);
      Object.assign(tripQuery, descQuery);
      Object.assign(workshopQuery, descQuery);
      Object.assign(conferenceQuery, descQuery);
      Object.assign(gymSessionQuery, descQuery);
    }

    // Apply location filter (location field only)
    if (location && location.trim() !== '') {
      const locationRegex = new RegExp(location.trim(), 'i');
      
      console.log('📍 Applying location filter:', location);
      
      // Simple direct location matching for all event types
      const locationCondition = { location: locationRegex };
      
      Object.assign(bazaarQuery, locationCondition);
      Object.assign(tripQuery, locationCondition);
      Object.assign(workshopQuery, locationCondition);
      Object.assign(conferenceQuery, locationCondition);
      Object.assign(gymSessionQuery, locationCondition);
    }

    // Apply professor filter
    if (professor && professor.trim() !== '') {
      const professorRegex = new RegExp(professor.trim(), 'i');
      
      // For workshops - search in professors array
      workshopQuery.$or = [
        { professors: { $in: [professorRegex] } },
        { faculty: professorRegex }
      ];
      
      // For other event types - search in relevant fields
      bazaarQuery.$or = [
        { organizers: { $in: [professorRegex] } },
        { instructors: { $in: [professorRegex] } },
        { 'createdBy.name': professorRegex }
      ];
      
      tripQuery.$or = [
        { guides: { $in: [professorRegex] } },
        { instructors: { $in: [professorRegex] } },
        { 'createdBy.name': professorRegex }
      ];
      
      conferenceQuery.$or = [
        { speakers: { $in: [professorRegex] } },
        { organizers: { $in: [professorRegex] } },
        { 'createdBy.name': professorRegex }
      ];
      
      gymSessionQuery.$or = [
        { instructor: professorRegex },
        { 'createdBy.name': professorRegex }
      ];
    }

    // Apply date range filter
    if (dateFrom || dateTo) {
      const dateConditions = {};
      
      if (dateFrom) {
        dateConditions.$gte = new Date(dateFrom);
      }
      if (dateTo) {
        dateConditions.$lte = new Date(dateTo);
      }
      
      if (Object.keys(dateConditions).length > 0) {
        bazaarQuery.startDate = dateConditions;
        tripQuery.startDate = dateConditions;
        workshopQuery.startDate = dateConditions;
        conferenceQuery.startDate = dateConditions;
        gymSessionQuery.date = dateConditions; // Corrected for gym sessions date field
      }
    }

    // Apply rating filter
    if (minRating) {
      const minRatingNum = parseFloat(minRating);
      bazaarQuery.averageRating = { $gte: minRatingNum };
      tripQuery.averageRating = { $gte: minRatingNum };
      workshopQuery.averageRating = { $gte: minRatingNum };
      conferenceQuery.averageRating = { $gte: minRatingNum };
      gymSessionQuery.averageRating = { $gte: minRatingNum };
    }

    // Apply type filter
    // Apply type filter - FIXED VERSION (includes booths)
let eventTypesToFetch = ['bazaar', 'trip', 'workshop', 'conference', 'gymSession', 'booth'];
if (type && type !== 'all') {
  console.log(`🎯 TYPE FILTER APPLIED: Filtering to only "${type}" events`);
  eventTypesToFetch = [type];
} else if (type === '') {
  // When type is empty string (cleared filter), fetch all types
  console.log('🌐 TYPE FILTER CLEARED: Fetching all event types');
  eventTypesToFetch = ['bazaar', 'trip', 'workshop', 'conference', 'gymSession', 'booth'];
} else {
  // When type is undefined or 'all', fetch all types
  console.log('🌐 NO TYPE FILTER: Fetching all event types');
  eventTypesToFetch = ['bazaar', 'trip', 'workshop', 'conference', 'gymSession', 'booth'];
}

console.log('📋 Event types to fetch:', eventTypesToFetch);
    
    console.log('📋 Event types to fetch:', eventTypesToFetch);

    console.log('📊 Final queries for debugging:', {
      bazaarQuery,
      tripQuery, 
      workshopQuery,
      conferenceQuery,
      gymSessionQuery
    });

    // Fetch events in parallel WITHOUT sorting
    // Use a map to track which index corresponds to which event type
    const fetchPromises = [];
    const typeIndexMap = {}; // Maps event type to its index in fetchPromises
    let currentIndex = 0;
    
    if (eventTypesToFetch.includes('bazaar')) {
      console.log('🔍 Fetching bazaars with query:', bazaarQuery);
      typeIndexMap['bazaar'] = currentIndex++;
      fetchPromises.push(Bazaar.find(bazaarQuery).lean());
    }
    if (eventTypesToFetch.includes('trip')) {
      console.log('🔍 Fetching trips with query:', tripQuery);
      typeIndexMap['trip'] = currentIndex++;
      fetchPromises.push(Trip.find(tripQuery).lean());
    }
    if (eventTypesToFetch.includes('workshop')) {
      console.log('🔍 Fetching workshops with query:', workshopQuery);
      typeIndexMap['workshop'] = currentIndex++;
      fetchPromises.push(Workshop.find(workshopQuery).lean());
    }
    if (eventTypesToFetch.includes('conference')) {
      console.log('🔍 Fetching conferences with query:', conferenceQuery);
      typeIndexMap['conference'] = currentIndex++;
      fetchPromises.push(Conference.find(conferenceQuery).lean());
    }
    if (eventTypesToFetch.includes('gymSession')) {
      console.log('🔍 Fetching gym sessions with query:', gymSessionQuery);
      typeIndexMap['gymSession'] = currentIndex++;
      fetchPromises.push(GymSession.find(gymSessionQuery).lean());
    }

    const results = await Promise.all(fetchPromises);

    // Combine and format all events
    const allEvents = [];
    
    // Process bazaars
    if (typeIndexMap['bazaar'] !== undefined && results[typeIndexMap['bazaar']]) {
      const BazaarApplication = require('../models/BazaarApplication');
      
      // Fetch vendors for all bazaars
      const bazaarsWithVendors = await Promise.all(
        results[typeIndexMap['bazaar']].map(async (event) => {
          // Get all approved applications for this bazaar
          const approvedApplications = await BazaarApplication.find({
            bazaarId: event._id,
            status: 'approved',
            cancelled: { $ne: true }
          })
            .populate('vendorId', 'companyName email logo status')
            .select('vendorId boothSize attendees participationFee paymentStatus')
            .lean();

          // Format vendors list
          const vendors = approvedApplications.map(app => ({
            _id: app.vendorId?._id || app.vendorId,
            companyName: app.vendorId?.companyName || 'Unknown Vendor',
            email: app.vendorId?.email || '',
            logo: app.vendorId?.logo || null,
            boothSize: app.boothSize,
            attendees: app.attendees || [],
            participationFee: app.participationFee || 0,
            paymentStatus: app.paymentStatus || 'pending'
          }));

          return {
            id: event._id,
            kind: 'bazaar',
            name: event.name,
            description: event.description,
            location: event.location,
            startDate: event.startDate,
            endDate: event.endDate,
            status: event.status,
            capacity: event.capacity,
            registrationDeadline: event.registrationDeadline,
            createdBy: event.createdBy,
            createdAt: event.createdAt,
            updatedAt: event.updatedAt,
            averageRating: event.averageRating || 0,
            totalRatings: event.totalRatings || 0,
            totalComments: event.comments ? event.comments.length : 0,
            vendors: vendors,
            vendorCount: vendors.length
          };
        })
      );
      
      allEvents.push(...bazaarsWithVendors);
    }

    // Process trips
    if (typeIndexMap['trip'] !== undefined && results[typeIndexMap['trip']]) {
      results[typeIndexMap['trip']].forEach(event => {
        allEvents.push({
          id: event._id,
          kind: 'trip',
          name: event.name,
          description: event.description,
          location: event.location,
          startDate: event.startDate,
          endDate: event.endDate,
          status: event.status,
          capacity: event.capacity,
          price: event.price,
          registrationDeadline: event.registrationDeadline,
          createdBy: event.createdBy,
          createdAt: event.createdAt,
          updatedAt: event.updatedAt,
          averageRating: event.averageRating || 0,
          totalRatings: event.totalRatings || 0,
          totalComments: event.comments ? event.comments.length : 0
        });
      });
    }

    // Process workshops
    if (typeIndexMap['workshop'] !== undefined && results[typeIndexMap['workshop']]) {
      results[typeIndexMap['workshop']].forEach(event => {
        allEvents.push({
          id: event._id,
          kind: 'workshop',
          name: event.name,
          description: event.description,
          location: event.location,
          startDate: event.startDate,
          endDate: event.endDate,
          status: event.status,
          capacity: event.capacity,
          price: event.price || 0,
          registrationDeadline: event.registrationDeadline,
          professors: event.professors,
          faculty: event.faculty,
          agenda: event.agenda,
          requiredBudget: event.requiredBudget,
          fundingSource: event.fundingSource,
          createdBy: event.createdBy,
          createdAt: event.createdAt,
          updatedAt: event.updatedAt,
          averageRating: event.averageRating || 0,
          totalRatings: event.totalRatings || 0,
          totalComments: event.comments ? event.comments.length : 0
        });
      });
    }

    // Process conferences
    if (typeIndexMap['conference'] !== undefined && results[typeIndexMap['conference']]) {
      results[typeIndexMap['conference']].forEach(event => {
        allEvents.push({
          id: event._id,
          kind: 'conference',
          name: event.name,
          description: event.description,
          location: event.location,
          startDate: event.startDate,
          endDate: event.endDate,
          status: event.status,
          capacity: event.capacity,
          agenda: event.agenda,
          websiteLink: event.websiteLink,
          requiredBudget: event.requiredBudget,
          fundingSource: event.fundingSource,
          createdBy: event.createdBy,
          createdAt: event.createdAt,
          updatedAt: event.updatedAt,
          averageRating: event.averageRating || 0,
          totalRatings: event.totalRatings || 0,
          totalComments: event.comments ? event.comments.length : 0
        });
      });
    }

    // Process gym sessions
    if (typeIndexMap['gymSession'] !== undefined && results[typeIndexMap['gymSession']]) {
      results[typeIndexMap['gymSession']].forEach(event => {
        allEvents.push({
          id: event._id,
          kind: 'gymSession',
          name: event.name,
          description: event.description,
          location: event.location,
          startDate: event.date,
          endDate: event.date,
          status: event.status,
          startTime: event.startTime,
          endTime: event.endTime,
          duration: event.duration,
          instructor: event.instructor,
          maxParticipants: event.maxParticipants,
          createdBy: event.createdBy,
          createdAt: event.createdAt,
          updatedAt: event.updatedAt,
          averageRating: event.averageRating || 0,
          totalRatings: event.totalRatings || 0,
          totalComments: event.comments ? event.comments.length : 0
        });
      });
    }

    // Process booths (approved booth applications)
    if (eventTypesToFetch.includes('booth')) {
      let boothFilter = { status: 'approved', cancelled: { $ne: true } };
      
      // Apply location filter if provided
      if (location && location.trim() !== '') {
        boothFilter.boothLocation = { $regex: location.trim(), $options: 'i' };
      }
      
      // Apply search filter if provided (search by location or vendor name)
      const nameSearch = name || search;
      if (nameSearch && nameSearch.trim() !== '') {
        boothFilter.$or = [
          { boothLocation: { $regex: nameSearch.trim(), $options: 'i' } }
        ];
      }
      
      // Apply date range filter for booths
      if (dateFrom || dateTo) {
        boothFilter.createdAt = {};
        if (dateFrom) {
          boothFilter.createdAt.$gte = new Date(dateFrom);
        }
        if (dateTo) {
          boothFilter.createdAt.$lte = new Date(dateTo);
        }
      }
      
      try {
        const booths = await BoothApplication.find(boothFilter)
          .populate('vendorId', 'companyName email')
          .select('vendorId boothSize durationWeeks boothLocation status createdAt updatedAt attendees')
          .lean();
        
        console.log(`🏪 Found ${booths.length} booths`);
        
        // Transform booth applications into event format
        booths.forEach(booth => {
          // Calculate start and end dates based on creation date and duration
          const startDate = new Date(booth.createdAt);
          const endDate = new Date(startDate);
          endDate.setDate(endDate.getDate() + (booth.durationWeeks * 7));
          
          const companyName = booth.vendorId?.companyName || 'Unknown Vendor';
          const boothName = `${companyName} - Booth at ${booth.boothLocation}`;
          
          allEvents.push({
            id: booth._id.toString(),
            kind: 'booth',
            name: boothName,
            description: `Standalone booth (${booth.boothSize}) at ${booth.boothLocation}. Duration: ${booth.durationWeeks} week(s).`,
            startDate: startDate,
            endDate: endDate,
            location: booth.boothLocation,
            status: booth.status,
            boothSize: booth.boothSize,
            durationWeeks: booth.durationWeeks,
            vendor: companyName,
            createdAt: booth.createdAt,
            updatedAt: booth.updatedAt,
            averageRating: 0,
            totalRatings: 0,
            attendees: booth.attendees || []
          });
        });
      } catch (boothError) {
        console.error('Error fetching booths:', boothError);
      }
    }

    // ========== FIXED SORTING LOGIC ==========
    console.log(`🔄 Sorting ${allEvents.length} events by ${sortBy} in ${sortOrder} order`);

    allEvents.sort((a, b) => {
      let aValue, bValue;
      
      // Map the sort field to the actual field in the event objects
      switch (sortBy) {
        case 'startDate':
          aValue = a.startDate;
          bValue = b.startDate;
          break;
        case 'name':
          aValue = a.name?.toLowerCase() || '';
          bValue = b.name?.toLowerCase() || '';
          break;
        case 'averageRating':
          aValue = a.averageRating || 0;
          bValue = b.averageRating || 0;
          break;
        case 'createdAt':
          aValue = a.createdAt;
          bValue = b.createdAt;
          break;
        default:
          aValue = a.startDate;
          bValue = b.startDate;
      }
      
      // Handle null/undefined values
      if (aValue == null) aValue = sortOrder === 'desc' ? -Infinity : Infinity;
      if (bValue == null) bValue = sortOrder === 'desc' ? -Infinity : Infinity;
      
      // For dates
      if (aValue instanceof Date && bValue instanceof Date) {
        const timeDiff = aValue.getTime() - bValue.getTime();
        return sortOrder === 'desc' ? -timeDiff : timeDiff;
      }
      
      // For strings
      if (typeof aValue === 'string' && typeof bValue === 'string') {
        const stringCompare = aValue.localeCompare(bValue);
        return sortOrder === 'desc' ? -stringCompare : stringCompare;
      }
      
      // For numbers
      const numDiff = (aValue || 0) - (bValue || 0);
      return sortOrder === 'desc' ? -numDiff : numDiff;
    });

    console.log(`✅ Found ${allEvents.length} events after filtering and sorting`);

    // Apply pagination
    const pageNum = parseInt(page);
    const limitNum = parseInt(limit);
    const startIndex = (pageNum - 1) * limitNum;
    const endIndex = startIndex + limitNum;
    const paginatedEvents = allEvents.slice(startIndex, endIndex);

    res.json({
      success: true,
      message: 'Events fetched successfully with filters',
      events: paginatedEvents,
      total: allEvents.length,
      page: pageNum,
      limit: limitNum,
      totalPages: Math.ceil(allEvents.length / limitNum),
      filters: {
        search,
        type,
        location,
        professor,
        dateFrom,
        dateTo,
        minRating,
        sortBy,
        sortOrder
      }
    });

  } catch (error) {
    console.error('❌ Error filtering events:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch events',
      error: error.message
    });
  }
};

// ========== EVENT RATINGS & COMMENTS FUNCTIONS ========== //

// Helper function to check if user attended an event
const checkUserAttendance = async (userId, eventId, eventType) => {
  try {
    let Model;
    switch (eventType) {
      case 'bazaar':
        Model = Bazaar;
        break;
      case 'trip':
        Model = Trip;
        break;
      case 'workshop':
        Model = Workshop;
        break;
      case 'conference':
        Model = Conference;
        break;
      case 'gymSession':
        Model = GymSession;
        break;
      default:
        return false;
    }
    
    const event = await Model.findById(eventId);
    if (!event) return false;

    const userIdStr = userId.toString();
    
    // First, check if user is in the event's attendance arrays
    let isInAttendanceArray = false;
    switch (eventType) {
      case 'bazaar':
        isInAttendanceArray = event.attendees && event.attendees.includes(userIdStr);
        break;
      case 'trip':
        isInAttendanceArray = event.participants && event.participants.includes(userIdStr);
        break;
      case 'workshop':
        isInAttendanceArray = event.registeredUsers && event.registeredUsers.includes(userIdStr);
        break;
      case 'conference':
        isInAttendanceArray = event.attendees && event.attendees.includes(userIdStr);
        break;
      case 'gymSession':
        isInAttendanceArray = event.registeredUsers && event.registeredUsers.includes(userIdStr);
        break;
      default:
        isInAttendanceArray = false;
    }
    
    // If user is in attendance array, return true
    if (isInAttendanceArray) {
      return true;
    }
    
    // Otherwise, check if user has a registration record
    // For paid events, check for 'completed' payment status
    // For free events, check for 'pending' or 'completed' payment status
    const registration = await Registration.findOne({
      userId: userId,
      eventId: eventId,
      kind: eventType
    });
    
    if (registration) {
      // If registration exists and is not cancelled, consider user as registered/attended
      // Allow reviews if payment is completed, or if event is free (pending is ok)
      if (registration.paymentStatus === 'completed') {
        return true;
      }
      // For free events (amount = 0), pending status is acceptable
      if (registration.amount === 0 && registration.paymentStatus === 'pending') {
        return true;
      }
      // Also allow if payment status is pending and there's no cancellation
      if (registration.paymentStatus === 'pending' && !registration.cancelledAt) {
        return true;
      }
    }
    
    return false;
  } catch (error) {
    console.error('Error checking attendance:', error);
    return false;
  }
};

// Rate an event
const rateEvent = async (req, res) => {
  try {
    const { eventType, eventId } = req.params;
    const { rating, comment } = req.body;
    const userId = req.user._id;

    console.log(`⭐ Rating event: ${eventType}/${eventId} by user ${userId}`);

    if (!rating || rating < 1 || rating > 5) {
      return res.status(400).json({ 
        success: false,
        message: 'Rating must be between 1 and 5' 
      });
    }

    // Get the appropriate model based on event type
    let Model;
    switch (eventType) {
      case 'bazaar':
        Model = Bazaar;
        break;
      case 'trip':
        Model = Trip;
        break;
      case 'workshop':
        Model = Workshop;
        break;
      case 'conference':
        Model = Conference;
        break;
      case 'gymSession':
        Model = GymSession;
        break;
      default:
        return res.status(400).json({ 
          success: false,
          message: 'Invalid event type' 
        });
    }

    // Find the event
    const event = await Model.findById(eventId);
    if (!event) {
      return res.status(404).json({ 
        success: false,
        message: 'Event not found' 
      });
    }

    // Check if user has attended the event
    const hasAttended = await checkUserAttendance(userId, eventId, eventType);
    if (!hasAttended) {
      return res.status(403).json({ 
        success: false,
        message: 'You can only rate events you have attended' 
      });
    }

    // Check if user already rated this event
    const existingRatingIndex = event.ratings.findIndex(
      r => r.userId.toString() === userId.toString()
    );
    
    let message;
    if (existingRatingIndex > -1) {
      // Update existing rating
      event.ratings[existingRatingIndex].rating = rating;
      event.ratings[existingRatingIndex].comment = comment || '';
      event.ratings[existingRatingIndex].createdAt = new Date();
      message = 'Rating updated successfully';
    } else {
      // Add new rating
      event.ratings.push({
        userId: userId.toString(),
        rating,
        comment: comment || '',
        createdAt: new Date()
      });
      message = 'Rating added successfully';
    }

    // Recalculate average rating
    const totalRatings = event.ratings.length;
    const sumRatings = event.ratings.reduce((sum, r) => sum + r.rating, 0);
    event.averageRating = totalRatings > 0 ? (sumRatings / totalRatings) : 0;
    event.totalRatings = totalRatings;

    await event.save();

    console.log(`✅ ${message} for event: ${event.name}`);

    res.json({
      success: true,
      message,
      averageRating: event.averageRating,
      totalRatings: event.totalRatings,
      userRating: rating
    });

  } catch (error) {
    console.error('❌ Error rating event:', error);
    res.status(500).json({ 
      success: false,
      message: 'Server error rating event', 
      error: error.message 
    });
  }
};

// Add comment to an event
const commentOnEvent = async (req, res) => {
  try {
    const { eventType, eventId } = req.params;
    const { comment } = req.body;
    const userId = req.user._id;

    console.log(`💬 Commenting on event: ${eventType}/${eventId} by user ${userId}`);

    if (!comment || comment.trim().length === 0) {
      return res.status(400).json({ 
        success: false,
        message: 'Comment cannot be empty' 
      });
    }

    // Get the appropriate model based on event type
    let Model;
    switch (eventType) {
      case 'bazaar':
        Model = Bazaar;
        break;
      case 'trip':
        Model = Trip;
        break;
      case 'workshop':
        Model = Workshop;
        break;
      case 'conference':
        Model = Conference;
        break;
      case 'gymSession':
        Model = GymSession;
        break;
      default:
        return res.status(400).json({ 
          success: false,
          message: 'Invalid event type' 
        });
    }

    const event = await Model.findById(eventId);
    if (!event) {
      return res.status(404).json({ 
        success: false,
        message: 'Event not found' 
      });
    }

    // Check if user has attended the event
    const hasAttended = await checkUserAttendance(userId, eventId, eventType);
    if (!hasAttended) {
      return res.status(403).json({ 
        success: false,
        message: 'You can only comment on events you have attended' 
      });
    }

    // Add comment
    if (!event.comments) {
      event.comments = [];
    }

    event.comments.push({
      userId: userId.toString(),
      comment: comment.trim(),
      createdAt: new Date()
    });

    event.totalComments = event.comments.length;

    await event.save();

    console.log(`✅ Comment added successfully for event: ${event.name}`);

    res.json({
      success: true,
      message: 'Comment added successfully',
      comment: {
        userId: userId.toString(),
        comment: comment.trim(),
        createdAt: new Date()
      },
      totalComments: event.totalComments
    });

  } catch (error) {
    console.error('❌ Error adding comment:', error);
    res.status(500).json({ 
      success: false,
      message: 'Server error adding comment', 
      error: error.message 
    });
  }
};

// Get user's rating for an event
const getUserRating = async (req, res) => {
  try {
    const { eventType, eventId } = req.params;
    const userId = req.user._id;

    console.log(`🔍 Getting user rating for: ${eventType}/${eventId} by user ${userId}`);

    let Model;
    switch (eventType) {
      case 'bazaar':
        Model = Bazaar;
        break;
      case 'trip':
        Model = Trip;
        break;
      case 'workshop':
        Model = Workshop;
        break;
      case 'conference':
        Model = Conference;
        break;
      case 'gymSession':
        Model = GymSession;
        break;
      default:
        return res.status(400).json({ 
          success: false,
          message: 'Invalid event type' 
        });
    }

    const event = await Model.findById(eventId);
    if (!event) {
      return res.status(404).json({ 
        success: false,
        message: 'Event not found' 
      });
    }

    const userRating = event.ratings.find(
      r => r.userId.toString() === userId.toString()
    );

    // Check if user has attended
    const hasAttended = await checkUserAttendance(userId, eventId, eventType);

    res.json({
      success: true,
      hasAttended,
      hasRated: !!userRating,
      rating: userRating ? {
        rating: userRating.rating,
        comment: userRating.comment,
        createdAt: userRating.createdAt
      } : null,
      canRate: hasAttended && !userRating
    });

  } catch (error) {
    console.error('❌ Error fetching user rating:', error);
    res.status(500).json({ 
      success: false,
      message: 'Server error fetching user rating', 
      error: error.message 
    });
  }
};

// Get event reviews (ratings and comments)
const getEventReviews = async (req, res) => {
  try {
    const { eventType, eventId } = req.params;

    console.log(`📊 Getting reviews for: ${eventType}/${eventId}`);

    let Model;
    switch (eventType) {
      case 'bazaar':
        Model = Bazaar;
        break;
      case 'trip':
        Model = Trip;
        break;
      case 'workshop':
        Model = Workshop;
        break;
      case 'conference':
        Model = Conference;
        break;
      case 'gymSession':
        Model = GymSession;
        break;
      default:
        return res.status(400).json({ 
          success: false,
          message: 'Invalid event type' 
        });
    }

    const event = await Model.findById(eventId);
    if (!event) {
      console.log(`❌ Event not found: ${eventType}/${eventId}`);
      return res.status(404).json({ 
        success: false,
        message: 'Event not found' 
      });
    }

    console.log(`📊 Found event: ${event.name || 'Unnamed'} (${event._id})`);
    console.log(`📊 Event ratings field exists: ${event.ratings !== undefined}, type: ${typeof event.ratings}`);
    console.log(`📊 Event comments field exists: ${event.comments !== undefined}, type: ${typeof event.comments}`);

    // Ensure ratings and comments exist and are arrays
    const ratings = (event.ratings !== undefined && event.ratings !== null && Array.isArray(event.ratings)) ? event.ratings : [];
    const comments = (event.comments !== undefined && event.comments !== null && Array.isArray(event.comments)) ? event.comments : [];

    console.log(`📊 Event has ${ratings.length} ratings and ${comments.length} comments`);

    // Fetch user information for ratings
    let ratingsWithUserInfo = [];
    try {
      if (ratings.length > 0) {
        const ratingPromises = ratings.map(async (r) => {
          try {
            if (!r || !r.userId) {
              console.warn('⚠️ Rating missing userId:', r);
              return null;
            }
            const user = await User.findById(r.userId).select('firstName lastName email');
            return {
              _id: r._id || r.id || String(r.userId),
              userId: r.userId,
              userName: user ? `${user.firstName || ''} ${user.lastName || ''}`.trim() || 'Unknown User' : 'Unknown User',
              userEmail: user ? user.email : '',
              rating: r.rating || 0,
              comment: r.comment || '',
              createdAt: r.createdAt || new Date()
            };
          } catch (err) {
            console.error('Error fetching user for rating:', err);
            return {
              _id: r._id || r.id || String(r.userId),
              userId: r.userId,
              userName: 'Unknown User',
              userEmail: '',
              rating: r.rating || 0,
              comment: r.comment || '',
              createdAt: r.createdAt || new Date()
            };
          }
        });
        const ratingResults = await Promise.all(ratingPromises);
        ratingsWithUserInfo = ratingResults.filter(r => r !== null);
      }
    } catch (err) {
      console.error('❌ Error processing ratings:', err);
      ratingsWithUserInfo = [];
    }

    // Fetch user information for comments
    let commentsWithUserInfo = [];
    try {
      if (comments.length > 0) {
        const commentPromises = comments.map(async (c) => {
          try {
            if (!c || !c.userId) {
              console.warn('⚠️ Comment missing userId:', c);
              return null;
            }
            const user = await User.findById(c.userId).select('firstName lastName email');
            return {
              _id: c._id || c.id || String(c.userId),
              userId: c.userId,
              userName: user ? `${user.firstName || ''} ${user.lastName || ''}`.trim() || 'Unknown User' : 'Unknown User',
              userEmail: user ? user.email : '',
              comment: c.comment || '',
              createdAt: c.createdAt || new Date()
            };
          } catch (err) {
            console.error('Error fetching user for comment:', err);
            return {
              _id: c._id || c.id || String(c.userId),
              userId: c.userId,
              userName: 'Unknown User',
              userEmail: '',
              comment: c.comment || '',
              createdAt: c.createdAt || new Date()
            };
          }
        });
        const commentResults = await Promise.all(commentPromises);
        commentsWithUserInfo = commentResults.filter(c => c !== null);
      }
    } catch (err) {
      console.error('❌ Error processing comments:', err);
      commentsWithUserInfo = [];
    }

    res.json({
      success: true,
      event: {
        _id: event._id,
        name: event.name || 'Unnamed Event',
        type: eventType,
        averageRating: event.averageRating || 0,
        totalRatings: event.totalRatings || ratingsWithUserInfo.length,
        totalComments: commentsWithUserInfo.length
      },
      ratings: ratingsWithUserInfo,
      comments: commentsWithUserInfo
    });

  } catch (error) {
    console.error('❌ Error fetching reviews:', error);
    console.error('❌ Error stack:', error.stack);
    res.status(500).json({ 
      success: false,
      message: 'Server error fetching reviews', 
      error: error.message,
      stack: process.env.NODE_ENV === 'development' ? error.stack : undefined
    });
  }
};

// Mark attendance for an event (for testing/demo purposes)
const markAttendance = async (req, res) => {
  try {
    const { eventType, eventId } = req.params;
    const userId = req.user._id;

    console.log(`🎯 Marking attendance for: ${eventType}/${eventId} by user ${userId}`);

    let Model;
    switch (eventType) {
      case 'bazaar':
        Model = Bazaar;
        break;
      case 'trip':
        Model = Trip;
        break;
      case 'workshop':
        Model = Workshop;
        break;
      case 'conference':
        Model = Conference;
        break;
      case 'gymSession':
        Model = GymSession;
        break;
      default:
        return res.status(400).json({ 
          success: false,
          message: 'Invalid event type' 
        });
    }

    const event = await Model.findById(eventId);
    if (!event) {
      return res.status(404).json({ 
        success: false,
        message: 'Event not found' 
      });
    }

    // Add user to attendees/participants based on event type
    const userIdStr = userId.toString();
    let updated = false;

    switch (eventType) {
      case 'bazaar':
      case 'conference':
        if (!event.attendees.includes(userIdStr)) {
          event.attendees.push(userIdStr);
          updated = true;
        }
        break;
      case 'trip':
        if (!event.participants.includes(userIdStr)) {
          event.participants.push(userIdStr);
          updated = true;
        }
        break;
      case 'workshop':
      case 'gymSession':
        if (!event.registeredUsers.includes(userIdStr)) {
          event.registeredUsers.push(userIdStr);
          updated = true;
        }
        break;
    }

    if (updated) {
      await event.save();
      console.log(`✅ Attendance marked for: ${event.name}`);
      res.json({
        success: true,
        message: 'Attendance marked successfully',
        event: event.name
      });
    } else {
      res.json({
        success: true,
        message: 'User already marked as attended',
        event: event.name
      });
    }

  } catch (error) {
    console.error('❌ Error marking attendance:', error);
    res.status(500).json({ 
      success: false,
      message: 'Server error marking attendance', 
      error: error.message 
    });
  }
};

// ========== IMPROVED MIDDLEWARE ========== //

const verifyEventOffice = async (req, res, next) => {
  try {
    console.log('🔐 [verifyEventOffice] Verifying Event Office access...');
    console.log('🔐 [verifyEventOffice] Path:', req.path, 'Method:', req.method);
    
    const auth = req.headers.authorization || '';
    let sessionId = null;

    // Accept: "Session <id>" OR "Bearer <id>" OR "x-session-id" header OR "session-id" header
    if (auth.startsWith('Session ')) sessionId = auth.slice(8).trim();
    else if (auth.startsWith('Bearer ')) sessionId = auth.slice(7).trim();
    else if (req.headers['x-session-id']) sessionId = String(req.headers['x-session-id']).trim();
    else if (req.headers['session-id']) sessionId = String(req.headers['session-id']).trim();

    console.log('🔐 [verifyEventOffice] Extracted session ID:', sessionId ? `${sessionId.substring(0, 10)}...` : 'None');

    if (!sessionId) {
      console.log('❌ [verifyEventOffice] No session ID found');
      return res.status(401).json({ message: 'Missing Authorization token or session id' });
    }

    // Check in-memory session store first (for hardcoded event_office accounts)
    const { getSession, HARDCODED_ADMINS } = require('../middleware/sessionStore');
    const sessionData = getSession(sessionId);
    
    if (sessionData) {
      console.log('🔐 [verifyEventOffice] Session data found:', sessionData.email, sessionData.role);
      
      // Check if it's a hardcoded event_office account
      const hardcodedUser = HARDCODED_ADMINS[sessionData.email];
      if (hardcodedUser && (hardcodedUser.role === 'event_office' || sessionData.role === 'event_office')) {
        req.user = {
          _id: hardcodedUser._id || new mongoose.Types.ObjectId(),
          firstName: hardcodedUser.firstName || 'Event',
          lastName: hardcodedUser.lastName || 'Office',
          email: hardcodedUser.email || 'events@guc.edu.eg',
          role: 'event_office'
        };
        console.log('✅ [verifyEventOffice] Hardcoded Event Office authorized:', req.user.email);
        return next();
      }
      
      // If not hardcoded, try database lookup
      if (sessionData.role === 'event_office') {
        try {
          const User = require('../models/User');
          const user = await User.findOne({ 
            email: sessionData.email,
            role: 'event_office',
            sessionId: sessionId
          }).select('_id firstName lastName email role');
          
          if (user) {
            req.user = {
              _id: user._id,
              firstName: user.firstName,
              lastName: user.lastName,
              email: user.email,
              role: user.role
            };
            console.log('✅ [verifyEventOffice] Database Event Office authorized:', req.user.email);
            return next();
          }
        } catch (dbErr) {
          console.log('⚠️ [verifyEventOffice] Database lookup failed:', dbErr.message);
        }
      }
    }

    // 2) Try DB User session lookup
    console.log('🔐 [verifyEventOffice] Looking up Event Office user by sessionId...');
    const User = require('../models/User');
    const user = await User.findOne({ 
      sessionId: sessionId,
      role: 'event_office'
    }).select('_id firstName lastName email role');
    
    if (user) {
      req.user = {
        _id: user._id,
        firstName: user.firstName,
        lastName: user.lastName,
        email: user.email,
        role: user.role
      };
      console.log('✅ [verifyEventOffice] Event Office user authenticated:', user.email);
      return next();
    }

    console.log('❌ [verifyEventOffice] No Event Office user found for session');
    return res.status(401).json({ message: 'Invalid or expired session. Event Office access required.' });

  } catch (err) {
    console.error('❌ [verifyEventOffice] Authorization error:', err);
    return res.status(401).json({ 
      message: 'Invalid or expired session. Event Office access required.',
      error: err.message 
    });
  }
};

// Simple version for testing
const verifyEventOfficeSimple = (req, res, next) => {
  console.log('🔐 Simple Event Office verification...');
  
  const eventOfficeUser = {
    _id: new mongoose.Types.ObjectId('661c0a1e4f5a8e001a8b7c3d'),
    email: 'events@guc.edu.eg',
    role: 'events_office',
    name: 'Events Office System'
  };

  req.user = eventOfficeUser;
  console.log('✅ Event Office authorized (simple mode)');
  next();
};

// ========== BAZAAR FUNCTIONS ========== //
const createBazaar = async (req, res) => {
  try {
    const { name, startDate, endDate, location, description, registrationDeadline, allowedRoles } = req.body;

    if (!name || !startDate || !endDate || !location || !description || !registrationDeadline) {
      return res.status(400).json({ 
        error: 'All fields are required' 
      });
    }

    const bazaar = new Bazaar({
      name: name.trim(),
      startDate: new Date(startDate),
      endDate: new Date(endDate),
      location: location.trim(),
      description: description.trim(),
      registrationDeadline: new Date(registrationDeadline),
      createdBy: req.user._id.toString(),
      status: 'active',
      allowedRoles: allowedRoles || []
    });

    await bazaar.save();

    // Requirement 57: Notify all users about new event
    try {
      const notificationController = require('./notificationController');
      await notificationController.createNotificationsForAllUsers(
        'new_event',
        'New Event: Bazaar',
        `A new bazaar "${bazaar.name}" has been created. Check it out!`,
        'bazaar',
        bazaar._id.toString(),
        { eventName: bazaar.name, eventType: 'bazaar' }
      );
    } catch (notifError) {
      console.error('Error sending new event notification:', notifError);
      // Don't fail the request if notification fails
    }

    return res.status(201).json({
      message: 'Bazaar created successfully',
      bazaar
    });

  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};


const getBazaars = async (req, res) => {
  try {
    console.log('📋 Fetching bazaars...');
    const bazaars = await Bazaar.find().sort({ createdAt: -1 });
    
    console.log(`✅ Found ${bazaars.length} bazaars`);
    
    res.status(200).json({ 
      message: 'Bazaars fetched successfully',
      bazaars 
    });
  } catch (err) {
    console.error('❌ Error fetching bazaars:', err);
    res.status(500).json({ error: 'Server error fetching bazaars: ' + err.message });
  }
};

const editBazaar = async (req, res) => {
  try {
    const bazaarId = req.params.id;
    console.log('✏️ Editing bazaar with ID:', bazaarId);
    
    const { name, startDate, endDate, location, description, registrationDeadline } = req.body;

    const bazaar = await Bazaar.findById(bazaarId);
    if (!bazaar) {
      return res.status(404).json({ error: 'Bazaar not found' });
    }

    if (new Date(bazaar.startDate) <= new Date()) {
      return res.status(400).json({ error: 'Cannot edit bazaar that has already started' });
    }

    if (name) bazaar.name = name.trim();
    if (startDate) bazaar.startDate = new Date(startDate);
    if (endDate) bazaar.endDate = new Date(endDate);
    if (location) bazaar.location = location.trim();
    if (description) bazaar.description = description.trim();
    if (registrationDeadline) bazaar.registrationDeadline = new Date(registrationDeadline);

    await bazaar.save();
    console.log('✅ Bazaar updated successfully:', bazaar.name);

    res.json({
      message: 'Bazaar updated successfully',
      bazaar: bazaar
    });
  } catch (error) {
    console.error('❌ Error updating bazaar:', error);
    res.status(500).json({ error: error.message });
  }
};

// ========== TRIP FUNCTIONS ========== //

const createTrip = async (req, res) => {
  try {
    console.log('📦 Creating trip with data:', req.body);

    const { name, location, price, startDate, endDate, description, capacity, registrationDeadline, allowedRoles } = req.body;

    if (!name || !location || !price || !startDate || !endDate || !description || !capacity || !registrationDeadline) {
      return res.status(400).json({ 
        error: 'All fields are required: name, location, price, startDate, endDate, description, capacity, registrationDeadline' 
      });
    }

    const start = new Date(startDate);
    const end = new Date(endDate);
    const deadline = new Date(registrationDeadline);
    
    if (start >= end) {
      return res.status(400).json({ error: 'End date must be after start date' });
    }
    
    if (deadline >= start) {
      return res.status(400).json({ error: 'Registration deadline must be before start date' });
    }
    
    if (price < 0) {
      return res.status(400).json({ error: 'Price cannot be negative' });
    }
    
    if (capacity < 1) {
      return res.status(400).json({ error: 'Capacity must be at least 1' });
    }

    const trip = new Trip({
      name: name.trim(),
      location: location.trim(),
      price: parseFloat(price),
      startDate: start,
      endDate: end,
      description: description.trim(),
      capacity: parseInt(capacity),
      registrationDeadline: deadline,
      createdBy: req.user._id.toString(),
      status: 'active',
      allowedRoles: allowedRoles || []
    });

    await trip.save();
    console.log('✅ Trip created successfully:', trip.name);

    // Requirement 57: Notify all users about new event
    try {
      const notificationController = require('./notificationController');
      await notificationController.createNotificationsForAllUsers(
        'new_event',
        'New Event: Trip',
        `A new trip "${trip.name}" has been created. Check it out!`,
        'trip',
        trip._id.toString(),
        { eventName: trip.name, eventType: 'trip' }
      );
    } catch (notifError) {
      console.error('Error sending new event notification:', notifError);
      // Don't fail the request if notification fails
    }

    res.status(201).json({
      message: 'Trip created successfully',
      trip: trip
    });

  } catch (err) {
    console.error('❌ Error creating trip:', err);
    if (err.name === 'ValidationError') {
      return res.status(400).json({ error: 'Invalid data provided: ' + err.message });
    }
    res.status(500).json({ error: 'Server error creating trip: ' + err.message });
  }
};

const getTrips = async (req, res) => {
  try {
    console.log('📋 Fetching trips...');
    const trips = await Trip.find().sort({ createdAt: -1 });
    
    console.log(`✅ Found ${trips.length} trips`);
    
    res.status(200).json({ 
      message: 'Trips fetched successfully',
      trips 
    });
  } catch (err) {
    console.error('❌ Error fetching trips:', err);
    res.status(500).json({ error: 'Server error fetching trips: ' + err.message });
  }
};

const editTrip = async (req, res) => {
  try {
    const tripId = req.params.id;
    console.log('✏️ Editing trip with ID:', tripId);
    
    const { name, location, price, startDate, endDate, description, capacity, registrationDeadline } = req.body;

    const trip = await Trip.findById(tripId);
    if (!trip) {
      return res.status(404).json({ error: 'Trip not found' });
    }

    if (new Date(trip.startDate) <= new Date()) {
      return res.status(400).json({ error: 'Cannot edit trip that has already started' });
    }

    if (name) trip.name = name.trim();
    if (location) trip.location = location.trim();
    if (price) trip.price = parseFloat(price);
    if (startDate) trip.startDate = new Date(startDate);
    if (endDate) trip.endDate = new Date(endDate);
    if (description) trip.description = description.trim();
    if (capacity) trip.capacity = parseInt(capacity);
    if (registrationDeadline) trip.registrationDeadline = new Date(registrationDeadline);

    await trip.save();
    console.log('✅ Trip updated successfully:', trip.name);

    res.json({
      message: 'Trip updated successfully',
      trip: trip
    });
  } catch (error) {
    console.error('❌ Error updating trip:', error);
    res.status(500).json({ error: error.message });
  }
};

// ========== WORKSHOP APPROVAL FUNCTIONS ========== //

const getPendingWorkshops = async (req, res) => {
  try {
    console.log('📋 Fetching pending workshops for Events Office...');
    
    const workshops = await Workshop.find({ 
      status: 'pending'
    }).sort({ createdAt: -1 });

    console.log(`✅ Found ${workshops.length} pending workshops`);
    
    res.status(200).json({ 
      message: 'Pending workshops fetched successfully',
      workshops 
    });
  } catch (err) {
    console.error('❌ Error fetching pending workshops:', err);
    res.status(500).json({ error: 'Server error fetching pending workshops: ' + err.message });
  }
};

const getWorkshopsNeedingRevision = async (req, res) => {
  try {
    console.log('📋 Fetching workshops needing revision...');
    
    const workshops = await Workshop.find({ 
      status: 'needs_revision'
    }).sort({ lastEditedAt: -1 });

    console.log(`✅ Found ${workshops.length} workshops needing revision`);
    
    res.status(200).json({ 
      message: 'Workshops needing revision fetched successfully',
      workshops 
    });
  } catch (err) {
    console.error('❌ Error fetching workshops needing revision:', err);
    res.status(500).json({ error: 'Server error fetching workshops needing revision: ' + err.message });
  }
};

const approveWorkshop = async (req, res) => {
  try {
    const workshopId = req.params.id;
    console.log('✅ Accepting workshop with ID:', workshopId);
    
    const workshop = await Workshop.findById(workshopId);
    if (!workshop) {
      return res.status(404).json({ error: 'Workshop not found' });
    }

    if (workshop.status !== 'pending' && workshop.status !== 'needs_revision') {
      return res.status(400).json({ error: 'Workshop is not pending approval' });
    }

    workshop.status = 'approved';
    workshop.approvedBy = req.user._id.toString();
    workshop.isPublished = true;
    workshop.approvedAt = Date.now();
    workshop.rejectionReason = undefined;
    workshop.revisionNotes = undefined;
    workshop.lastEditedBy = 'events_office';
    
    await workshop.save();
    console.log('✅ Workshop accepted, published, and LOCKED:', workshop.name);

    // Requirement 44: Notify professor when workshop is approved
    try {
      const notificationController = require('./notificationController');
      const mongoose = require('mongoose');
      // Convert string ID to ObjectId if needed
      const professorId = mongoose.Types.ObjectId.isValid(workshop.createdBy) 
        ? workshop.createdBy 
        : new mongoose.Types.ObjectId(workshop.createdBy);
      
      await notificationController.createNotification(
        professorId,
        'workshop_approved',
        'Workshop Approved',
        `Your workshop "${workshop.name}" has been approved and published.`,
        'workshop',
        workshop._id.toString(),
        { workshopName: workshop.name }
      );
    } catch (notifError) {
      console.error('Error sending workshop approval notification:', notifError);
      // Don't fail the request if notification fails
    }

    res.json({
      message: 'Workshop accepted and published successfully. Professor can no longer edit.',
      workshop: workshop
    });
  } catch (error) {
    console.error('❌ Error accepting workshop:', error);
    res.status(500).json({ error: error.message });
  }
};

const rejectWorkshop = async (req, res) => {
  try {
    const workshopId = req.params.id;
    const { rejectionReason } = req.body;
    console.log('❌ Rejecting workshop with ID:', workshopId);
    
    const workshop = await Workshop.findById(workshopId);
    if (!workshop) {
      return res.status(404).json({ error: 'Workshop not found' });
    }

    if (!rejectionReason) {
      return res.status(400).json({ error: 'Rejection reason is required' });
    }

    workshop.status = 'rejected';
    workshop.rejectionReason = rejectionReason.trim();
    workshop.approvedBy = req.user._id.toString();
    workshop.isPublished = false;
    workshop.revisionNotes = undefined;
    workshop.lastEditedBy = 'events_office';
    
    await workshop.save();
    console.log('✅ Workshop rejected:', workshop.name);

    // Requirement 44: Notify professor when workshop is rejected
    try {
      const notificationController = require('./notificationController');
      const mongoose = require('mongoose');
      // Convert string ID to ObjectId if needed
      const professorId = mongoose.Types.ObjectId.isValid(workshop.createdBy) 
        ? workshop.createdBy 
        : new mongoose.Types.ObjectId(workshop.createdBy);
      
      await notificationController.createNotification(
        professorId,
        'workshop_rejected',
        'Workshop Rejected',
        `Your workshop "${workshop.name}" has been rejected. Reason: ${rejectionReason.trim()}`,
        'workshop',
        workshop._id.toString(),
        { workshopName: workshop.name, rejectionReason: rejectionReason.trim() }
      );
    } catch (notifError) {
      console.error('Error sending workshop rejection notification:', notifError);
      // Don't fail the request if notification fails
    }

    res.json({
      message: 'Workshop rejected successfully',
      workshop: workshop
    });
  } catch (error) {
    console.error('❌ Error rejecting workshop:', error);
    res.status(500).json({ error: error.message });
  }
};

const requestWorkshopEdits = async (req, res) => {
  try {
    const workshopId = req.params.id;
    const { revisionNotes } = req.body;
    console.log('✏️ Requesting edits for workshop with ID:', workshopId);
    
    const workshop = await Workshop.findById(workshopId);
    if (!workshop) {
      return res.status(404).json({ error: 'Workshop not found' });
    }

    if (!revisionNotes) {
      return res.status(400).json({ error: 'Revision notes are required' });
    }

    workshop.status = 'needs_revision';
    workshop.revisionNotes = revisionNotes.trim();
    workshop.approvedBy = req.user._id.toString();
    workshop.isPublished = false;
    workshop.rejectionReason = undefined;
    workshop.lastEditedBy = 'events_office';
    workshop.lastEditedAt = new Date();
    
    await workshop.save();
    console.log('✅ Edit request sent to professor for workshop:', workshop.name);

    res.json({
      message: 'Edit request sent successfully. Professor can now make changes.',
      workshop: workshop
    });
  } catch (error) {
    console.error('❌ Error requesting workshop edits:', error);
    res.status(500).json({ error: error.message });
  }
};

// ========== CONFERENCE FUNCTIONS ========== //

const createConference = async (req, res) => {
  try {
    console.log('📦 Creating conference with data:', req.body);
    
    const {
      name, startDate, endDate, description, agenda,
      websiteLink, requiredBudget, fundingSource, extraResources,
      location, capacity, registrationDeadline, allowedRoles
    } = req.body;

    if (!name || !startDate || !endDate || !description || !agenda || !requiredBudget || !fundingSource) {
      return res.status(400).json({ error: 'All required fields must be provided' });
    }

    const start = new Date(startDate);
    const end = new Date(endDate);
    
    if (start >= end) {
      return res.status(400).json({ error: 'End date must be after start date' });
    }

    const conference = new Conference({
      name: name.trim(),
      startDate: start,
      endDate: end,
      description: description.trim(),
      agenda: agenda.trim(),
      websiteLink: websiteLink?.trim() || '',
      requiredBudget: parseFloat(requiredBudget),
      fundingSource,
      extraResources: extraResources?.trim() || '',
      location: location || 'GUC Cairo',
      createdBy: req.user._id.toString(),
      capacity: capacity ? parseInt(capacity) : undefined,
      registrationDeadline: registrationDeadline ? new Date(registrationDeadline) : undefined,
      status: 'published',
      isPublic: true,
      allowedRoles: allowedRoles || []
    });

    await conference.save();
    console.log('✅ Conference saved successfully:', conference.name);

    // Requirement 57: Notify all users about new event
    try {
      const notificationController = require('./notificationController');
      await notificationController.createNotificationsForAllUsers(
        'new_event',
        'New Event: Conference',
        `A new conference "${conference.name}" has been created. Check it out!`,
        'conference',
        conference._id.toString(),
        { eventName: conference.name, eventType: 'conference' }
      );
    } catch (notifError) {
      console.error('Error sending new event notification:', notifError);
      // Don't fail the request if notification fails
    }

    res.status(201).json({
      message: 'Conference created successfully',
      conference: conference
    });
  } catch (error) {
    console.error('❌ Error creating conference:', error);
    res.status(500).json({ error: error.message });
  }
};

const editConference = async (req, res) => {
  try {
    const conferenceId = req.params.id;
    console.log('✏️ Editing conference with ID:', conferenceId);
    
    const { 
      name, startDate, endDate, description, agenda, 
      websiteLink, requiredBudget, fundingSource, extraResources 
    } = req.body;

    const conference = await Conference.findById(conferenceId);
    if (!conference) {
      return res.status(404).json({ error: 'Conference not found' });
    }

    if (name) conference.name = name.trim();
    if (startDate) conference.startDate = new Date(startDate);
    if (endDate) conference.endDate = new Date(endDate);
    if (description) conference.description = description.trim();
    if (agenda) conference.agenda = agenda.trim();
    if (websiteLink !== undefined) conference.websiteLink = websiteLink.trim();
    if (requiredBudget) conference.requiredBudget = parseFloat(requiredBudget);
    if (fundingSource) conference.fundingSource = fundingSource;
    if (extraResources !== undefined) conference.extraResources = extraResources.trim();

    await conference.save();
    console.log('✅ Conference updated successfully:', conference.name);

    res.json({
      message: 'Conference updated successfully',
      conference: conference
    });
  } catch (error) {
    console.error('❌ Error updating conference:', error);
    res.status(500).json({ error: error.message });
  }
};

const getConferences = async (req, res) => {
  try {
    const { status } = req.query;
    let filter = {};

    if (status) filter.status = status;

    console.log('📋 Fetching conferences with filter:', filter);

    const conferences = await Conference.find(filter).sort({ startDate: 1 });

    console.log(`✅ Found ${conferences.length} conferences`);

    res.status(200).json({
      message: 'Conferences fetched successfully',
      conferences
    });
  } catch (err) {
    console.error('❌ Error fetching conferences:', err);
    res.status(500).json({ error: 'Server error fetching conferences: ' + err.message });
  }
};

// ========== EVENT DELETION FUNCTIONS ========== //

const getRegistrationCount = async (eventType, eventId) => {    
  try {
    let event;
    
    switch (eventType) {
      case 'bazaar':
        event = await Bazaar.findById(eventId);
        return event && event.attendees ? event.attendees.length : 0;
      case 'trip':
        event = await Trip.findById(eventId);
        return event && event.participants ? event.participants.length : 0;
      case 'workshop':
        event = await Workshop.findById(eventId);
        return event && event.registeredUsers ? event.registeredUsers.length : 0;
      case 'conference':
        event = await Conference.findById(eventId);
        return event && event.attendees ? event.attendees.length : 0;
      default:
        return 0;
    }
  } catch (error) {
    console.error('Error checking registration count:', error);
    return 0;
  }
};

const canEventBeDeleted = (event) => {
  if (!event) return { canDelete: false, reason: 'Event not found' };
  
  if (event.deleted) {
    return { canDelete: false, reason: 'Event is already deleted' };
  }
  
  if (new Date(event.startDate) <= new Date()) {
    return { canDelete: false, reason: 'Event has already started' };
  }
  
  return { canDelete: true, reason: '' };
}

const deleteBazaar = async (req, res) => {
  try {
    const bazaarId = req.params.id;
    console.log('🗑️ Events Office deleting bazaar with ID:', bazaarId);

    const bazaar = await Bazaar.findById(bazaarId);
    if (!bazaar) {
      return res.status(404).json({ error: 'Bazaar not found' });
    }

    const deletionCheck = canEventBeDeleted(bazaar);
    if (!deletionCheck.canDelete) {
      return res.status(400).json({ error: deletionCheck.reason });
    }

    const registrationCount = await getRegistrationCount('bazaar', bazaarId);
    if (registrationCount > 0) {
      return res.status(400).json({ 
        error: 'Cannot delete bazaar. There are registered participants.',
        registrations: registrationCount,
        message: `This bazaar has ${registrationCount} registered attendee(s)`
      });
    }

    bazaar.deleted = true;
    bazaar.deletedAt = new Date();
    bazaar.deletedBy = req.user._id.toString();
    await bazaar.save();

    console.log('✅ Bazaar deleted successfully by Events Office:', bazaar.name);

    res.json({
      message: 'Bazaar deleted successfully',
      bazaar: {
        id: bazaar._id,
        name: bazaar.name,
        deleted: true,
        deletedAt: bazaar.deletedAt,
        registrationsAtTimeOfDeletion: registrationCount
      }
    });

  } catch (error) {
    console.error('❌ Error deleting bazaar:', error);
    res.status(500).json({ 
      error: 'Server error deleting bazaar',
      details: error.message 
    });
  }
};

const deleteTrip = async (req, res) => {
  try {
    const tripId = req.params.id;
    console.log('🗑️ Events Office deleting trip with ID:', tripId);

    const trip = await Trip.findById(tripId);
    if (!trip) {
      return res.status(404).json({ error: 'Trip not found' });
    }

    const deletionCheck = canEventBeDeleted(trip);
    if (!deletionCheck.canDelete) {
      return res.status(400).json({ error: deletionCheck.reason });
    }

    const registrationCount = await getRegistrationCount('trip', tripId);
    if (registrationCount > 0) {
      return res.status(400).json({ 
        error: 'Cannot delete trip. There are registered participants.',
        registrations: registrationCount,
        message: `This trip has ${registrationCount} registered participant(s)`
      });
    }

    trip.deleted = true;
    trip.deletedAt = new Date();
    trip.deletedBy = req.user._id.toString();
    await trip.save();

    console.log('✅ Trip deleted successfully by Events Office:', trip.name);

    res.json({
      message: 'Trip deleted successfully',
      trip: {
        id: trip._id,
        name: trip.name,
        deleted: true,
        deletedAt: trip.deletedAt,
        registrationsAtTimeOfDeletion: registrationCount
      }
    });

  } catch (error) {
    console.error('❌ Error deleting trip:', error);
    res.status(500).json({ 
      error: 'Server error deleting trip',
      details: error.message 
    });
  }
};

const deleteConference = async (req, res) => {
  try {
    const conferenceId = req.params.id;
    console.log('🗑️ Events Office deleting conference with ID:', conferenceId);

    const conference = await Conference.findById(conferenceId);
    if (!conference) {
      return res.status(404).json({ error: 'Conference not found' });
    }

    const deletionCheck = canEventBeDeleted(conference);
    if (!deletionCheck.canDelete) {
      return res.status(400).json({ error: deletionCheck.reason });
    }

    const registrationCount = await getRegistrationCount('conference', conferenceId);
    if (registrationCount > 0) {
      return res.status(400).json({ 
        error: 'Cannot delete conference. There are registered participants.',
        registrations: registrationCount,
        message: `This conference has ${registrationCount} registered attendee(s)`
      });
    }

    conference.deleted = true;
    conference.deletedAt = new Date();
    conference.deletedBy = req.user._id.toString();
    await conference.save();

    console.log('✅ Conference deleted successfully by Events Office:', conference.name);

    res.json({
      message: 'Conference deleted successfully',
      conference: {
        id: conference._id,
        name: conference.name,
        deleted: true,
        deletedAt: conference.deletedAt,
        registrationsAtTimeOfDeletion: registrationCount
      }
    });

  } catch (error) {
    console.error('❌ Error deleting conference:', error);
    res.status(500).json({ 
      error: 'Server error deleting conference',
      details: error.message 
    });
  }
};

const deleteWorkshop = async (req, res) => {
  try {
    const workshopId = req.params.id;
    console.log('🗑️ Events Office deleting workshop with ID:', workshopId);

    const workshop = await Workshop.findById(workshopId);
    if (!workshop) {
      return res.status(404).json({ error: 'Workshop not found' });
    }

    const deletionCheck = canEventBeDeleted(workshop);
    if (!deletionCheck.canDelete) {
      return res.status(400).json({ error: deletionCheck.reason });
    }

    const registrationCount = await getRegistrationCount('workshop', workshopId);
    if (registrationCount > 0) {
      return res.status(400).json({ 
        error: 'Cannot delete workshop. There are registered participants.',
        registrations: registrationCount,
        message: `This workshop has ${registrationCount} registered user(s)`
      });
    }

    if (workshop.status === 'approved' || workshop.isPublished) {
      return res.status(400).json({ 
        error: 'Cannot delete workshop that has been approved and published'
      });
    }
    
    if (new Date(workshop.startDate) <= new Date()) {
      return res.status(400).json({ 
        error: 'Cannot delete workshop that has already started'
      });
    }

    workshop.deleted = true;
    workshop.deletedAt = new Date();
    workshop.deletedBy = req.user._id.toString();
    await workshop.save();

    console.log('✅ Workshop deleted successfully by Events Office:', workshop.name);

    res.json({
      message: 'Workshop deleted successfully',
      workshop: {
        id: workshop._id,
        name: workshop.name,
        deleted: true,
        deletedAt: workshop.deletedAt,
        registrationsAtTimeOfDeletion: registrationCount
      }
    });

  } catch (error) {
    console.error('❌ Error deleting workshop:', error);
    res.status(500).json({ 
      error: 'Server error deleting workshop',
      details: error.message 
    });
  }
};

// ========== VENDOR APPLICATION FUNCTIONS ========== //

const getVendorParticipationRequests = async (req, res) => {
  try {
    console.log('📋 Events Office fetching all vendor participation requests...');

    const bazaarApplications = await BazaarApplication.find()
      .populate('bazaarId', 'name startDate endDate location description')
      .populate('vendorId', 'companyName email status')
      .sort({ createdAt: -1 })
      .lean();

    const boothApplications = await BoothApplication.find()
      .populate('vendorId', 'companyName email status')
      .sort({ createdAt: -1 })
      .lean();

    console.log(`✅ Found ${bazaarApplications.length} bazaar applications and ${boothApplications.length} booth applications`);

    res.status(200).json({
      message: 'Vendor participation requests fetched successfully',
      data: {
        bazaarApplications: {
          count: bazaarApplications.length,
          applications: bazaarApplications
        },
        boothApplications: {
          count: boothApplications.length,
          applications: boothApplications
        }
      }
    });

  } catch (error) {
    console.error('❌ Error fetching vendor participation requests:', error);
    res.status(500).json({ 
      error: 'Server error fetching vendor participation requests',
      details: error.message 
    });
  }
};

const approveBazaarApplication = async (req, res) => {
  try {
    const { participationFee } = req.body;
    
    const application = await BazaarApplication.findById(req.params.id)
      .populate('vendorId', 'email companyName')
      .populate('bazaarId', 'location');
    if (!application) return res.status(404).json({ error: 'Bazaar application not found' });
    if (application.status !== 'pending') return res.status(400).json({ error: 'Application is not pending approval' });
    
    // Calculate fee automatically if not provided, or use provided fee
    let finalFee;
    if (participationFee !== undefined && participationFee !== null && participationFee >= 0) {
      finalFee = Number(participationFee);
    } else {
      // Auto-calculate based on location and booth size
      const feeCalculator = require('../utils/feeCalculator');
      const location = application.bazaarId?.location || 'default';
      finalFee = feeCalculator.calculateBazaarFee(location, application.boothSize);
    }
    
    application.status = 'approved';
    application.reviewedBy = req.user._id.toString();
    application.reviewedAt = new Date();
    application.rejectionReason = undefined;
    application.participationFee = finalFee;
    
    // Set payment deadline to 3 days from now
    const paymentDeadline = new Date();
    paymentDeadline.setDate(paymentDeadline.getDate() + 3);
    application.paymentDeadline = paymentDeadline;
    application.paymentStatus = 'pending';
    
    await application.save();

        // Send acceptance email
    if (application.vendorId?.email) {
      await sendVendorApplicationAcceptedEmail(
        application.vendorId.email,
        application.vendorId.companyName,
        'bazaar',
        application.bazaarId?.name || 'Bazaar Event',
        finalFee,
        paymentDeadline
      );
    }
    
    res.json({ message: 'Bazaar application approved successfully', application });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

const rejectBazaarApplication = async (req, res) => {
  try {
    const { rejectionReason } = req.body;
    if (!rejectionReason) return res.status(400).json({ error: 'Rejection reason is required' });
    
    const application = await BazaarApplication.findById(req.params.id);
    if (!application) return res.status(404).json({ error: 'Bazaar application not found' });
    if (application.status !== 'pending') return res.status(400).json({ error: 'Application is not pending approval' });
    
    application.status = 'rejected';
    application.rejectionReason = rejectionReason.trim();
    application.reviewedBy = req.user._id.toString();
    application.reviewedAt = new Date();
    
    await application.save();

    // Send rejection email
     if (application.vendorId?.email) {
       const vendor = await User.findById(application.vendorId).select('email companyName');
       if (vendor?.email) {
         await sendVendorApplicationRejectedEmail(
           vendor.email,
           vendor.companyName,
           'bazaar',
           'Bazaar Event', // You might want to populate bazaar name here
           rejectionReason
         );
       }
     }
    
    res.json({ message: 'Bazaar application rejected successfully', application });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

const approveBoothApplication = async (req, res) => {
  try {
    const { participationFee } = req.body;
    
    const application = await BoothApplication.findById(req.params.id).populate('vendorId', 'email companyName');
    if (!application) return res.status(404).json({ error: 'Booth application not found' });
    if (application.status !== 'pending') return res.status(400).json({ error: 'Application is not pending approval' });
    
    // Calculate fee automatically if not provided, or use provided fee
    let finalFee;
    if (participationFee !== undefined && participationFee !== null && participationFee >= 0) {
      finalFee = Number(participationFee);
    } else {
      // Auto-calculate based on duration and location
      const feeCalculator = require('../utils/feeCalculator');
      finalFee = feeCalculator.calculateBoothFee(application.durationWeeks, application.boothLocation);
    }
    
    application.status = 'approved';
    application.reviewedBy = req.user._id.toString();
    application.reviewedAt = new Date();
    application.rejectionReason = undefined;
    application.participationFee = finalFee;
    
    // Set payment deadline to 3 days from now
    const paymentDeadline = new Date();
    paymentDeadline.setDate(paymentDeadline.getDate() + 3);
    application.paymentDeadline = paymentDeadline;
    application.paymentStatus = 'pending';
    
    await application.save();

        // Send acceptance email
    if (application.vendorId?.email) {
      await sendVendorApplicationAcceptedEmail(
        application.vendorId.email,
        application.vendorId.companyName,
        'booth',
        'Booth Setup', // Or get specific event name if available
        finalFee,
        paymentDeadline
      );
    }
    
    res.json({ message: 'Booth application approved successfully', application });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

const rejectBoothApplication = async (req, res) => {
  try {
    const { rejectionReason } = req.body;
    if (!rejectionReason) return res.status(400).json({ error: 'Rejection reason is required' });
    
    const application = await BoothApplication.findById(req.params.id);
    if (!application) return res.status(404).json({ error: 'Booth application not found' });
    if (application.status !== 'pending') return res.status(400).json({ error: 'Application is not pending approval' });
    
    application.status = 'rejected';
    application.rejectionReason = rejectionReason.trim();
    application.reviewedBy = req.user._id.toString();
    application.reviewedAt = new Date();
    
    await application.save();

    // Send rejection email
    if (application.vendorId?.email) {
      const vendor = await User.findById(application.vendorId).select('email companyName');
      if (vendor?.email) {
        await sendVendorApplicationRejectedEmail(
          vendor.email,
          vendor.companyName,
          'booth',
          'Booth Setup',
          rejectionReason
        );
      }
    }
    
    res.json({ message: 'Booth application rejected successfully', application });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// ========== GYM SESSION FUNCTIONS ========== //

const createGymSession = async (req, res) => {
  try {
    console.log('📦 Creating gym session with data:', req.body);
    
    const {
      name,
      type,
      date,
      startTime,
      endTime,
      duration,
      maxParticipants,
      location,
      instructor,
      description
    } = req.body;

    if (!name || !type || !date || !startTime || !endTime || !duration || !maxParticipants) {
      return res.status(400).json({ 
        error: 'All fields are required: name, type, date, startTime, endTime, duration, maxParticipants' 
      });
    }

    const validTypes = ['yoga', 'pilates', 'aerobics', 'zumba', 'cross_circuit', 'kick_boxing'];
    if (!validTypes.includes(type)) {
      return res.status(400).json({ 
        error: 'Invalid session type. Must be: yoga, pilates, aerobics, zumba, cross_circuit, kick_boxing' 
      });
    }

    const sessionDate = new Date(date);
    if (sessionDate < new Date()) {
      return res.status(400).json({ error: 'Session date cannot be in the past' });
    }

    if (startTime >= endTime) {
      return res.status(400).json({ error: 'End time must be after start time' });
    }

    if (duration < 15) {
      return res.status(400).json({ error: 'Duration must be at least 15 minutes' });
    }

    if (maxParticipants < 1) {
      return res.status(400).json({ error: 'Maximum participants must be at least 1' });
    }

    const conflictingSession = await GymSession.findOne({
      date: sessionDate,
      $or: [
        { 
          startTime: { $lt: endTime },
          endTime: { $gt: startTime }
        }
      ],
      status: 'scheduled'
    });

    if (conflictingSession) {
      return res.status(400).json({ 
        error: 'Time conflict with existing gym session',
        conflictingSession: conflictingSession.name
      });
    }

    const gymSession = new GymSession({
      name: name.trim(),
      type,
      date: sessionDate,
      startTime,
      endTime,
      duration: parseInt(duration),
      maxParticipants: parseInt(maxParticipants),
      location: location?.trim() || 'GUC Gym',
      instructor: instructor?.trim(),
      description: description?.trim(),
      createdBy: req.user._id.toString(),
      status: 'scheduled'
    });

    await gymSession.save();
    console.log('✅ Gym session created successfully:', gymSession.name);

    // Requirement 57: Notify all users about new event
    try {
      const notificationController = require('./notificationController');
      await notificationController.createNotificationsForAllUsers(
        'new_event',
        'New Event: Gym Session',
        `A new gym session "${gymSession.name}" has been created. Check it out!`,
        'gymSession',
        gymSession._id.toString(),
        { eventName: gymSession.name, eventType: 'gymSession' }
      );
    } catch (notifError) {
      console.error('Error sending new event notification:', notifError);
      // Don't fail the request if notification fails
    }
    
    console.log('✅ Gym session created successfully:', gymSession.name);

    // Requirement 57: Notify all users about new event
    try {
      const notificationController = require('./notificationController');
      await notificationController.createNotificationsForAllUsers(
        'new_event',
        'New Event: Gym Session',
        `A new gym session "${gymSession.name}" has been created. Check it out!`,
        'gymSession',
        gymSession._id.toString(),
        { eventName: gymSession.name, eventType: 'gymSession' }
      );
    } catch (notifError) {
      console.error('Error sending new event notification:', notifError);
      // Don't fail the request if notification fails
    }

    res.status(201).json({
      message: 'Gym session created successfully',
      gymSession: gymSession
    });

  } catch (error) {
    console.error('❌ Error creating gym session:', error);
    if (error.name === 'ValidationError') {
      return res.status(400).json({ error: 'Invalid data provided: ' + error.message });
    }
    res.status(500).json({ error: 'Server error creating gym session: ' + error.message });
  }
};

// ========== ARCHIVE FUNCTIONS ========== //

const archiveBazaar = async (req, res) => {
  try {
    const bazaarId = req.params.id;
    console.log('📦 Archiving bazaar with ID:', bazaarId);

    const bazaar = await Bazaar.findById(bazaarId);
    if (!bazaar) {
      return res.status(404).json({ error: 'Bazaar not found' });
    }

    if (new Date(bazaar.endDate) >= new Date()) {
      return res.status(400).json({ error: 'Cannot archive bazaar that has not ended yet' });
    }

    if (bazaar.status === 'archived') {
      return res.status(400).json({ error: 'Bazaar is already archived' });
    }

    bazaar.status = 'archived';
    bazaar.archivedAt = new Date();
    bazaar.archivedBy = req.user._id.toString();
    await bazaar.save();

    console.log('✅ Bazaar archived successfully:', bazaar.name);

    res.json({
      message: 'Bazaar archived successfully',
      bazaar: bazaar
    });

  } catch (error) {
    console.error('❌ Error archiving bazaar:', error);
    res.status(500).json({ error: error.message });
  }
};

const archiveTrip = async (req, res) => {
  try {
    const tripId = req.params.id;
    console.log('📦 Archiving trip with ID:', tripId);

    const trip = await Trip.findById(tripId);
    if (!trip) {
      return res.status(404).json({ error: 'Trip not found' });
    }

    if (new Date(trip.endDate) >= new Date()) {
      return res.status(400).json({ error: 'Cannot archive trip that has not ended yet' });
    }

    if (trip.status === 'archived') {
      return res.status(400).json({ error: 'Trip is already archived' });
    }

    trip.status = 'archived';
    trip.archivedAt = new Date();
    trip.archivedBy = req.user._id.toString();
    await trip.save();

    console.log('✅ Trip archived successfully:', trip.name);

    res.json({
      message: 'Trip archived successfully',
      trip: trip
    });

  } catch (error) {
    console.error('❌ Error archiving trip:', error);
    res.status(500).json({ error: error.message });
  }
};

const archiveWorkshop = async (req, res) => {
  try {
    const workshopId = req.params.id;
    console.log('📦 Archiving workshop with ID:', workshopId);

    const workshop = await Workshop.findById(workshopId);
    if (!workshop) {
      return res.status(404).json({ error: 'Workshop not found' });
    }

    if (new Date(workshop.endDate) >= new Date()) {
      return res.status(400).json({ error: 'Cannot archive workshop that has not ended yet' });
    }

    if (workshop.status === 'archived') {
      return res.status(400).json({ error: 'Workshop is already archived' });
    }

    workshop.status = 'archived';
    workshop.archivedAt = new Date();
    workshop.archivedBy = req.user._id.toString();
    await workshop.save();

    console.log('✅ Workshop archived successfully:', workshop.name);

    res.json({
      message: 'Workshop archived successfully',
      workshop: workshop
    });

  } catch (error) {
    console.error('❌ Error archiving workshop:', error);
    res.status(500).json({ error: error.message });
  }
};

const archiveConference = async (req, res) => {
  try {
    const conferenceId = req.params.id;
    console.log('📦 Archiving conference with ID:', conferenceId);

    const conference = await Conference.findById(conferenceId);
    if (!conference) {
      return res.status(404).json({ error: 'Conference not found' });
    }

    if (new Date(conference.endDate) >= new Date()) {
      return res.status(400).json({ error: 'Cannot archive conference that has not ended yet' });
    }

    if (conference.status === 'archived') {
      return res.status(400).json({ error: 'Conference is already archived' });
    }

    conference.status = 'archived';
    conference.archivedAt = new Date();
    conference.archivedBy = req.user._id.toString();
    await conference.save();

    console.log('✅ Conference archived successfully:', conference.name);

    res.json({
      message: 'Conference archived successfully',
      conference: conference
    });

  } catch (error) {
    console.error('❌ Error archiving conference:', error);
    res.status(500).json({ error: error.message });
  }
};

const archiveGymSession = async (req, res) => {
  try {
    const sessionId = req.params.id;
    console.log('📦 Archiving gym session with ID:', sessionId);

    const gymSession = await GymSession.findById(sessionId);
    if (!gymSession) {
      return res.status(404).json({ error: 'Gym session not found' });
    }

    if (new Date(gymSession.date) >= new Date()) {
      return res.status(400).json({ error: 'Cannot archive gym session that has not ended yet' });
    }

    if (gymSession.status === 'archived') {
      return res.status(400).json({ error: 'Gym session is already archived' });
    }

    gymSession.status = 'archived';
    gymSession.archivedAt = new Date();
    gymSession.archivedBy = req.user._id.toString();
    await gymSession.save();

    console.log('✅ Gym session archived successfully:', gymSession.name);

    res.json({
      message: 'Gym session archived successfully',
      gymSession: gymSession
    });

  } catch (error) {
    console.error('❌ Error archiving gym session:', error);
    res.status(500).json({ error: error.message });
  }
};

// ========== QR CODE FUNCTIONS ========== //

const generateBazaarQRCode = async (req, res) => {
  try {
    const bazaarId = req.params.id;
    console.log('📱 Generating QR code for bazaar with ID:', bazaarId);

    const bazaar = await Bazaar.findById(bazaarId);
    if (!bazaar) {
      return res.status(404).json({ error: 'Bazaar not found' });
    }

    // Generate QR code data - could be a URL or JSON with bazaar info
    const qrData = JSON.stringify({
      type: 'bazaar_checkin',
      bazaarId: bazaar._id.toString(),
      name: bazaar.name,
      location: bazaar.location,
      startDate: bazaar.startDate,
      endDate: bazaar.endDate
    });

    // Generate QR code as data URL
    const qrCodeDataURL = await QRCode.toDataURL(qrData);

    // Save QR code to bazaar
    bazaar.qrCode = qrCodeDataURL;
    bazaar.qrCodeGeneratedAt = new Date();
    await bazaar.save();

    console.log('✅ QR code generated successfully for bazaar:', bazaar.name);

    res.json({
      success: true,
      message: 'QR code generated successfully',
      bazaar: {
        id: bazaar._id,
        name: bazaar.name,
        qrCode: qrCodeDataURL,
        qrCodeGeneratedAt: bazaar.qrCodeGeneratedAt
      }
    });

  } catch (error) {
    console.error('❌ Error generating QR code:', error);
    res.status(500).json({
      success: false,
      message: 'Server error generating QR code',
      error: error.message
    });
  }
};

const generateConferenceQRCode = async (req, res) => {
  try {
    const conferenceId = req.params.id;
    console.log('📱 Generating QR code for conference with ID:', conferenceId);

    const conference = await Conference.findById(conferenceId);
    if (!conference) {
      return res.status(404).json({ error: 'Conference not found' });
    }

    // Generate QR code data - could be a URL or JSON with conference info
    const qrData = JSON.stringify({
      type: 'conference_checkin',
      conferenceId: conference._id.toString(),
      name: conference.name,
      location: conference.location,
      startDate: conference.startDate,
      endDate: conference.endDate
    });

    // Generate QR code as data URL
    const qrCodeDataURL = await QRCode.toDataURL(qrData);

    // Save QR code to conference
    conference.qrCode = qrCodeDataURL;
    conference.qrCodeGeneratedAt = new Date();
    await conference.save();

    console.log('✅ QR code generated successfully for conference:', conference.name);

    res.json({
      success: true,
      message: 'QR code generated successfully',
      conference: {
        id: conference._id,
        name: conference.name,
        qrCode: qrCodeDataURL,
        qrCodeGeneratedAt: conference.qrCodeGeneratedAt
      }
    });

  } catch (error) {
    console.error('❌ Error generating QR code:', error);
    res.status(500).json({
      success: false,
      message: 'Server error generating QR code',
      error: error.message
    });
  }
};

// ========== ADMIN COMMENT DELETION FUNCTIONS ========== //

// Delete a standalone comment from an event (Admin only)
const deleteComment = async (req, res) => {
  try {
    const { eventType, eventId, commentId } = req.params;

    console.log(`🗑️ Admin deleting comment: ${commentId} from ${eventType}/${eventId}`);

    // Get the appropriate model based on event type
    let Model;
    switch (eventType) {
      case 'bazaar':
        Model = Bazaar;
        break;
      case 'trip':
        Model = Trip;
        break;
      case 'workshop':
        Model = Workshop;
        break;
      case 'conference':
        Model = Conference;
        break;
      case 'gymSession':
        Model = GymSession;
        break;
      default:
        return res.status(400).json({ 
          success: false,
          message: 'Invalid event type' 
        });
    }

    // Find the event
    const event = await Model.findById(eventId);
    if (!event) {
      return res.status(404).json({ 
        success: false,
        message: 'Event not found' 
      });
    }

    // Check if comments array exists
    if (!event.comments || !Array.isArray(event.comments)) {
      return res.status(404).json({ 
        success: false,
        message: 'No comments found on this event' 
      });
    }

    // Find the comment index
    const commentIndex = event.comments.findIndex(
      c => c._id.toString() === commentId
    );

    if (commentIndex === -1) {
      return res.status(404).json({ 
        success: false,
        message: 'Comment not found' 
      });
    }

        // Store comment info for response
    const deletedComment = event.comments[commentIndex];

    // Get user info for the warning email
    const commentUser = await User.findById(deletedComment.userId);
    
    if (commentUser) {
      // Send warning email to the user
      await sendCommentWarningEmail(
        commentUser.email,
        `${commentUser.firstName} ${commentUser.lastName}`,
        deletedComment.comment,
        event.name
      );
      console.log(`📧 Warning email sent to: ${commentUser.email}`);
    }

    // Remove the comment
    event.comments.splice(commentIndex, 1);

    // Update totalComments count
    event.totalComments = event.comments.length;

    // Save the event
    await event.save();

    console.log(`✅ Comment deleted successfully from event: ${event.name}`);

    res.json({
      success: true,
      message: 'Comment deleted successfully',
      deletedComment: {
        _id: deletedComment._id,
        userId: deletedComment.userId,
        comment: deletedComment.comment,
        createdAt: deletedComment.createdAt
      },
      totalComments: event.totalComments
    });

  } catch (error) {
    console.error('❌ Error deleting comment:', error);
    res.status(500).json({ 
      success: false,
      message: 'Server error deleting comment', 
      error: error.message 
    });
  }
};

// Delete comment from a rating (Admin only) - removes comment but keeps rating
const deleteRatingComment = async (req, res) => {
  try {
    const { eventType, eventId, ratingId } = req.params;

    console.log(`🗑️ Admin deleting comment from rating: ${ratingId} on ${eventType}/${eventId}`);

    // Get the appropriate model based on event type
    let Model;
    switch (eventType) {
      case 'bazaar':
        Model = Bazaar;
        break;
      case 'trip':
        Model = Trip;
        break;
      case 'workshop':
        Model = Workshop;
        break;
      case 'conference':
        Model = Conference;
        break;
      case 'gymSession':
        Model = GymSession;
        break;
      default:
        return res.status(400).json({ 
          success: false,
          message: 'Invalid event type' 
        });
    }

    // Find the event
    const event = await Model.findById(eventId);
    if (!event) {
      return res.status(404).json({ 
        success: false,
        message: 'Event not found' 
      });
    }

    // Check if ratings array exists
    if (!event.ratings || !Array.isArray(event.ratings)) {
      return res.status(404).json({ 
        success: false,
        message: 'No ratings found on this event' 
      });
    }

    // Find the rating index
    const ratingIndex = event.ratings.findIndex(
      r => r._id.toString() === ratingId
    );

    if (ratingIndex === -1) {
      return res.status(404).json({ 
        success: false,
        message: 'Rating not found' 
      });
    }

    const rating = event.ratings[ratingIndex];

    // Check if rating has a comment
    if (!rating.comment || rating.comment.trim().length === 0) {
      return res.status(400).json({ 
        success: false,
        message: 'This rating has no comment to delete' 
      });
    }

    // Store comment for response
    const deletedComment = rating.comment;

    // Remove the comment from the rating
    rating.comment = '';

    // Save the event
    await event.save();

    console.log(`✅ Comment removed from rating successfully on event: ${event.name}`);

    res.json({
      success: true,
      message: 'Comment removed from rating successfully',
      rating: {
        _id: rating._id,
        userId: rating.userId,
        rating: rating.rating,
        comment: '', // Comment removed
        createdAt: rating.createdAt
      }
    });

  } catch (error) {
    console.error('❌ Error deleting rating comment:', error);
    res.status(500).json({ 
      success: false,
      message: 'Server error deleting rating comment', 
      error: error.message 
    });
  }
};

// ========== EXPORTS ========== //

module.exports = {
  getAllEventsWithFilters: exports.getAllEventsWithFilters,
  verifyEventOffice,
  verifyEventOfficeSimple,

  // Bazaar functions
  createBazaar,
  getBazaars,
  editBazaar,
  deleteBazaar,
  archiveBazaar,

  // Trip functions
  createTrip,
  getTrips,
  editTrip,
  deleteTrip,
  archiveTrip,

  // Workshop approval functions
  getPendingWorkshops,
  getWorkshopsNeedingRevision,
  approveWorkshop,
  rejectWorkshop,
  requestWorkshopEdits,
  deleteWorkshop,
  archiveWorkshop,

  // Conference functions
  createConference,
  editConference,
  getConferences,
  deleteConference,
  archiveConference,

  // Vendor application functions
  getVendorParticipationRequests,
  approveBazaarApplication,
  rejectBazaarApplication,
  approveBoothApplication,
  rejectBoothApplication,

  // Gym session functions
  createGymSession,
  archiveGymSession,

  // ========== NEW RATING & COMMENT FUNCTIONS ==========
  rateEvent,
  commentOnEvent,
  getUserRating,
  getEventReviews,
  markAttendance,

  // ========== ADMIN COMMENT DELETION FUNCTIONS ==========
  deleteComment,
  deleteRatingComment,

  // QR Code functions
  generateBazaarQRCode,
  generateConferenceQRCode
  };
