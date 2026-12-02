const nodemailer = require('nodemailer');

/**
 * Escape HTML special characters before interpolating user values into HTML email bodies.
 */
const escapeHtml = (str = '') =>
  String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

/**
 * Check whether SMTP environment configuration is present.
 */
const isEmailConfigured = () => {
  return Boolean(
    process.env.SMTP_HOST &&
      process.env.SMTP_USER &&
      process.env.SMTP_PASS
  );
};

/**
 * Resolve and validate the frontend base URL used in password reset emails.
 * In production, enforces HTTPS so reset tokens are never sent over plaintext HTTP links.
 */
const getFrontendResetBaseUrl = () => {
  const isProd = process.env.NODE_ENV === 'production';
  const rawUrl = (process.env.FRONTEND_URL || (!isProd ? 'http://localhost:3000' : '')).trim();

  if (!rawUrl) {
    throw new Error('FRONTEND_URL environment variable is required to build password reset links.');
  }

  let parsed;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new Error('FRONTEND_URL must be a valid URL.');
  }

  if (isProd && parsed.protocol !== 'https:') {
    throw new Error('FRONTEND_URL must use HTTPS in production for password reset links.');
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new Error('FRONTEND_URL must use http or https protocol.');
  }

  return rawUrl.replace(/\/+$/, '');
};

/**
 * Build single-use password reset URL from raw reset token.
 */
const buildPasswordResetUrl = (rawToken) => {
  const baseUrl = getFrontendResetBaseUrl();
  return `${baseUrl}/reset-password?token=${encodeURIComponent(rawToken)}`;
};

/**
 * Create a Nodemailer SMTP transporter from environment variables.
 */
const createTransporter = () => {
  if (!isEmailConfigured()) {
    throw new Error(
      'SMTP email service is not configured. Set SMTP_HOST, SMTP_USER, and SMTP_PASS in backend/.env.'
    );
  }

  const port = Number(process.env.SMTP_PORT || 587);
  const secure =
    process.env.SMTP_SECURE === 'true' || port === 465;

  return nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port,
    secure,
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS
    }
  });
};

/**
 * Send password reset email containing a single-use 15-minute reset link.
 */
const sendPasswordResetEmail = async ({ to, fullName, resetUrl }) => {
  const transporter = createTransporter();
  const fromAddress =
    process.env.EMAIL_FROM || `HealBuddy AI <${process.env.SMTP_USER}>`;
  const safeName = escapeHtml(fullName || 'there');

  const textBody = [
    `Hello ${fullName || 'there'},`,
    '',
    'We received a request to reset your HealBuddy AI account password.',
    'Use the link below to choose a new password (valid for 15 minutes and single-use):',
    '',
    resetUrl,
    '',
    'If you did not request a password reset, you can safely ignore this email.',
    '',
    '— HealBuddy AI Security'
  ].join('\n');

  const htmlBody = `
    <div style="font-family: Arial, sans-serif; max-width: 560px; margin: 0 auto; color: #1e293b; line-height: 1.6;">
      <h2 style="color: #0369a1; margin-bottom: 12px;">HealBuddy AI Password Reset</h2>
      <p>Hello ${safeName},</p>
      <p>We received a request to reset the password for your HealBuddy AI account.</p>
      <p style="margin: 24px 0;">
        <a
          href="${escapeHtml(resetUrl)}"
          style="display: inline-block; background-color: #0369a1; color: #ffffff; text-decoration: none; padding: 12px 22px; border-radius: 8px; font-weight: bold;"
        >
          Reset Your Password
        </a>
      </p>
      <p style="font-size: 13px; color: #475569;">
        This link expires in <strong>15 minutes</strong> and can only be used once.
      </p>
      <p style="font-size: 13px; color: #475569;">
        If you did not request a password reset, you can safely ignore this email—your account remains unchanged.
      </p>
      <hr style="border: none; border-top: 1px solid #e2e8f0; margin: 24px 0;" />
      <p style="font-size: 12px; color: #94a3b8;">HealBuddy AI Security</p>
    </div>
  `;

  return transporter.sendMail({
    from: fromAddress,
    to,
    subject: 'Reset your HealBuddy AI password',
    text: textBody,
    html: htmlBody
  });
};

