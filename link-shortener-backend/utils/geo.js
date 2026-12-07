'use strict';

const geoip = require('geoip-lite');

const displayNames = typeof Intl.DisplayNames === 'function'
  ? new Intl.DisplayNames(['ru'], { type: 'region' })
  : null;

const normalizeIp = (value) => {
  if (!value) return null;
  const ip = String(value).split(',')[0].trim();
  if (ip.startsWith('[') && ip.includes(']')) return ip.slice(1, ip.indexOf(']'));
  return ip.startsWith('::ffff:') ? ip.slice(7) : ip;
};

const isPrivateIp = (ip) => {
  if (!ip) return true;
  if (ip === '::1' || ip === '127.0.0.1') return true;
  if (ip.startsWith('10.')) return true;
  if (ip.startsWith('192.168.')) return true;
  if (/^172\.(1[6-9]|2\d|3[0-1])\./.test(ip)) return true;
  if (ip.startsWith('fc') || ip.startsWith('fd') || ip.startsWith('fe80')) return true;
  return false;
};

const headerValue = (req, name) => {
  if (!req || typeof req.get !== 'function') return null;
  const value = req.get(name);
  return value === undefined || value === null ? null : String(value).trim();
};

const getClientIp = (req) => {
  const candidates = [
    headerValue(req, 'cf-connecting-ip'),
    headerValue(req, 'true-client-ip'),
    headerValue(req, 'x-real-ip'),
    headerValue(req, 'x-forwarded-for'),
    req?.ip,
    req?.socket?.remoteAddress
  ];
  const value = candidates.find((candidate) => candidate && String(candidate).trim());
  return normalizeIp(value);
};

const headerCountry = (req) => {
  const code = headerValue(req, 'cf-ipcountry')
    || headerValue(req, 'x-vercel-ip-country')
    || headerValue(req, 'x-country-code');
  if (!code) return null;
  const normalized = code.toUpperCase();
  if (['XX', 'T1', 'UNKNOWN'].includes(normalized)) return null;
  return /^[A-Z]{2}$/.test(normalized) ? normalized : null;
};

const countryName = (code) => {
  if (!code) return null;
  try {
    return displayNames ? displayNames.of(code) : code;
  } catch (error) {
    return code;
  }
};

const lookupLocation = (rawIp) => {
  const ip = normalizeIp(rawIp);
  if (!ip || isPrivateIp(ip)) {
    return {
      country: null,
      countryName: null,
      region: null,
      city: null,
      timezone: null,
      private: true
    };
  }
  const geo = geoip.lookup(ip);
  if (!geo) {
    return {
      country: null,
      countryName: null,
      region: null,
      city: null,
      timezone: null,
      private: false
    };
  }
  return {
    country: geo.country || null,
    countryName: countryName(geo.country),
    region: geo.region || null,
    city: geo.city || null,
    timezone: geo.timezone || null,
    private: false
  };
};

const resolveLocation = (req) => {
  const ip = getClientIp(req);
  const location = lookupLocation(ip);
  const country = headerCountry(req);
  if (country) {
    return {
      ...location,
      country,
      countryName: countryName(country),
      private: false
    };
  }
  return location;
};

module.exports = {
  normalizeIp,
  isPrivateIp,
  getClientIp,
  lookupLocation,
  resolveLocation,
  countryName
};
