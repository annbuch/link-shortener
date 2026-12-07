'use strict';

const { Schema, model, models } = require('mongoose');

const messageSchema = new Schema({
  ticketId: {
    type: Number,
    required: true,
    index: true
  },
  senderId: {
    type: Number,
    default: null
  },
  senderRole: {
    type: String,
    required: true,
    enum: ['user', 'admin', 'system'],
    default: 'user'
  },
  senderName: {
    type: String,
    default: null
  },
  senderAvatarUrl: {
    type: String,
    default: null
  },
  body: {
    type: String,
    required: false,
    maxlength: 5000,
    default: ''
  },
  attachments: {
    type: [{
      _id: false,
      name: { type: String, required: true },
      type: { type: String, default: 'application/octet-stream' },
      size: { type: Number, required: true },
      data: { type: String, required: true }
    }],
    default: []
  },
  readAt: {
    type: Date,
    default: null
  },
  legacyId: {
    type: Number
  }
}, {
  collection: 'support_messages',
  timestamps: true
});

messageSchema.index({ ticketId: 1, createdAt: 1 });
messageSchema.index({ legacyId: 1 }, { unique: true, sparse: true });

module.exports = models.SupportMessage || model('SupportMessage', messageSchema);
