'use strict';

const { buildShortUrl } = require('./url');

const toPlain = (value) => (value && typeof value.toJSON === 'function' ? value.toJSON() : value);

const serializeUser = (user, options = {}) => {
  const data = toPlain(user);
  if (!data) return null;
  return {
    id: data.id,
    email: data.email,
    name: data.name,
    role: data.role,
    status: data.status,
    avatarUrl: data.avatarUrl || null,
    isVerified: data.isVerified,
    lastLoginAt: data.lastLoginAt,
    settings: data.settings || {},
    createdAt: data.createdAt,
    ...(options.includeStats ? { stats: options.includeStats } : {})
  };
};

const getLinkStatus = (link) => {
  const data = toPlain(link);
  if (!data) return 'unknown';
  if (data.deletedAt) return 'deleted';
  if (!data.isActive) return 'inactive';
  if (data.expiresAt && Number(data.expiresAt) < Date.now()) return 'expired';
  if (data.maxClicks !== null && data.maxClicks !== undefined && data.clicks >= data.maxClicks) {
    return 'exhausted';
  }
  return 'active';
};

const serializeLink = (link, options = {}) => {
  const data = toPlain(link);
  if (!data) return null;
  const req = options.req;
  const group = data.group || options.group;
  return {
    id: data.id,
    title: data.title || null,
    originalUrl: data.originalUrl,
    shortCode: data.shortCode,
    shortUrl: req ? buildShortUrl(req, data.shortCode) : null,
    alias: data.alias || null,
    status: getLinkStatus(data),
    isActive: data.isActive,
    isFavorite: Boolean(data.isFavorite),
    hasPassword: Boolean(data.passwordHash),
    clicks: data.clicks || 0,
    maxClicks: data.maxClicks ?? null,
    expiresAt: data.expiresAt ?? null,
    tags: Array.isArray(data.tags) ? data.tags : [],
    utmParams: data.utmParams || null,
    lastAccessedAt: data.lastAccessedAt ?? null,
    deletedAt: data.deletedAt ?? null,
    createdAt: data.createdAt,
    updatedAt: data.updatedAt,
    groupId: data.groupId ?? null,
    group: group ? {
      id: group.id,
      name: group.name,
      color: group.color || null
    } : null,
    owner: options.includeOwner && data.user ? {
      id: data.user.id,
      name: data.user.name,
      email: data.user.email
    } : undefined
  };
};

const serializeGroup = (group, options = {}) => {
  const data = toPlain(group);
  if (!data) return null;
  return {
    id: data.id,
    name: data.name,
    description: data.description || '',
    color: data.color || null,
    linksCount: options.linksCount ?? (Array.isArray(data.links) ? data.links.length : undefined),
    createdAt: data.createdAt,
    updatedAt: data.updatedAt
  };
};

const serializeClick = (click) => {
  const data = toPlain(click);
  if (!data) return null;
  return {
    id: data.id,
    ip: data.ip,
    referer: data.referer || null,
    location: data.location || null,
    device: data.device || null,
    browser: data.browser || null,
    os: data.os || null,
    isBot: Boolean(data.isBot),
    isSuspicious: Boolean(data.isSuspicious),
    timestamp: data.timestamp,
    createdAt: data.createdAt
  };
};

const serializeMessage = (message) => {
  const data = toPlain(message);
  if (!data) return null;
  const sender = data.sender || (data.senderId
    ? { id: data.senderId, name: data.senderName, avatarUrl: data.senderAvatarUrl }
    : null);
  return {
    id: data.id ?? (data._id ? String(data._id) : null),
    ticketId: data.ticketId,
    body: data.body || '',
    attachments: Array.isArray(data.attachments)
      ? data.attachments.map((item) => ({
        name: item.name,
        type: item.type,
        size: item.size,
        data: item.data
      }))
      : [],
    senderRole: data.senderRole,
    sender: sender ? {
      id: sender.id,
      name: sender.name,
      avatarUrl: sender.avatarUrl || null
    } : null,
    readAt: data.readAt instanceof Date ? data.readAt.getTime() : data.readAt ?? null,
    createdAt: data.createdAt
  };
};

const serializeTicket = (ticket, options = {}) => {
  const data = toPlain(ticket);
  if (!data) return null;
  const viewerRole = options.viewerRole || 'user';
  const messages = options.messages ?? data.messages;
  const lastMessage = options.lastMessage ?? (
    messages && messages.length
      ? [...messages].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))[0]
      : undefined
  );
  return {
    id: data.id,
    subject: data.subject,
    status: data.status,
    priority: data.priority,
    lastMessageAt: data.lastMessageAt ?? null,
    unreadCount: viewerRole === 'admin'
      ? data.adminUnreadCount || 0
      : data.userUnreadCount || 0,
    userUnreadCount: data.userUnreadCount || 0,
    adminUnreadCount: data.adminUnreadCount || 0,
    user: data.user ? {
      id: data.user.id,
      name: data.user.name,
      email: data.user.email
    } : null,
    assignedAdmin: data.assignedAdmin ? {
      id: data.assignedAdmin.id,
      name: data.assignedAdmin.name
    } : null,
    lastMessage: lastMessage ? serializeMessage(lastMessage) : undefined,
    messages: messages ? messages.map(serializeMessage) : undefined,
    createdAt: data.createdAt,
    updatedAt: data.updatedAt
  };
};

const serializeNotification = (notification) => {
  const data = toPlain(notification);
  if (!data) return null;
  return {
    id: data.id,
    type: data.type,
    title: data.title,
    body: data.body || null,
    link: data.link || null,
    isRead: Boolean(data.isRead),
    createdAt: data.createdAt
  };
};

const serializeLinkHistory = (row) => {
  const data = toPlain(row);
  if (!data) return null;
  return {
    id: data.id,
    linkId: data.linkId,
    userId: data.userId || null,
    action: data.action,
    changes: data.changes || null,
    createdAt: data.createdAt
  };
};

module.exports = {
  serializeUser,
  serializeLink,
  serializeGroup,
  serializeClick,
  serializeMessage,
  serializeTicket,
  serializeNotification,
  serializeLinkHistory,
  getLinkStatus
};
