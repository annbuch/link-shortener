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

module.exports = { setIo, emitClick };
