'use strict';

const END_OF_DAY = 24 * 60 * 60 * 1000 - 1;

const startOfDay = (date) => {
  const copy = new Date(date);
  copy.setUTCHours(0, 0, 0, 0);
  return copy;
};

const dayKey = (timestamp) => new Date(timestamp).toISOString().slice(0, 10);

const parsePeriod = (query = {}) => {
  const now = Date.now();
  const to = query.to ? new Date(query.to).getTime() + END_OF_DAY : now;
  const period = query.period || (query.from ? 'custom' : '30d');

  if (query.from) {
    const from = new Date(query.from).getTime();
    return { from: Number.isFinite(from) ? from : null, to, period: 'custom' };
  }

  switch (period) {
    case 'today': {
      const from = startOfDay(new Date()).getTime();
      return { from, to, period };
    }
    case '7d':
      return { from: now - 7 * 24 * 60 * 60 * 1000, to, period };
    case '90d':
      return { from: now - 90 * 24 * 60 * 60 * 1000, to, period };
    case 'all':
      return { from: null, to, period };
    case '30d':
    default:
      return { from: now - 30 * 24 * 60 * 60 * 1000, to, period: '30d' };
  }
};

const buildDailySeries = (rows, from, to) => {
  const map = new Map(rows.map((row) => [row.date, Number(row.count)]));
  const start = from ? startOfDay(new Date(from)) : startOfDay(new Date(to - 29 * 24 * 60 * 60 * 1000));
  const end = startOfDay(new Date(to));
  const series = [];
  for (let cursor = start.getTime(); cursor <= end.getTime(); cursor += 24 * 60 * 60 * 1000) {
    const date = new Date(cursor).toISOString().slice(0, 10);
    series.push({ date, count: map.get(date) || 0 });
  }
  return series;
};

const previousPeriod = (from, to) => {
  if (!from || !to || to <= from) return null;
  const duration = to - from;
  const previousTo = from - 1;
  return { from: previousTo - duration, to: previousTo };
};

module.exports = { parsePeriod, buildDailySeries, previousPeriod, dayKey, startOfDay };
