'use strict';

const QRCode = require('qrcode');

const generateQrDataUrl = (text, options = {}) => QRCode.toDataURL(text, {
  errorCorrectionLevel: 'M',
  margin: 2,
  width: 512,
  color: {
    dark: options.dark || '#1a0b2e',
    light: options.light || '#ffffff'
  }
});

const generateQrBuffer = (text, options = {}) => QRCode.toBuffer(text, {
  type: 'png',
  errorCorrectionLevel: 'M',
  margin: 2,
  width: 512,
  color: {
    dark: options.dark || '#1a0b2e',
    light: options.light || '#ffffff'
  }
});

module.exports = { generateQrDataUrl, generateQrBuffer };
