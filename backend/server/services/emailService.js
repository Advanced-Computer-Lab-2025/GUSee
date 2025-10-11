const nodemailer = require('nodemailer');

const transporter = nodemailer.createTransport({
  service: process.env.EMAIL_SERVICE,
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS
  }
});

const sendVerificationEmail = async (email, verificationToken, role, firstName) => {
  const verificationLink = `http://localhost:4000/api/auth/verify-email?token=${verificationToken}`;
  
  const subject = `Email Verification - ${role.charAt(0).toUpperCase() + role.slice(1)} Account`;
  
  const htmlContent = `
    <!DOCTYPE html>
    <html>
    <head>
      <style>
        body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
        .container { max-width: 600px; margin: 0 auto; padding: 20px; }
        .header { background: #f8f9fa; padding: 20px; text-align: center; border-radius: 5px; }
        .button { display: inline-block; padding: 12px 24px; background: #007bff; color: white; text-decoration: none; border-radius: 5px; margin: 20px 0; }
        .footer { margin-top: 20px; padding: 20px; background: #f8f9fa; border-radius: 5px; text-align: center; font-size: 12px; color: #666; }
      </style>
    </head>
    <body>
      <div class="container">
        <div class="header">
          <h2>Email Verification</h2>
        </div>
        <p>Hello ${firstName},</p>
        <p>Your ${role} account has been verified by the administrator. Please click the button below to verify your email address and activate your account:</p>
        <div style="text-align: center;">
          <a href="${verificationLink}" class="button">Verify Email Address</a>
        </div>
        <p>Or copy and paste this link in your browser:</p>
        <p>${verificationLink}</p>
        <p><strong>Important:</strong> You must click this verification link to complete your registration and be able to login.</p>
        <div class="footer">
          <p>If you didn't request this verification, please ignore this email.</p>
        </div>
      </div>
    </body>
    </html>
  `;

  try {
    await transporter.sendMail({
      from: process.env.EMAIL_FROM,
      to: email,
      subject: subject,
      html: htmlContent
    });
    console.log(`✅ Verification email sent to: ${email}`);
    return true;
  } catch (error) {
    console.error('❌ Error sending verification email:', error);
    return false;
  }
};

module.exports = {
  sendVerificationEmail
};