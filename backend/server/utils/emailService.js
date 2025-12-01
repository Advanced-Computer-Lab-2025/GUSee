const nodemailer = require('nodemailer');

// Create transporter
const transporter = nodemailer.createTransport({
  service: process.env.EMAIL_SERVICE,
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS
  }
});

// Send verification email
const sendVerificationEmail = async (email, userId, userType) => {

 const verificationLink = `http://localhost:4000/api/verify/email?userId=${userId}`;
  
  let subject, text;
  const roleLabels = {
    'student': 'Student',
    'staff': 'Staff',
    'ta': 'TA',
    'professor': 'Professor'
  };
  const roleLabel = roleLabels[userType] || userType;
  
  if (userType === 'student') {
    subject = 'Verify Your Student Account';
    text = `Verify Your Student Account

Thank you for registering as a student. Please verify your email address to activate your account.

Click this link to verify your email:
${verificationLink}

If you didn't create an account, please ignore this email.`;
  } else if (['staff', 'ta', 'professor'].includes(userType)) {
    subject = `${roleLabel} Account Approved!`;
    text = `${roleLabel} Account Approved!

Your ${roleLabel.toLowerCase()} account has been approved by the administrator. Please verify your email address to activate your account.

Click this link to verify your email:
${verificationLink}

If you didn't request this, please contact administrator.`;
  } else {
    subject = 'Account Approved!';
    text = `Account Approved!

Your account has been approved by the administrator. Please verify your email address to activate your account.

Click this link to verify your email:
${verificationLink}

If you didn't request this, please contact administrator.`;
  }

  const mailOptions = {
    from: process.env.EMAIL_FROM,
    to: email,
    subject: subject,
    text: text
  };

  try {
    console.log('🔧 Sending verification email to:', email);
    console.log('🔗 Verification Link:', verificationLink);
    
    const result = await transporter.sendMail(mailOptions);
    console.log('✅ Email sent successfully to:', email);
    return true;
  } catch (error) {
    console.error('❌ Error sending email:', error);
    return false;
  }
};

// Send warning email for deleted inappropriate comments
const sendCommentWarningEmail = async (email, username, commentContent, eventName) => {
  const subject = 'Warning: Inappropriate Comment Removed';
  
  const text = `Dear ${username},

Your comment on the event "${eventName}" has been removed by an administrator for violating our community guidelines.

Removed Comment: "${commentContent}"

Please ensure your future comments adhere to our community standards. Repeated violations may result in account restrictions.

If you believe this was a mistake, please contact the events office.

Best regards,
Events Team`;

  const mailOptions = {
    from: process.env.EMAIL_FROM,
    to: email,
    subject: subject,
    text: text
  };

  try {
    console.log('🔧 Sending comment warning email to:', email);
    const result = await transporter.sendMail(mailOptions);
    console.log('✅ Comment warning email sent successfully to:', email);
    return true;
  } catch (error) {
    console.error('❌ Error sending comment warning email:', error);
    return false;
  }
};

// Send payment receipt email
const sendPaymentReceiptEmail = async (email, username, amount, transactionId, eventName, paymentDate, paymentMethod = 'stripe') => {
  const paymentMethodLabel = paymentMethod === 'wallet' ? 'Wallet' : 'Credit/Debit Card';
  const paymentDateFormatted = paymentDate.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });

  const subject = `💰 Payment Receipt - ${eventName}`;
  
  const text = `Dear ${username},

Thank you for your payment! This email serves as your official payment receipt.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
PAYMENT RECEIPT
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
Transaction ID: ${transactionId}
Event: ${eventName}
Amount Paid: $${amount.toFixed(2)}
Payment Method: ${paymentMethodLabel}
Payment Date: ${paymentDateFormatted}
Payment Status: ✅ Completed

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
IMPORTANT INFORMATION
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
- Please keep this receipt for your records
- Your registration is now confirmed
- You will receive event details and updates via email
- If you have any questions, please contact the Events Office

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Thank you for your registration. We look forward to seeing you at the event!

Best regards,
Events Office
German University in Cairo

---
This is an automated receipt. Please do not reply to this email.`;

  const mailOptions = {
    from: process.env.EMAIL_FROM,
    to: email,
    subject: subject,
    text: text
  };

  try {
    console.log('🔧 Sending payment receipt email to:', email);
    const result = await transporter.sendMail(mailOptions);
    console.log('✅ Payment receipt email sent successfully to:', email);
    return true;
  } catch (error) {
    console.error('❌ Error sending payment receipt email:', error);
    return false;
  }
};

