const EventRegistration = require('../models/EventRegistration');
const VendorBazaarApplication = require('../models/VendorBazaarApplication');
const Bazaar = require('../models/Bazaar');
const Trip = require('../models/Trip');
const Workshop = require('../models/Workshop');
const GymSession = require('../models/GymSession');
const SpecialEvent = require('../models/SpecialEvent');
const Vendor = require('../models/Vendor');
const XLSX = require('xlsx');
const mongoose = require('mongoose');

/**
 * Export registrations for a specific event to Excel
 * Excludes conferences as per requirement
 */
const exportEventRegistrations = async (req, res) => {
  try {
    const { eventType, eventId } = req.params;
    
    console.log(`📥 [EXPORT] Request received: ${eventType} / ${eventId}`);

    // Validate event type (exclude conferences)
    const allowedTypes = ['bazaar', 'trip', 'workshop', 'gymSession', 'specialEvent'];
    if (!allowedTypes.includes(eventType)) {
      return res.status(400).json({
        success: false,
        message: `Export not available for ${eventType}. Only bazaar, trip, workshop, gymSession, and specialEvent are supported.`
      });
    }

    // Validate event ID
    if (!mongoose.Types.ObjectId.isValid(eventId)) {
      console.log(`❌ [EXPORT] Invalid event ID: ${eventId}`);
      return res.status(400).json({
        success: false,
        message: 'Invalid event ID format'
      });
    }
    
    // Convert to ObjectId early
    const eventObjectId = new mongoose.Types.ObjectId(eventId);
    console.log(`✅ [EXPORT] Valid ObjectId: ${eventObjectId.toString()}`);

    // Get event details
    let event = null;
    let eventName = 'Unknown Event';

    switch (eventType) {
      case 'bazaar':
        event = await Bazaar.findById(eventObjectId);
        if (event) eventName = event.name;
        break;
      case 'trip':
        event = await Trip.findById(eventObjectId);
        if (event) eventName = event.name;
        break;
      case 'workshop':
        event = await Workshop.findById(eventObjectId);
        if (event) eventName = event.name;
        break;
      case 'gymSession':
        event = await GymSession.findById(eventObjectId);
        if (event) {
          eventName = `${event.type.charAt(0).toUpperCase() + event.type.slice(1)} Session`;
        }
        break;
      case 'specialEvent':
        event = await SpecialEvent.findById(eventObjectId);
        if (event) {
          eventName = event.name;
        }
        break;
    }
    
    console.log(`📊 [EXPORT] Event found: ${event ? eventName : 'NOT FOUND'}`);

    if (!event) {
      return res.status(404).json({
        success: false,
        message: 'Event not found'
      });
    }

    let excelData = [];
    let totalRegistrations = 0;

    // Handle bazaar differently - get vendor applications and their attendees
    if (eventType === 'bazaar') {
      // Get all approved vendor applications for this bazaar
      const applications = await VendorBazaarApplication.find({
        bazaarId: eventObjectId,
        status: 'approved' // Only approved applications
      })
        .populate('vendorId', 'companyName email')
        .sort({ createdAt: 1 })
        .lean();

      // If no applications, return empty Excel file
      if (applications.length === 0) {
        console.log(`⚠️ [EXPORT] No approved vendor applications found for bazaar ${eventId} - returning empty file`);
        
        const emptyData = [{
          'No.': '',
          'Name': 'No approved vendor applications found',
          'Email': '',
          'Student/Staff ID': '',
          'Vendor Company': '',
          'Vendor Email': '',
          'Booth Size': '',
          'Application Status': '',
          'Payment Status': '',
          'Applied At': ''
        }];
        
        const worksheet = XLSX.utils.json_to_sheet(emptyData);
        const workbook = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(workbook, worksheet, 'Registrations');
        
        const excelBuffer = XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' });
        const fileName = `${eventName.replace(/[^a-z0-9]/gi, '_')}_Registrations_${new Date().toISOString().split('T')[0]}.xlsx`;
        
        res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
        res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
        res.setHeader('Content-Length', excelBuffer.length);
        
        return res.send(excelBuffer);
      }

      // Flatten attendees from all applications
      let attendeeIndex = 1;
      for (const app of applications) {
        const vendor = app.vendorId;
        const vendorName = vendor ? vendor.companyName : 'Unknown Vendor';
        const vendorEmail = vendor ? vendor.email : 'N/A';

        // Add each attendee from this application
        for (const attendee of app.attendees || []) {
          excelData.push({
            'No.': attendeeIndex++,
            'Name': attendee.name || 'N/A',
            'Email': attendee.email || 'N/A',
            'Student/Staff ID': attendee.idDocument || 'N/A',
            'Vendor Company': vendorName,
            'Vendor Email': vendorEmail,
            'Booth Size': app.boothSize || 'N/A',
            'Application Status': app.status.charAt(0).toUpperCase() + app.status.slice(1),
            'Payment Status': app.paymentStatus.charAt(0).toUpperCase() + app.paymentStatus.replace('_', ' ').slice(1),
            'Applied At': new Date(app.createdAt).toLocaleString('en-US', {
              year: 'numeric',
              month: 'short',
              day: 'numeric',
              hour: '2-digit',
              minute: '2-digit'
            })
          });
        }
      }

      totalRegistrations = excelData.length;
    } else {
      // For other event types (trip, workshop, gymSession, specialEvent), use EventRegistration
      console.log(`📊 [EXPORT] Searching for registrations:`, {
        eventType,
        eventId: eventObjectId.toString()
      });

      // First, check if there are ANY registrations (for debugging)
      const allRegistrationsCount = await EventRegistration.countDocuments({
        eventType: eventType,
        eventId: eventObjectId
      });
      
      console.log(`📊 [EXPORT] Total registrations in DB: ${allRegistrationsCount}`);

      // Also check with string eventId (in case it's stored as string)
      const stringRegistrationsCount = await EventRegistration.countDocuments({
        eventType: eventType,
        eventId: eventId
      });
      
      console.log(`📊 [EXPORT] Total registrations (string ID): ${stringRegistrationsCount}`);

      // Get all registrations (including cancelled/absent for complete export)
      // Event Office needs to see all registrations, not just active ones
      let registrations = await EventRegistration.find({
        eventType: eventType,
        eventId: eventObjectId
        // Include all statuses: registered, attended, cancelled, absent
      })
        .populate('registeredBy', 'firstName lastName email')
        .sort({ registeredAt: 1 }) // Oldest first
        .lean();

      // If no results with ObjectId, try with string
      if (registrations.length === 0 && stringRegistrationsCount > 0) {
        console.log(`📊 [EXPORT] Trying with string eventId...`);
        registrations = await EventRegistration.find({
          eventType: eventType,
          eventId: eventId
        })
          .populate('registeredBy', 'firstName lastName email')
          .sort({ registeredAt: 1 })
          .lean();
      }

      console.log(`📊 [EXPORT] Final registrations found: ${registrations.length}`);

      // If no registrations, return empty Excel file instead of 404
      if (registrations.length === 0) {
        console.log(`⚠️ [EXPORT] No registrations found for ${eventType} ${eventId} - returning empty file`);
        
        // Create empty Excel file
        const emptyData = [{
          'No.': '',
          'Name': 'No registrations found',
          'Email': '',
          'Student/Staff ID': '',
          'Role': '',
          'Status': '',
          'Payment Status': '',
          'Registered At': ''
        }];
        
        const worksheet = XLSX.utils.json_to_sheet(emptyData);
        const workbook = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(workbook, worksheet, 'Registrations');
        
        const excelBuffer = XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' });
        const fileName = `${eventName.replace(/[^a-z0-9]/gi, '_')}_Registrations_${new Date().toISOString().split('T')[0]}.xlsx`;
        
        res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
        res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
        res.setHeader('Content-Length', excelBuffer.length);
        
        return res.send(excelBuffer);
      }

      // Prepare data for Excel
      excelData = registrations.map((reg, index) => ({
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

      totalRegistrations = registrations.length;
    }

    if (excelData.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'No registrations found for this event'
      });
    }

    // Create workbook and worksheet
    const worksheet = XLSX.utils.json_to_sheet(excelData);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Registrations');

    // Set column widths based on event type
    let columnWidths;
    if (eventType === 'bazaar') {
      columnWidths = [
        { wch: 5 },   // No.
        { wch: 25 },  // Name
        { wch: 30 },  // Email
        { wch: 15 },  // Student/Staff ID
        { wch: 25 },  // Vendor Company
        { wch: 30 },  // Vendor Email
        { wch: 12 },  // Booth Size
        { wch: 15 },  // Application Status
        { wch: 15 },  // Payment Status
        { wch: 20 }   // Applied At
      ];
    } else {
      columnWidths = [
        { wch: 5 },   // No.
        { wch: 25 },  // Name
        { wch: 30 },  // Email
        { wch: 15 },  // Student/Staff ID
        { wch: 12 },  // Role
        { wch: 12 },  // Status
        { wch: 15 },  // Payment Status
        { wch: 20 }   // Registered At
      ];
    }
    worksheet['!cols'] = columnWidths;

    // Generate Excel file buffer
    const excelBuffer = XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' });

    // Set response headers for file download
    const fileName = `${eventName.replace(/[^a-z0-9]/gi, '_')}_Registrations_${new Date().toISOString().split('T')[0]}.xlsx`;
    
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
    res.setHeader('Content-Length', excelBuffer.length);

    console.log(`✅ Exported ${totalRegistrations} registrations for ${eventType} ${eventId} (${eventName})`);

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

