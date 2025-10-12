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

module.exports = {
  sendVerificationEmail
};