// Send vendor application acceptance email
const sendVendorApplicationAcceptedEmail = async (email, companyName, applicationType, eventName, participationFee, paymentDeadline) => {
  const deadlineDate = new Date(paymentDeadline).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });

  const subject = `✅ Application Approved - ${applicationType === 'bazaar' ? eventName : 'Booth Setup'}`;
  
  const text = `Dear ${companyName},

We are pleased to inform you that your application to participate in ${applicationType === 'bazaar' ? `the "${eventName}" bazaar` : `a booth setup at ${eventName}`} has been APPROVED.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
APPLICATION DETAILS
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
Application Type: ${applicationType === 'bazaar' ? 'Bazaar Participation' : 'Booth Setup'}
${applicationType === 'bazaar' ? `Event Name: ${eventName}` : `Location: ${eventName}`}
Participation Fee: $${participationFee.toFixed(2)}
Payment Deadline: ${deadlineDate}

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
NEXT STEPS
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
1. Please complete your payment within 3 days (by ${deadlineDate}) to secure your participation.
2. You can make the payment by logging into your vendor dashboard.
3. If payment is not received by the deadline, your application may be cancelled.

If you have any questions or need assistance, please don't hesitate to contact us.

We look forward to your participation!

Best regards,
Events Office
German University in Cairo`;

  const mailOptions = {
    from: process.env.EMAIL_FROM,
    to: email,
    subject: subject,
    text: text
  };

  try {
    console.log('🔧 Sending vendor acceptance email to:', email);
    const result = await transporter.sendMail(mailOptions);
    console.log('✅ Vendor acceptance email sent successfully to:', email);
    return true;
  } catch (error) {
    console.error('❌ Error sending vendor acceptance email:', error);
    return false;
  }
};

// Send vendor application rejection email
const sendVendorApplicationRejectedEmail = async (email, companyName, applicationType, eventName, rejectionReason) => {
  const subject = `❌ Application Status Update - ${applicationType === 'bazaar' ? eventName : 'Booth Setup'}`;
  
  const text = `Dear ${companyName},

Thank you for your interest and application to participate in ${applicationType === 'bazaar' ? `the "${eventName}" bazaar` : `a booth setup at ${eventName}`}.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
APPLICATION STATUS
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
After careful review, we regret to inform you that your application has not been approved at this time.

Application Type: ${applicationType === 'bazaar' ? 'Bazaar Participation' : 'Booth Setup'}
${applicationType === 'bazaar' ? `Event Name: ${eventName}` : `Location: ${eventName}`}
Status: Rejected

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
REJECTION REASON
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
${rejectionReason}

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
NEXT STEPS
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
We appreciate your interest and encourage you to:
- Review the rejection reason provided above
- Apply for future opportunities
- Contact us if you have any questions

If you believe this decision was made in error or would like to discuss your application further, please contact the Events Office.

Thank you for your understanding.

Best regards,
Events Office
German University in Cairo`;

  const mailOptions = {
    from: process.env.EMAIL_FROM,
    to: email,
    subject: subject,
    text: text
  };

  try {
    console.log('🔧 Sending vendor rejection email to:', email);
    const result = await transporter.sendMail(mailOptions);
    console.log('✅ Vendor rejection email sent successfully to:', email);
    return true;
  } catch (error) {
    console.error('❌ Error sending vendor rejection email:', error);
    return false;
  }
};

// Send certificate of attendance email
const sendCertificateEmail = async (email, userName, workshopName, startDate, endDate) => {
  const formattedStartDate = new Date(startDate).toLocaleDateString('en-US');
  const formattedEndDate = new Date(endDate).toLocaleDateString('en-US');
  
  const subject = `🎓 Certificate of Attendance - ${workshopName}`;
  
  const text = `Dear ${userName},

Congratulations! You have successfully completed the workshop:

"${workshopName}"

Workshop Period: ${formattedStartDate} to ${formattedEndDate}

This certificate acknowledges your participation and completion of the workshop requirements.

You can download your certificate from your dashboard or keep this email as proof of attendance.

Best regards,
GUC Events Team`;

  const mailOptions = {
    from: process.env.EMAIL_FROM,
    to: email,
    subject: subject,
    text: text
  };

  try {
    console.log('🔧 Sending certificate email to:', email);
    const result = await transporter.sendMail(mailOptions);
    console.log('✅ Certificate email sent successfully to:', email);
    return true;
  } catch (error) {
    console.error('❌ Error sending certificate email:', error);
    return false;
  }
};

// Send gym session update notification email
const sendGymSessionUpdateEmail = async (email, username, sessionName, updateType, oldDate, newDate, oldTime, newTime) => {
  
  let subject, text;
  
  if (updateType === 'cancelled') {
    subject = '❌ Gym Session Cancelled';
    text = `Dear ${username},

We regret to inform you that the gym session "${sessionName}" has been cancelled.

Session Details:
- Session: ${sessionName}
- Original Date: ${oldDate ? new Date(oldDate).toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' }) : 'N/A'}
- Original Time: ${oldTime || 'N/A'}

Your registration has been automatically cancelled. If you have any questions, please contact the events office.

We apologize for any inconvenience this may cause.

Best regards,
GUC Events Office`;
  } else if (updateType === 'edited') {
    subject = '📝 Gym Session Updated';
    text = `Dear ${username},

The gym session "${sessionName}" has been updated with the following changes:

Session: ${sessionName}

Previous Schedule:
- Date: ${oldDate ? new Date(oldDate).toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' }) : 'N/A'}
- Time: ${oldTime || 'N/A'}

Updated Schedule:
- Date: ${newDate ? new Date(newDate).toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' }) : 'N/A'}
- Time: ${newTime || 'N/A'}

Your registration remains valid for the updated session. If the new schedule no longer works for you, you can cancel your registration from your dashboard.

If you have any questions, please contact the events office.

Best regards,
GUC Events Office`;
  }

  const mailOptions = {
    from: process.env.EMAIL_FROM,
    to: email,
    subject: subject,
    text: text
  };

  try {
    console.log(`🔧 Sending gym session ${updateType} email to:`, email);
    const result = await transporter.sendMail(mailOptions);
    console.log(`✅ Gym session ${updateType} email sent successfully to:`, email);
    return true;
  } catch (error) {
    console.error(`❌ Error sending gym session ${updateType} email:`, error);
    return false;
  }
};

