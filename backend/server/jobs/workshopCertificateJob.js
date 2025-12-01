const Workshop = require('../models/Workshop');
const EventRegistration = require('../models/EventRegistration');
const { sendCertificateEmail } = require('../utils/emailService');

/**
 * Check for workshops that have just ended and send certificates to participants
 * Runs every minute to ensure timely delivery
 */
const checkAndSendCertificates = async () => {
  try {
    const now = new Date();
    
    // Find all workshops that have ended in the last minute (within a 2-minute window for safety)
    const twoMinutesAgo = new Date(now.getTime() - 2 * 60 * 1000);
    
    const completedWorkshops = await Workshop.find({
      endDate: {
        $gte: twoMinutesAgo,
        $lte: now
      },
      status: { $in: ['upcoming', 'ongoing', 'approved'] }, // Only send if not already processed
      certificatesSent: { $ne: true } // Flag to prevent duplicate sends
    });

    if (completedWorkshops.length > 0) {
      console.log(`🎓 [Certificate Job] Found ${completedWorkshops.length} workshop(s) that have ended`);
    }

    for (const workshop of completedWorkshops) {
      try {
        console.log(`📧 [Certificate Job] Processing certificates for workshop: ${workshop.name}`);
        
        // Get all registered and attended participants
        const registrations = await EventRegistration.find({
          eventType: 'workshop',
          eventId: workshop._id,
          status: { $in: ['registered', 'attended'] }
        }).populate('registeredBy', 'firstName lastName email');

        if (registrations.length === 0) {
          console.log(`📭 [Certificate Job] No participants found for workshop: ${workshop.name}`);
          // Mark as processed even if no participants
          workshop.certificatesSent = true;
          await workshop.save();
          continue;
        }

        console.log(`👥 [Certificate Job] Sending certificates to ${registrations.length} participant(s)`);

        // Send certificate email to each participant
        let successCount = 0;
        let failureCount = 0;

        for (const registration of registrations) {
          try {
            if (registration.registeredBy && registration.registeredBy.email) {
              const userName = `${registration.registeredBy.firstName} ${registration.registeredBy.lastName || ''}`.trim();
              const emailSent = await sendCertificateEmail(
                registration.registeredBy.email,
                userName,
                workshop.name,
                workshop.startDate,
                workshop.endDate
              );
              
              if (emailSent) {
                successCount++;
                console.log(`✅ [Certificate Job] Certificate sent to ${registration.registeredBy.email}`);
              } else {
                failureCount++;
                console.log(`⚠️ [Certificate Job] Failed to send certificate to ${registration.registeredBy.email}`);
              }
            }
          } catch (participantErr) {
            failureCount++;
            console.error(`❌ [Certificate Job] Error sending certificate to participant:`, participantErr.message);
          }
        }

        // Mark workshop as having sent certificates
        workshop.certificatesSent = true;
        await workshop.save();

        console.log(`✅ [Certificate Job] Completed for workshop: ${workshop.name} (${successCount} sent, ${failureCount} failed)`);

      } catch (workshopErr) {
        console.error(`❌ [Certificate Job] Error processing workshop ${workshop.name}:`, workshopErr.message);
      }
    }

  } catch (error) {
    console.error('❌ [Certificate Job] Error:', error.message);
  }
};

module.exports = {
  checkAndSendCertificates
};
