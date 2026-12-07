/**
 * Email Service — Nodemailer with Brevo SMTP for transactional emails.
 */
import nodemailer from 'nodemailer';

let transporter = null;

const getTransporter = () => {
  if (transporter) return transporter;

  const host = process.env.SMTP_HOST || process.env.BREVO_SMTP_HOST || 'smtp-relay.brevo.com';
  const port = parseInt(process.env.SMTP_PORT || process.env.BREVO_SMTP_PORT) || 587;
  const user = process.env.SMTP_USER || process.env.BREVO_SMTP_USER;
  const pass = process.env.SMTP_PASS || process.env.BREVO_SMTP_PASS;

  if (!user || !pass) {
    console.warn('⚠️  SMTP not configured — email sending disabled');
    return null;
  }

  transporter = nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    auth: { user, pass },
  });

  return transporter;
};

/**
 * Send a generic email
 */
export const sendEmail = async (to, subject, html) => {
  const transport = getTransporter();
  if (!transport) {
    console.warn(`📧 Email skipped (SMTP not configured): ${subject} → ${to}`);
    return null;
  }

  try {
    const result = await transport.sendMail({
      from: `"${process.env.SMTP_FROM_NAME || 'AptiPrep'}" <${process.env.SMTP_FROM_EMAIL || 'noreply@aptiprep.app'}>`,
      to,
      subject,
      html,
    });
    console.log(`📧 Email sent: ${subject} → ${to} (messageId: ${result.messageId})`);
    return result;
  } catch (error) {
    console.error(`📧 Email failed: ${subject} → ${to}:`, error.message, error.response || '');
    return null;
  }
};

/**
 * Send notification email
 */
