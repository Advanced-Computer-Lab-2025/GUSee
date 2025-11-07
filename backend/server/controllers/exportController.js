const XLSX = require('xlsx');
const Registration = require('../models/Registration');

// Export registrations to XLSX (excluding conferences)
const exportRegistrations = async (req, res) => {
  try {
    console.log('📊 Exporting registrations to XLSX...');

    // Query all registrations except conferences
    const registrations = await Registration.find({
      kind: { $ne: 'conference' }
    })
    .populate('userId', 'firstName lastName email') // Populate user details if needed
    .sort({ createdAt: -1 })
    .lean();

    console.log(`✅ Found ${registrations.length} registrations to export`);

    // Prepare data for Excel
    const data = registrations.map(reg => ({
      'Full Name': reg.fullName,
      'Email': reg.email,
      'School ID': reg.schoolId,
      'Event Name': reg.eventName || 'N/A',
      'Event Type': reg.kind.charAt(0).toUpperCase() + reg.kind.slice(1), // Capitalize first letter
      'Registration Date': new Date(reg.createdAt).toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      })
    }));

    // Create workbook and worksheet
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.json_to_sheet(data);

    // Auto-size columns
    const colWidths = [
      { wch: 20 }, // Full Name
      { wch: 30 }, // Email
      { wch: 15 }, // School ID
      { wch: 25 }, // Event Name
      { wch: 12 }, // Event Type
      { wch: 20 }  // Registration Date
    ];
    ws['!cols'] = colWidths;

    // Add worksheet to workbook
    XLSX.utils.book_append_sheet(wb, ws, 'Registrations');

    // Generate buffer
    const buffer = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });

    // Set headers for file download
    const filename = `event_registrations_${new Date().toISOString().split('T')[0]}.xlsx`;
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);

    // Send the file
    res.send(buffer);

    console.log(`✅ Exported ${registrations.length} registrations to ${filename}`);

  } catch (error) {
    console.error('❌ Error exporting registrations:', error);
    res.status(500).json({
      message: 'Failed to export registrations',
      error: error.message
    });
  }
};

module.exports = {
  exportRegistrations
};
