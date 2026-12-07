'use strict';

const Message = require('../../mongo/models/Message');

const create = (payload) => Message.create({
  ticketId: payload.ticketId,
  senderId: payload.senderId ?? null,
  senderRole: payload.senderRole,
  senderName: payload.senderName || null,
  senderAvatarUrl: payload.senderAvatarUrl || null,
  body: payload.body,
  attachments: payload.attachments || [],
  readAt: payload.readAt || null
});

const listPage = async (ticketId, { limit, offset }) => {
  const [rows, count] = await Promise.all([
    Message.find({ ticketId })
      .sort({ createdAt: -1 })
      .skip(offset)
      .limit(limit)
      .lean(),
    Message.countDocuments({ ticketId })
  ]);

  return { rows: rows.reverse(), count };
};

const listForTicket = (ticketId, limit = 200) => Message.find({ ticketId })
  .sort({ createdAt: 1 })
  .limit(limit)
  .lean();

const lastByTicketIds = async (ticketIds) => {
  if (!ticketIds.length) return new Map();

  const rows = await Message.aggregate([
    { $match: { ticketId: { $in: ticketIds } } },
    { $sort: { createdAt: -1 } },
    { $group: { _id: '$ticketId', message: { $first: '$$ROOT' } } }
  ]);

  return new Map(rows.map((row) => [row._id, row.message]));
};

const markRead = (ticketId, senderRole, readAt = new Date()) => Message.updateMany(
  { ticketId, senderRole, readAt: null },
  { $set: { readAt } }
);

const deleteByTicketId = (ticketId) => Message.deleteMany({ ticketId });

const deleteByTicketIds = (ticketIds) => {
  if (!ticketIds.length) return Promise.resolve({ deletedCount: 0 });
  return Message.deleteMany({ ticketId: { $in: ticketIds } });
};

module.exports = {
  create,
  listPage,
  listForTicket,
  lastByTicketIds,
  markRead,
  deleteByTicketId,
  deleteByTicketIds
};