// Send QR codes to vendor for registered visitors
const sendVendorQRCodesEmail = async (vendorEmail, vendorName, bazaarName, attendees) => {
  const subject = `📱 QR Codes for Registered Visitors - ${bazaarName}`;
  
  let attendeesList = '';
  attendees.forEach((attendee, index) => {
    attendeesList += `
${index + 1}. ${attendee.name} (${attendee.email})
   QR Code: ${attendee.qrCode ? 'Attached below' : 'Not available'}
`;
  });

  const text = `Dear ${vendorName},

This email contains QR codes for all registered visitors who will be attending the bazaar "${bazaarName}".

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
REGISTERED VISITORS
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
${attendeesList}

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
QR CODES
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
Please find the QR codes for each registered visitor attached to this email. These QR codes can be used to verify visitor access at the bazaar.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
IMPORTANT INFORMATION
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
- Each QR code is unique to the registered visitor
- QR codes should be scanned at the bazaar entrance
- Please keep this information confidential
- If you have any questions, please contact the Events Office

Best regards,
GUC Events Office`;

  // Prepare attachments
  const attachments = [];
  attendees.forEach((attendee) => {
    if (attendee.qrCode && attendee.qrCode.includes('base64,')) {
      const base64Data = attendee.qrCode.split('base64,')[1];
      attachments.push({
        filename: `QR_${attendee.name.replace(/[^a-z0-9]/gi, '_')}_${bazaarName.replace(/[^a-z0-9]/gi, '_')}.png`,
        content: base64Data,
        encoding: 'base64',
        contentType: 'image/png'
      });
    }
  });

  const mailOptions = {
    from: process.env.EMAIL_FROM,
    to: vendorEmail,
    subject: subject,
    text: text,
    attachments: attachments
  };

  try {
    console.log(`🔧 Sending QR codes email to vendor: ${vendorEmail}`);
    const result = await transporter.sendMail(mailOptions);
    console.log(`✅ QR codes email sent successfully to: ${vendorEmail}`);
    return true;
  } catch (error) {
    console.error('❌ Error sending QR codes email:', error);
    return false;
  }
};

// Send cancellation confirmation email
const sendCancellationConfirmationEmail = async (email, username, eventName, refundAmount, eventStartDate) => {
  const formattedEventDate = new Date(eventStartDate).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });

  const subject = `Registration Cancelled - ${eventName}`;
  
  let refundText = '';
  if (refundAmount > 0) {
    refundText = `
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
REFUND INFORMATION
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
Refund Amount: $${refundAmount.toFixed(2)}
Refund Method: Wallet
Refund Status: ✅ Completed

The refunded amount has been added to your wallet balance and is available for future use.
`;
  }

  const text = `Dear ${username},

Your registration for the following event has been successfully cancelled:

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
CANCELLATION DETAILS
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
Event: ${eventName}
Event Date: ${formattedEventDate}
Cancellation Date: ${new Date().toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  })}
${refundText}
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
IMPORTANT INFORMATION
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
- Your registration has been cancelled
${refundAmount > 0 ? '- The refund has been processed and added to your wallet' : '- No refund was applicable for this registration'}
- You can view your updated wallet balance in your account dashboard
- If you have any questions, please contact the Events Office

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Thank you for using our event registration system.

Best regards,
Events Office
German University in Cairo

---
This is an automated confirmation. Please do not reply to this email.`;

  const mailOptions = {
    from: process.env.EMAIL_FROM,
    to: email,
    subject: subject,
    text: text
  };

  try {
    console.log('🔧 Sending cancellation confirmation email to:', email);
    const result = await transporter.sendMail(mailOptions);
    console.log('✅ Cancellation confirmation email sent successfully to:', email);
    return true;
  } catch (error) {
    console.error('❌ Error sending cancellation confirmation email:', error);
    return false;
  }
};

module.exports = {
  sendVerificationEmail,
  sendPaymentReceiptEmail,
  sendCommentWarningEmail,
  sendVendorApplicationAcceptedEmail,
  sendVendorApplicationRejectedEmail,
  sendCertificateEmail,
  sendGymSessionUpdateEmail,
  sendCancellationConfirmationEmail,
  sendVendorQRCodesEmail
};