export const sendNotificationEmail = async (to, userName, title, message, actionUrl) => {
  const html = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
      <div style="background: linear-gradient(135deg, #7c3aed, #4f46e5); border-radius: 12px; padding: 24px; text-align: center; margin-bottom: 24px;">
        <h1 style="color: white; font-size: 24px; margin: 0;">AptiPrep</h1>
      </div>
      <div style="background: #f8fafc; border-radius: 12px; padding: 24px; border: 1px solid #e2e8f0;">
        <p style="color: #334155; margin-top: 0;">Hi ${userName || 'there'},</p>
        <h2 style="color: #1e293b; margin: 16px 0 8px;">${title}</h2>
        <p style="color: #475569; line-height: 1.6;">${message}</p>
        ${actionUrl ? `<a href="${actionUrl}" style="display: inline-block; background: #7c3aed; color: white; padding: 12px 24px; border-radius: 8px; text-decoration: none; margin-top: 16px; font-weight: 600;">View Details</a>` : ''}
      </div>
      <p style="color: #94a3b8; font-size: 12px; text-align: center; margin-top: 24px;">
        You can manage your notification preferences in your account settings.
      </p>
    </div>
  `;
  return sendEmail(to, title, html);
};

/**
 * Send test invitation email with rich test details
 */
export const sendInviteEmail = async (to, inviterName, test, inviteCode, inviteLink) => {
  // Support both old (string title) and new (test object) call signatures
  const testTitle = typeof test === 'string' ? test : test.title;
  const duration = typeof test === 'object' ? test.duration : null;
  const totalQuestions = typeof test === 'object' ? test.totalQuestions : null;
  const totalMarks = typeof test === 'object' ? test.totalMarks : null;
  const startTime = typeof test === 'object' && test.startTime
    ? new Date(test.startTime).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })
    : null;
  const endTime = typeof test === 'object' && test.endTime
    ? new Date(test.endTime).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })
    : null;
  const description = typeof test === 'object' && test.description
    ? test.description.substring(0, 200)
    : '';

  const clientUrl = process.env.CLIENT_URL || 'http://localhost:5173';
  const registerUrl = `${clientUrl}/register`;

  // Build the stats row (only include fields that have values)
  const statsItems = [];
  if (duration) statsItems.push(`<td style="padding: 8px 16px; text-align: center;"><span style="color: #64748b; font-size: 11px; display: block;">Duration</span><span style="color: #1e293b; font-size: 16px; font-weight: 700;">${duration} min</span></td>`);
  if (totalQuestions) statsItems.push(`<td style="padding: 8px 16px; text-align: center;"><span style="color: #64748b; font-size: 11px; display: block;">Questions</span><span style="color: #1e293b; font-size: 16px; font-weight: 700;">${totalQuestions}</span></td>`);
  if (totalMarks) statsItems.push(`<td style="padding: 8px 16px; text-align: center;"><span style="color: #64748b; font-size: 11px; display: block;">Total Marks</span><span style="color: #1e293b; font-size: 16px; font-weight: 700;">${totalMarks}</span></td>`);

  const statsRow = statsItems.length > 0
    ? `<table style="width: 100%; margin: 16px 0; border-collapse: collapse;"><tr style="background: #f1f5f9; border-radius: 8px;">${statsItems.join('')}</tr></table>`
    : '';

  // Build schedule section
  let scheduleHtml = '';
  if (startTime || endTime) {
    scheduleHtml = `<div style="background: #f8fafc; border-radius: 8px; padding: 12px 16px; margin: 12px 0; border-left: 3px solid #7c3aed;">`;
    if (startTime) scheduleHtml += `<p style="margin: 0 0 4px; color: #475569; font-size: 13px;">📅 Starts: <strong style="color: #1e293b;">${startTime}</strong></p>`;
    if (endTime) scheduleHtml += `<p style="margin: 0; color: #475569; font-size: 13px;">🔚 Ends: <strong style="color: #1e293b;">${endTime}</strong></p>`;
    scheduleHtml += `</div>`;
  }

  const html = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; background: #ffffff;">
      <!-- Header -->
      <div style="background: linear-gradient(135deg, #7c3aed, #4f46e5); border-radius: 12px; padding: 28px 24px; text-align: center; margin-bottom: 24px;">
        <h1 style="color: white; font-size: 24px; margin: 0 0 6px;">You're Invited! 🎯</h1>
        <p style="color: rgba(255,255,255,0.85); font-size: 13px; margin: 0;">AptiPrep — Online Assessment Platform</p>
      </div>

      <!-- Body -->
      <div style="background: #ffffff; border-radius: 12px; padding: 24px; border: 1px solid #e2e8f0;">
        <p style="color: #334155; margin-top: 0; font-size: 15px;">
          <strong>${inviterName}</strong> has invited you to take a test on AptiPrep:
        </p>

        <!-- Test Title -->
        <h2 style="color: #1e293b; margin: 16px 0 8px; font-size: 20px; border-bottom: 2px solid #f1f5f9; padding-bottom: 12px;">
          📝 ${testTitle}
        </h2>

        ${description ? `<p style="color: #64748b; font-size: 13px; line-height: 1.5; margin: 0 0 12px;">${description}</p>` : ''}

        <!-- Stats -->
        ${statsRow}

        <!-- Schedule -->
        ${scheduleHtml}

        <!-- Invite Code -->
        <div style="background: white; border: 2px dashed #7c3aed; border-radius: 10px; padding: 20px; text-align: center; margin: 20px 0;">
          <p style="color: #64748b; font-size: 12px; margin: 0 0 8px; text-transform: uppercase; letter-spacing: 1px;">Invite Code</p>
          <p style="color: #7c3aed; font-size: 32px; font-weight: 800; letter-spacing: 6px; margin: 0; font-family: 'Courier New', monospace;">${inviteCode}</p>
        </div>

        <!-- Join Button -->
        <a href="${clientUrl}/join/${inviteCode}" style="display: block; background: linear-gradient(135deg, #7c3aed, #6d28d9); color: white; padding: 16px 24px; border-radius: 10px; text-decoration: none; text-align: center; font-weight: 700; font-size: 15px; margin-top: 8px;">
          Join This Test →
        </a>

        <!-- Register note for new users -->
        <p style="color: #94a3b8; font-size: 12px; text-align: center; margin: 16px 0 0; line-height: 1.6;">
          Don't have an AptiPrep account?
          <a href="${registerUrl}" style="color: #7c3aed; text-decoration: underline;">Register here</a> first,
          then use the invite code above to join the test.
        </p>
      </div>

      <!-- Footer -->
      <div style="text-align: center; margin-top: 24px; padding-top: 16px; border-top: 1px solid #f1f5f9;">
        <p style="color: #94a3b8; font-size: 11px; margin: 0;">
          This invitation was sent via AptiPrep. If you didn't expect this, you can safely ignore it.
        </p>
      </div>
    </div>
  `;
  return sendEmail(to, `Invitation: ${testTitle}`, html);
};

