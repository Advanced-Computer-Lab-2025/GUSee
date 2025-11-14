const Court = require('../models/Court');
const CourtReservation = require('../models/CourtReservation');
const User = require('../models/User');

// Initialize courts with default data
const initializeCourts = async () => {
  const courts = await Court.find();
  if (courts.length === 0) {
    const defaultCourts = [
      {
        name: "Basketball Court 1",
        type: "basketball",
        location: "Sports Complex - North",
        availableSlots: ["11:00-12:00", "12:00-13:00", "13:00-14:00", "14:00-15:00", "15:00-16:00"]
      },
      {
        name: "Basketball Court 2",
        type: "basketball", 
        location: "Sports Complex - South",
        availableSlots: ["11:00-12:00", "12:00-13:00", "13:00-14:00", "14:00-15:00", "15:00-16:00"]
      },
      {
        name: "Tennis Court 1",
        type: "tennis",
        location: "Tennis Complex - East",
        availableSlots: ["11:00-12:00", "12:00-13:00", "13:00-14:00", "14:00-15:00", "15:00-16:00"]
      },
      {
        name: "Tennis Court 2",
        type: "tennis",
        location: "Tennis Complex - West",
        availableSlots: ["11:00-12:00", "12:00-13:00", "13:00-14:00", "14:00-15:00", "15:00-16:00"]
      },
      {
        name: "Football Field",
        type: "football",
        location: "Main Stadium",
        availableSlots: ["11:00-12:00", "12:00-13:00", "13:00-14:00", "14:00-15:00", "15:00-16:00"]
      }
    ];
    
    await Court.insertMany(defaultCourts);
    console.log('Default courts initialized');
  }
};

// Get all courts
const getCourts = async (req, res) => {
  try {
    await initializeCourts();
    const courts = await Court.find({ status: 'active' });
    res.json({ courts });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

// Get court availability for a specific date
const getCourtAvailability = async (req, res) => {
  try {
    const { date } = req.query;
    
    if (!date) {
      return res.status(400).json({ message: 'Date is required' });
    }

    const selectedDate = new Date(date);
    const courts = await Court.find({ status: 'active' });
    
    // Get reservations for the selected date
    const reservations = await CourtReservation.find({
      date: {
        $gte: new Date(selectedDate.setHours(0, 0, 0, 0)),
        $lt: new Date(selectedDate.setHours(23, 59, 59, 999))
      },
      status: 'reserved'
    });

    // Create a map of reserved time slots
    const reservedSlots = {};
    reservations.forEach(reservation => {
      const key = `${reservation.courtId}_${reservation.timeSlot}`;
      reservedSlots[key] = true;
    });

    // Prepare response with availability
    const courtsWithAvailability = courts.map(court => ({
      ...court.toObject(),
      availableSlots: court.availableSlots.map(slot => ({
        slot,
        available: !reservedSlots[`${court._id}_${slot}`]
      }))
    }));

    res.json({ courts: courtsWithAvailability, date });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

// Make a reservation - SIMPLIFIED without auth
const makeReservation = async (req, res) => {
  try {
    const { courtId, date, timeSlot, studentEmail } = req.body; // Get studentEmail from frontend

    // Validate input
    if (!courtId || !date || !timeSlot || !studentEmail) {
      return res.status(400).json({ message: 'Court ID, date, time slot, and student email are required' });
    }

    // Check if court exists and is active
    const court = await Court.findById(courtId);
    if (!court || court.status !== 'active') {
      return res.status(404).json({ message: 'Court not found or unavailable' });
    }

    // Check if time slot is valid for this court
    if (!court.availableSlots.includes(timeSlot)) {
      return res.status(400).json({ message: 'Invalid time slot for this court' });
    }

    // Check if slot is already reserved
    const existingReservation = await CourtReservation.findOne({
      courtId,
      date: new Date(date),
      timeSlot,
      status: 'reserved'
    });

    if (existingReservation) {
      return res.status(400).json({ message: 'This time slot is already reserved' });
    }

    // Find student by email (since we're not using auth)
    const student = await User.findOne({ email: studentEmail, role: 'student' });
    if (!student) {
      return res.status(404).json({ message: 'Student not found' });
    }

    // Create reservation
// Create reservation (now including name + GUC ID)
const reservation = new CourtReservation({
  courtId,
  studentId: student._id,
  studentName: `${student.firstName} ${student.lastName}`,
  gucId: student.studentId,   // or student.gucId, whatever field you have
  date: new Date(date),
  timeSlot
});


await reservation.save();

// Populate court details in response
await reservation.populate('courtId');


    res.status(201).json({
      message: 'Reservation created successfully',
      reservation
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(400).json({ message: 'This time slot is already reserved' });
    }
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

// Get user's reservations - SIMPLIFIED without auth
const getUserReservations = async (req, res) => {
  try {
    const { studentEmail } = req.query;
    
    if (!studentEmail) {
      return res.status(400).json({ message: 'Student email is required' });
    }

    const student = await User.findOne({ email: studentEmail, role: 'student' });
    if (!student) {
      return res.status(404).json({ message: 'Student not found' });
    }
    
    const reservations = await CourtReservation.find({
      studentId: student._id,
      status: 'reserved'
    }).populate('courtId').sort({ date: 1, timeSlot: 1 });

    res.json({ reservations });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

// Cancel reservation - SIMPLIFIED without auth
const cancelReservation = async (req, res) => {
  try {
    const { reservationId } = req.params;
    const { studentEmail } = req.body;

    if (!studentEmail) {
      return res.status(400).json({ message: 'Student email is required' });
    }

    const student = await User.findOne({ email: studentEmail, role: 'student' });
    if (!student) {
      return res.status(404).json({ message: 'Student not found' });
    }

    const reservation = await CourtReservation.findOne({
      _id: reservationId,
      studentId: student._id
    });

    if (!reservation) {
      return res.status(404).json({ message: 'Reservation not found' });
    }

    reservation.status = 'cancelled';
    await reservation.save();

    res.json({ message: 'Reservation cancelled successfully' });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

module.exports = {
  getCourts,
  getCourtAvailability,
  makeReservation,
  getUserReservations,
  cancelReservation
};