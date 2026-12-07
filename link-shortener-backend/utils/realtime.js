'use strict';

let io = null;

const setIo = (instance) => {
  io = instance;
};

const emitClick = (payload) => {
  if (!io || !payload) return;
  const event = { ...payload, at: Date.now(), type: 'click' };
  io.emit('analytics:click', event);
  if (payload.shortCode) {
    io.to(`link:${payload.shortCode}`).emit('analytics:click', event);
  }
};

const emitSupportMessage = ({ ticketId, message }) => {
  if (!io || !ticketId || !message) return;
  io.to(`ticket:${ticketId}`).emit('support:message', { ticketId, message });
};

const emitSupportTicketUpdate = (payload) => {
  if (!io || !payload) return;
  io.to('admins').emit('support:ticket:update', payload);
  if (payload.ticketId) {
    io.to(`ticket:${payload.ticketId}`).emit('support:ticket:update', payload);
  }
};

const emitSupportUnread = ({ userId }) => {
  if (!io || !userId) return;
  io.to(`user:${userId}`).emit('support:unread', { userId, at: Date.now() });
};

const emitNotification = ({ userId, notification }) => {
  if (!io || !userId) return;
  io.to(`user:${userId}`).emit('notification:new', notification);
};

module.exports = {
  setIo,
  emitClick,
  emitSupportMessage,
  emitSupportTicketUpdate,
  emitSupportUnread,
  emitNotification
};
