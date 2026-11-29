import nodemailer from 'nodemailer';
import { config } from '../config.js';

// In-memory capture of sent emails for local inspection and testing
const capturedEmails = [];

let mockFailure = false;
let smtpTransport = null;
let smtpTransportUrl = '';

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getSmtpTransport(smtpUrl) {
  if (!smtpTransport || smtpTransportUrl !== smtpUrl) {
    smtpTransport = nodemailer.createTransport(smtpUrl);
    smtpTransportUrl = smtpUrl;
  }
  return smtpTransport;
}

export function setSimulateEmailFailure(shouldFail) {
  mockFailure = !!shouldFail;
}

export function getCapturedEmails() {
  return [...capturedEmails];
}

export function clearCapturedEmails() {
  capturedEmails.length = 0;
}

/**
 * Send an invitation email.
 * Uses SMTP when config.smtpUrl is configured; otherwise uses local in-memory capture.
 * In local capture mode, if recipient contains 'fail' or mockFailure is true, throws an error to simulate delivery failure.
 */
export async function sendInvitationEmail({ to, organizationName, role, inviteUrl }) {
  const subject = `Invitation to join ${organizationName} on Pipeline`;

  if (config.smtpUrl) {
    const transport = getSmtpTransport(config.smtpUrl);
    const text = [
      `You have been invited to join ${organizationName} on Pipeline as ${role}.`,
      '',
      `Accept your invitation: ${inviteUrl}`,
      '',
      'This invitation link expires in 72 hours.',
    ].join('\n');

    const safeOrg = escapeHtml(organizationName);
    const safeRole = escapeHtml(role);
    const safeUrl = escapeHtml(inviteUrl);
    const html = [
      `<p>You have been invited to join <strong>${safeOrg}</strong> on Pipeline as <strong>${safeRole}</strong>.</p>`,
      `<p><a href="${safeUrl}">Accept your invitation</a></p>`,
      `<p>Or copy this link into your browser: ${safeUrl}</p>`,
      '<p>This invitation link expires in 72 hours.</p>',
    ].join('\n');

    const info = await transport.sendMail({
      from: config.mailFrom,
      to,
      subject,
      text,
      html,
    });

    return {
      success: true,
      messageId: info.messageId,
    };
  }

  if (mockFailure || to.toLowerCase().includes('fail')) {
    const err = new Error('SMTP delivery connection failed: recipient mailbox rejected.');
    err.code = 'EDELIVERY';
    throw err;
  }

  const emailRecord = {
    id: 'eml-' + Date.now() + '-' + Math.random().toString(36).substring(2, 7),
    to,
    from: 'no-reply@pipeline-orgs.local',
    subject,
    organizationName,
    role,
    inviteUrl,
    sentAt: new Date().toISOString(),
  };

  capturedEmails.push(emailRecord);

  return {
    success: true,
    messageId: emailRecord.id,
  };
}
