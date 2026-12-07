'use strict';

const nodemailer = require('nodemailer');
const config = require('../config/env');

let transporter = null;

const isMailConfigured = () => Boolean(config.mail.host);

const getTransporter = () => {
  if (!isMailConfigured()) return null;
  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: config.mail.host,
      port: config.mail.port,
      secure: config.mail.secure,
      auth: config.mail.user
        ? { user: config.mail.user, pass: config.mail.pass }
        : undefined
    });
  }
  return transporter;
};

const escapeHtml = (value) => String(value || '')
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;')
  .replace(/'/g, '&#39;');

const sendPasswordResetEmail = async ({ to, name, resetLink, expiresMinutes }) => {
  const mailer = getTransporter();
  if (!mailer) {
    throw new Error('SMTP is not configured');
  }

  const safeName = escapeHtml(name || 'пользователь');
  const safeLink = escapeHtml(resetLink);

  await mailer.sendMail({
    from: config.mail.from,
    to,
    subject: 'Восстановление пароля Click.me',
    text: [
      `Здравствуйте, ${name || 'пользователь'}!`,
      '',
      'Для смены пароля перейдите по ссылке:',
      resetLink,
      '',
      `Ссылка действует ${expiresMinutes} минут и может быть использована один раз.`,
      'Если вы не запрашивали восстановление, просто проигнорируйте письмо.'
    ].join('\n'),
    html: `
      <div style="font-family: Arial, sans-serif; line-height: 1.5; color: #1f2937;">
        <h2 style="margin: 0 0 12px;">Восстановление пароля Click.me</h2>
        <p>Здравствуйте, ${safeName}!</p>
        <p>Для смены пароля перейдите по ссылке:</p>
        <p><a href="${safeLink}">Задать новый пароль</a></p>
        <p>Ссылка действует ${expiresMinutes} минут и может быть использована один раз.</p>
        <p style="color: #6b7280;">Если вы не запрашивали восстановление, просто проигнорируйте письмо.</p>
      </div>
    `
  });
};

module.exports = {
  isMailConfigured,
  sendPasswordResetEmail
};
