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
  
  if (userType === 'student') {
    subject = 'Verify Your Student Account';
    text = `Verify Your Student Account

Thank you for registering as a student. Please verify your email address to activate your account.

Click this link to verify your email:
${verificationLink}

If you didn't create an account, please ignore this email.`;
  } else {
    subject = 'Verify Your Staff Account';
    text = `Staff Account Approved!

Your staff account has been approved by the administrator. Please verify your email address to activate your account.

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

// Send vendor acceptance email with payment information
const sendVendorAcceptanceEmail = async (email, companyName, applicationType, eventName, participationFee, paymentDeadline, boothSize, location, durationWeeks = null) => {
  const deadlineDate = new Date(paymentDeadline).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });

  let subject, text;
  
  if (applicationType === 'bazaar') {
    subject = `Your Bazaar Application Has Been Approved - Payment Required`;
    text = `Dear ${companyName},

Congratulations! Your application to participate in "${eventName}" has been approved.

Application Details:
- Event: ${eventName}
- Location: ${location}
- Booth Size: ${boothSize}

Payment Information:
- Participation Fee: $${participationFee.toFixed(2)}
- Payment Deadline: ${deadlineDate}

IMPORTANT: Please complete your payment within 3 days (by ${deadlineDate}) to secure your participation.

You can make the payment by logging into your vendor dashboard and accessing your accepted applications.

If you have any questions, please contact the events office.

Best regards,
Events Office`;
  } else {
    const durationText = durationWeeks ? `${durationWeeks} week${durationWeeks > 1 ? 's' : ''}` : '';
    subject = `Your Booth Application Has Been Approved - Payment Required`;
    text = `Dear ${companyName},

Congratulations! Your booth application has been approved.

Application Details:
- Booth Size: ${boothSize}
- Location: ${location}
${durationWeeks ? `- Duration: ${durationText}` : ''}

Payment Information:
- Participation Fee: $${participationFee.toFixed(2)}
- Payment Deadline: ${deadlineDate}

IMPORTANT: Please complete your payment within 3 days (by ${deadlineDate}) to secure your booth.

You can make the payment by logging into your vendor dashboard and accessing your accepted applications.

If you have any questions, please contact the events office.

Best regards,
Events Office`;
  }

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
const sendPaymentReceiptEmail = async (email, username, amount, transactionId, eventName, paymentDate) => {
  const subject = 'Payment Receipt - Event Registration';
  
  const text = `Dear ${username},

Thank you for your payment! Here is your payment receipt:

Payment Details:
- Amount: $${amount.toFixed(2)}
- Transaction ID: ${transactionId}
- Event: ${eventName}
- Payment Date: ${paymentDate.toLocaleDateString()}
- Payment Status: Completed

This receipt confirms your successful payment for the event registration.

If you have any questions, please contact the events office.

Best regards,
Events Team`;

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

module.exports = {
  sendVerificationEmail,
  sendVendorAcceptanceEmail,
  sendCommentWarningEmail,
  sendPaymentReceiptEmail
};