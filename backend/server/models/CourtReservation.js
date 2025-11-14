const mongoose = require('mongoose');

const courtReservationSchema = new mongoose.Schema({
  courtId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Court',
    required: true
  },
  studentId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
    // 🔽 NEW FIELDS (snapshot of student data at reservation time)
    studentName: {
      type: String // e.g. "Nadine Abdelrahman"
    },
    gucId: {
      type: String // e.g. "20-12345"
    },
    
  date: {
    type: Date,
    required: true
  },
  timeSlot: {
    type: String, // Format: "11:00-12:00"
    required: true
  },
  status: {
    type: String,
    enum: ['reserved', 'cancelled', 'completed'],
    default: 'reserved'
  }
}, {
  timestamps: true
});

// Prevent double bookings
courtReservationSchema.index({ courtId: 1, date: 1, timeSlot: 1 }, { unique: true });

module.exports = mongoose.model('CourtReservation', courtReservationSchema);