const Court = require('../models/Court');
const CourtBooking = require('../models/CourtBooking');

// Get all courts with their availability
const getAllCourts = async (req, res) => {
  try {
    // Get all active courts
    const courts = await Court.find({ status: 'active' })
      .sort({ type: 1, name: 1 })
      .lean();

    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());

    // Get all confirmed bookings for the next 30 days
    const thirtyDaysFromNow = new Date(today);
    thirtyDaysFromNow.setDate(thirtyDaysFromNow.getDate() + 30);

    const bookings = await CourtBooking.find({
      date: { $gte: today, $lte: thirtyDaysFromNow },
      status: 'confirmed'
    })
      .populate('courtId', 'name type location')
      .populate('bookedBy', 'firstName lastName email')
      .sort({ date: 1, startTime: 1 })
      .lean();

    // Group bookings by court
    const bookingsByCourt = {};
    bookings.forEach(booking => {
      if (booking.courtId && booking.courtId._id) {
        const courtId = booking.courtId._id.toString();
        if (!bookingsByCourt[courtId]) {
          bookingsByCourt[courtId] = [];
        }
        bookingsByCourt[courtId].push({
          id: booking._id.toString(),
          date: booking.date,
          startTime: booking.startTime,
          endTime: booking.endTime,
          bookedBy: booking.bookedBy ? {
            name: `${booking.bookedBy.firstName || ''} ${booking.bookedBy.lastName || ''}`.trim() || booking.bookedBy.email,
            email: booking.bookedBy.email
          } : null,
          status: booking.status
        });
      }
    });

    // Format courts with availability
    const courtsWithAvailability = courts.map(court => {
      const courtId = court._id.toString();
      const courtBookings = bookingsByCourt[courtId] || [];

      // Calculate available time slots for the next 30 days
      const availability = calculateAvailability(courtBookings, today, thirtyDaysFromNow);

      return {
        id: courtId,
        name: court.name,
        type: court.type,
        location: court.location,
        description: court.description || '',
        status: court.status,
        bookings: courtBookings,
        availability: availability
      };
    });

    res.status(200).json({
      success: true,
      courts: courtsWithAvailability,
      total: courtsWithAvailability.length
    });

  } catch (err) {
    console.error('Error fetching courts:', err);
    res.status(500).json({ message: 'Server error fetching courts' });
  }
};

// Helper function to calculate available time slots
const calculateAvailability = (bookings, startDate, endDate) => {
  const availability = [];
  const currentDate = new Date(startDate);
  
  // Generate time slots for each day (8 AM to 10 PM, hourly slots)
  while (currentDate <= endDate) {
    const dateKey = currentDate.toISOString().split('T')[0];
    const dayBookings = bookings.filter(b => {
      const bookingDate = new Date(b.date);
      return bookingDate.toISOString().split('T')[0] === dateKey;
    });

    // Generate hourly slots from 8:00 to 22:00
    const timeSlots = [];
    for (let hour = 8; hour < 22; hour++) {
      const timeSlot = `${String(hour).padStart(2, '0')}:00`;
      const nextHour = hour + 1;
      const endSlot = `${String(nextHour).padStart(2, '0')}:00`;

      // Check if this time slot is booked
      const isBooked = dayBookings.some(booking => {
        const bookingStart = booking.startTime;
        const bookingEnd = booking.endTime;
        // Check if time slot overlaps with booking
        return (timeSlot >= bookingStart && timeSlot < bookingEnd) ||
               (endSlot > bookingStart && endSlot <= bookingEnd) ||
               (timeSlot <= bookingStart && endSlot >= bookingEnd);
      });

      timeSlots.push({
        time: timeSlot,
        endTime: endSlot,
        available: !isBooked
      });
    }

    // Only include days that have at least some availability or bookings
    const hasAvailability = timeSlots.some(slot => slot.available);
    const hasBookings = dayBookings.length > 0;

    if (hasAvailability || hasBookings) {
      availability.push({
        date: dateKey,
        dateFormatted: currentDate.toLocaleDateString('en-US', {
          weekday: 'long',
          year: 'numeric',
          month: 'long',
          day: 'numeric'
        }),
        timeSlots: timeSlots,
        bookedCount: dayBookings.length,
        availableCount: timeSlots.filter(slot => slot.available).length
      });
    }

    currentDate.setDate(currentDate.getDate() + 1);
  }

  return availability;
};