/**
 * Send a privacy-conscious care reminder or recovery check-in email.
 * Never embeds sensitive medication names, dosages, or medical conditions in email subjects or bodies.
 */
const sendCareReminderEmail = async ({
  to,
  fullName,
  jobType = 'MEDICINE_REMINDER',
  localTimeLabel = '',
  timezone = 'UTC'
}) => {
  const transporter = createTransporter();
  const fromAddress =
    process.env.EMAIL_FROM || `HealBuddy AI <${process.env.SMTP_USER}>`;
  const appBase = getFrontendResetBaseUrl();
  const schedulesUrl = `${appBase}/dashboard/schedules`;
  const safeName = escapeHtml(fullName || 'there');

  let subject = 'HealBuddy AI: Scheduled Care Reminder';
  let headline = 'You have a scheduled care reminder';
  let detailCopy =
    'Please sign in to your private HealBuddy AI account to view your scheduled care activity and doctor instructions.';

  if (jobType === 'RECOVERY_CHECKIN') {
    subject = 'HealBuddy AI: Quick Recovery Check-In';
    headline = 'How are you feeling today?';
    detailCopy =
      'Please open your HealBuddy AI Active Schedules page to share a quick recovery check-in update.';
  } else if (jobType === 'COURSE_END_CHECKIN') {
    subject = 'HealBuddy AI: Scheduled End-Date Confirmation';
    headline = 'Scheduled care period reached its end date';
    detailCopy =
      'Please review your active care schedule in HealBuddy AI and confirm whether your prescribed course is complete or needs follow-up with your doctor.';
  } else if (jobType === 'FOLLOW_UP_REMINDER' || jobType === 'TEST_REMINDER') {
    subject = 'HealBuddy AI: Upcoming Appointment / Test Reminder';
    headline = 'Upcoming follow-up or test reminder';
    detailCopy =
      'Sign in to your HealBuddy AI account to review your upcoming scheduled appointment or test details.';
  }

  const timeInfo = localTimeLabel ? ` (${localTimeLabel} ${timezone})` : '';

  const textBody = [
    `Hello ${fullName || 'there'},`,
    '',
    `${headline}${timeInfo}.`,
    '',
    detailCopy,
    '',
    `Open Active Schedules: ${schedulesUrl}`,
    '',
    'For your privacy, specific medication and clinical details are not included in email notifications.',
    'If you no longer wish to receive email reminders, you can disable email notification consent in Active Schedules or Settings.',
    '',
    '— HealBuddy AI'
  ].join('\n');

  const htmlBody = `
    <div style="font-family: Arial, sans-serif; max-width: 560px; margin: 0 auto; color: #1e293b; line-height: 1.6;">
      <h2 style="color: #0369a1; margin-bottom: 12px;">${escapeHtml(headline)}</h2>
      <p>Hello ${safeName},</p>
      <p>${escapeHtml(detailCopy)}</p>
      ${timeInfo ? `<p style="font-size: 13px; color: #475569;">Scheduled time: <strong>${escapeHtml(localTimeLabel)} (${escapeHtml(timezone)})</strong></p>` : ''}
      <p style="margin: 22px 0;">
        <a
          href="${escapeHtml(schedulesUrl)}"
          style="display: inline-block; background-color: #0369a1; color: #ffffff; text-decoration: none; padding: 11px 20px; border-radius: 8px; font-weight: bold;"
        >
          Open Active Schedules
        </a>
      </p>
      <p style="font-size: 12px; color: #64748b;">
        For your privacy, specific prescriptions, diagnoses, and health records are never included in emails.
      </p>
    </div>
  `;

  return transporter.sendMail({
    from: fromAddress,
    to,
    subject,
    text: textBody,
    html: htmlBody
  });
};

module.exports = {
  isEmailConfigured,
  getFrontendResetBaseUrl,
  buildPasswordResetUrl,
  createTransporter,
  sendPasswordResetEmail,
  sendCareReminderEmail
};
