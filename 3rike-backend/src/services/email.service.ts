import { Resend } from 'resend';

const apiKey = process.env.RESEND_API_KEY;
const isConfigured = apiKey && !apiKey.startsWith('re_xxx');

const resend = isConfigured ? new Resend(apiKey) : null;

export async function sendVerificationEmail(to: string, token: string, firstName: string) {
  if (!resend) {
    console.warn('[Email] Resend not configured. Skipping email to:', to);
    console.warn('[Email] Verification token:', token);
    console.warn('[Email] To configure, set RESEND_API_KEY in .env');
    return false;
  }

  const verifyUrl = `${process.env.FRONTEND_URL || 'http://localhost:5173'}/verify-email?token=${token}`;

  try {
    await resend.emails.send({
      from: process.env.RESEND_FROM_EMAIL || 'noreply@yourdomain.com',
      to,
      subject: 'Verify your 3rike account',
      html: `
        <div style="font-family: sans-serif; max-width: 480px; margin: 0 auto; padding: 24px;">
          <h2 style="color: #01C259;">Welcome to 3rike, ${firstName}!</h2>
          <p>Please verify your email address by clicking the button below:</p>
          <a href="${verifyUrl}" style="display: inline-block; background: #01C259; color: white; padding: 12px 24px; border-radius: 8px; text-decoration: none; font-weight: bold; margin: 16px 0;">
            Verify Email
          </a>
          <p style="color: #888; font-size: 12px;">If the button doesn't work, copy and paste this link into your browser:</p>
          <p style="color: #888; font-size: 12px; word-break: break-all;">${verifyUrl}</p>
        </div>
      `,
    });
    console.log('[Email] Verification email sent to:', to);
    return true;
  } catch (err) {
    console.error('[Email] Failed to send verification email:', err);
    return false;
  }
}