// Book a court (Student only)
const bookCourt = async (req, res) => {
  try {
    const { courtId, date, startTime, endTime } = req.body;

    // Validate required fields
    if (!courtId || !date || !startTime || !endTime) {
      return res.status(400).json({ 
        message: 'All fields are required: courtId, date, startTime, endTime' 
      });
    }

    // Validate user role - only students can book courts
    if (req.user.role !== 'student') {
      return res.status(403).json({ 
        message: 'Only students can book courts' 
      });
    }

    // Validate court exists
    const court = await Court.findById(courtId);
    if (!court) {
      return res.status(404).json({ message: 'Court not found' });
    }

    // Check if court is active
    if (court.status !== 'active') {
      return res.status(400).json({ 
        message: 'This court is not available for booking' 
      });
    }

    // Validate date format
    const bookingDate = new Date(date);
    if (isNaN(bookingDate.getTime())) {
      return res.status(400).json({ message: 'Invalid date format' });
    }

    // Validate date is not in the past
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    bookingDate.setHours(0, 0, 0, 0);
    if (bookingDate < today) {
      return res.status(400).json({ 
        message: 'Cannot book courts in the past' 
      });
    }

    // Validate time format (HH:MM)
    const timeRegex = /^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/;
    if (!timeRegex.test(startTime) || !timeRegex.test(endTime)) {
      return res.status(400).json({ 
        message: 'Time must be in HH:MM format (24-hour format)' 
      });
    }

    // Validate endTime is after startTime
    const [startHour, startMin] = startTime.split(':').map(Number);
    const [endHour, endMin] = endTime.split(':').map(Number);
    const startMinutes = startHour * 60 + startMin;
    const endMinutes = endHour * 60 + endMin;
    
    if (endMinutes <= startMinutes) {
      return res.status(400).json({ 
        message: 'End time must be after start time' 
      });
    }

    // Check for overlapping bookings
    const overlappingBookings = await CourtBooking.find({
      courtId: courtId,
      date: bookingDate,
      status: 'confirmed',
      $or: [
        {
          // Booking starts during existing booking
          startTime: { $lte: startTime },
          endTime: { $gt: startTime }
        },
        {
          // Booking ends during existing booking
          startTime: { $lt: endTime },
          endTime: { $gte: endTime }
        },
        {
          // Booking completely contains existing booking
          startTime: { $gte: startTime },
          endTime: { $lte: endTime }
        }
      ]
    });

    if (overlappingBookings.length > 0) {
      return res.status(400).json({ 
        message: 'This time slot is already booked' 
      });
    }

    // Get student information from session
    // The student name and ID will be automatically included from the session
    const studentName = `${req.user.firstName || ''} ${req.user.lastName || ''}`.trim() || req.user.email;
    // Note: idNumber might not be in User model, but it will be stored in the booking
    // The booking will reference the user's _id, and we can get their info from there
    const studentId = req.user.idNumber || req.user.email || '';

    // Create booking
    const booking = new CourtBooking({
      courtId: courtId,
      date: bookingDate,
      startTime: startTime.trim(),
      endTime: endTime.trim(),
      bookedBy: req.user._id,
      status: 'confirmed'
    });

    await booking.save();

    // Populate booking for response
    await booking.populate('courtId', 'name type location');
    await booking.populate('bookedBy', 'firstName lastName email idNumber');

    console.log(`✅ Court booking: ${studentName} (${studentId}) booked ${court.name} on ${date} from ${startTime} to ${endTime}`);

    res.status(201).json({
      success: true,
      message: 'Court booked successfully',
      booking: {
        id: booking._id,
        court: {
          id: booking.courtId._id,
          name: booking.courtId.name,
          type: booking.courtId.type,
          location: booking.courtId.location
        },
        date: booking.date,
        startTime: booking.startTime,
        endTime: booking.endTime,
        bookedBy: {
          name: studentName,
          idNumber: studentId,
          email: req.user.email
        },
        status: booking.status
      }
    });

  } catch (err) {
    console.error('Error booking court:', err);
    res.status(500).json({ message: 'Server error during court booking' });
  }
};

module.exports = {
  getAllCourts,
  bookCourt
};