/**
 * Send password reset email
 */
export const sendPasswordResetEmail = async (to, userName, otp) => {
  const html = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
      <div style="background: linear-gradient(135deg, #7c3aed, #4f46e5); border-radius: 12px; padding: 24px; text-align: center; margin-bottom: 24px;">
        <h1 style="color: white; font-size: 24px; margin: 0;">Password Reset</h1>
      </div>
      <div style="background: #f8fafc; border-radius: 12px; padding: 24px; border: 1px solid #e2e8f0;">
        <p style="color: #334155; margin-top: 0;">Hi ${userName || 'there'},</p>
        <p style="color: #475569;">Use the OTP below to reset your password. It expires in 10 minutes.</p>
        <div style="background: white; border: 2px solid #e2e8f0; border-radius: 8px; padding: 16px; text-align: center; margin: 20px 0;">
          <p style="color: #1e293b; font-size: 32px; font-weight: bold; letter-spacing: 8px; margin: 0; font-family: monospace;">${otp}</p>
        </div>
        <p style="color: #94a3b8; font-size: 12px;">If you didn't request this, you can safely ignore this email.</p>
      </div>
    </div>
  `;
  return sendEmail(to, 'Password Reset OTP', html);
};

/**
 * Send email verification OTP during registration
 */
export const sendEmailVerificationOtp = async (to, userName, otp) => {
  const html = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
      <div style="background: linear-gradient(135deg, #7c3aed, #4f46e5); border-radius: 12px; padding: 24px; text-align: center; margin-bottom: 24px;">
        <h1 style="color: white; font-size: 24px; margin: 0;">Verify Your Email ✉️</h1>
        <p style="color: rgba(255,255,255,0.85); font-size: 13px; margin: 8px 0 0;">AptiPrep — Online Assessment Platform</p>
      </div>
      <div style="background: #f8fafc; border-radius: 12px; padding: 24px; border: 1px solid #e2e8f0;">
        <p style="color: #334155; margin-top: 0;">Hi ${userName || 'there'},</p>
        <p style="color: #475569;">Welcome to AptiPrep! Use the OTP below to verify your email address. It expires in 10 minutes.</p>
        <div style="background: white; border: 2px solid #e2e8f0; border-radius: 8px; padding: 16px; text-align: center; margin: 20px 0;">
          <p style="color: #1e293b; font-size: 32px; font-weight: bold; letter-spacing: 8px; margin: 0; font-family: monospace;">${otp}</p>
        </div>
        <p style="color: #94a3b8; font-size: 12px;">If you didn't create an account on AptiPrep, you can safely ignore this email.</p>
      </div>
    </div>
  `;
  return sendEmail(to, 'Verify Your Email — AptiPrep', html);
};

export default {
  sendEmail,
  sendNotificationEmail,
  sendInviteEmail,
  sendPasswordResetEmail,
  sendEmailVerificationOtp,
};
