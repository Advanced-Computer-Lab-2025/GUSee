const EventRegistration = require('../models/EventRegistration');
const Bazaar = require('../models/Bazaar');
const Trip = require('../models/Trip');
const Workshop = require('../models/Workshop');
const GymSession = require('../models/GymSession');
const XLSX = require('xlsx');
const mongoose = require('mongoose');

/**
 * Export registrations for a specific event to Excel
 * Excludes conferences as per requirement
 */
const exportEventRegistrations = async (req, res) => {
  try {
    const { eventType, eventId } = req.params;

    // Validate event type (exclude conferences)
    const allowedTypes = ['bazaar', 'trip', 'workshop', 'gymSession'];
    if (!allowedTypes.includes(eventType)) {
      return res.status(400).json({
        success: false,
        message: `Export not available for ${eventType}. Only bazaar, trip, workshop, and gymSession are supported.`
      });
    }

    // Validate event ID
    if (!mongoose.Types.ObjectId.isValid(eventId)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid event ID format'
      });
    }

    // Get event details
    let event = null;
    let eventName = 'Unknown Event';

    switch (eventType) {
      case 'bazaar':
        event = await Bazaar.findById(eventId);
        if (event) eventName = event.name;
        break;
      case 'trip':
        event = await Trip.findById(eventId);
        if (event) eventName = event.name;
        break;
      case 'workshop':
        event = await Workshop.findById(eventId);
        if (event) eventName = event.name;
        break;
      case 'gymSession':
        event = await GymSession.findById(eventId);
        if (event) {
          eventName = `${event.type.charAt(0).toUpperCase() + event.type.slice(1)} Session`;
        }
        break;
    }

    if (!event) {
      return res.status(404).json({
        success: false,
        message: 'Event not found'
      });
    }

    // Get all registrations for this event
    const registrations = await EventRegistration.find({
      eventType: eventType,
      eventId: eventId,
      status: { $in: ['registered', 'attended'] } // Only active registrations
    })
      .populate('registeredBy', 'firstName lastName email')
      .sort({ registeredAt: 1 }) // Oldest first
      .lean();

    if (registrations.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'No registrations found for this event'
      });
    }

    // Prepare data for Excel
    const excelData = registrations.map((reg, index) => ({
      'No.': index + 1,
      'Name': reg.registeredBy && reg.registeredBy.firstName
        ? `${reg.registeredBy.firstName} ${reg.registeredBy.lastName || ''}`.trim()
        : reg.registrantName,
      'Email': reg.registeredBy && reg.registeredBy.email
        ? reg.registeredBy.email
        : reg.registrantEmail,
      'Student/Staff ID': reg.registrantId,
      'Role': reg.registrantRole.charAt(0).toUpperCase() + reg.registrantRole.slice(1),
      'Status': reg.status.charAt(0).toUpperCase() + reg.status.slice(1),
      'Payment Status': reg.paymentStatus.charAt(0).toUpperCase() + reg.paymentStatus.replace('_', ' ').slice(1),
      'Registered At': new Date(reg.registeredAt).toLocaleString('en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      })
    }));

    // Create workbook and worksheet
    const worksheet = XLSX.utils.json_to_sheet(excelData);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Registrations');

    // Set column widths
    const columnWidths = [
      { wch: 5 },   // No.
      { wch: 25 },  // Name
      { wch: 30 },  // Email
      { wch: 15 },  // Student/Staff ID
      { wch: 12 },  // Role
      { wch: 12 },  // Status
      { wch: 15 },  // Payment Status
      { wch: 20 }   // Registered At
    ];
    worksheet['!cols'] = columnWidths;

    // Generate Excel file buffer
    const excelBuffer = XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' });

    // Set response headers for file download
    const fileName = `${eventName.replace(/[^a-z0-9]/gi, '_')}_Registrations_${new Date().toISOString().split('T')[0]}.xlsx`;
    
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
    res.setHeader('Content-Length', excelBuffer.length);

    console.log(`✅ Exported ${registrations.length} registrations for ${eventType} ${eventId} (${eventName})`);

    res.send(excelBuffer);

  } catch (err) {
    console.error('Error exporting event registrations:', err);
    res.status(500).json({
      success: false,
      message: 'Server error during export'
    });
  }
};

module.exports = {
  exportEventRegistrations
};

