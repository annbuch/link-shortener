'use strict';

const { Op } = require('sequelize');
const { Group, Link } = require('../../models');
const { ApiError } = require('../../utils/errors');
const { serializeGroup, serializeLink } = require('../../utils/serializers');

const assertUniqueName = async (userId, name, excludeId = null) => {
  const where = { userId, name: { [Op.iLike]: name } };
  if (excludeId) where.id = { [Op.ne]: excludeId };
  const existing = await Group.findOne({ where });
  if (existing) {
    throw ApiError.conflict('Группа с таким названием уже существует', 'GROUP_NAME_TAKEN');
  }
};

const list = async (user) => {
  const groups = await Group.findAll({
    where: { userId: user.id },
    order: [['createdAt', 'ASC']]
  });
  const counts = await Link.findAll({
    attributes: ['groupId', [Link.sequelize.fn('COUNT', Link.sequelize.col('id')), 'count']],
    where: { userId: user.id, deletedAt: null, groupId: { [Op.ne]: null } },
    group: ['groupId'],
    raw: true
  });
  const countMap = new Map(counts.map((row) => [row.groupId, Number(row.count)]));
  return groups.map((group) => serializeGroup(group, { linksCount: countMap.get(group.id) || 0 }));
};

const create = async (user, payload) => {
  await assertUniqueName(user.id, payload.name);
  const group = await Group.create({
    userId: user.id,
    name: payload.name,
    description: payload.description || '',
    color: payload.color || null
  });
  return serializeGroup(group, { linksCount: 0 });
};

const findOwnedGroup = async (user, id) => {
  const group = await Group.findOne({ where: { id: Number(id), userId: user.id } });
  if (!group) throw ApiError.notFound('Группа не найдена', 'GROUP_NOT_FOUND');
  return group;
};

const getOne = async (user, id, req) => {
  const group = await findOwnedGroup(user, id);
  const links = await Link.findAll({
    where: { userId: user.id, groupId: group.id, deletedAt: null },
    order: [['createdAt', 'DESC']]
  });
  return {
    ...serializeGroup(group, { linksCount: links.length }),
    links: links.map((link) => serializeLink(link, { req }))
  };
};

const update = async (user, id, payload) => {
  const group = await findOwnedGroup(user, id);
  if (payload.name && payload.name !== group.name) {
    await assertUniqueName(user.id, payload.name, group.id);
  }
  await group.update({
    ...(payload.name !== undefined ? { name: payload.name } : {}),
    ...(payload.description !== undefined ? { description: payload.description } : {}),
    ...(payload.color !== undefined ? { color: payload.color || null } : {})
  });
  const count = await Link.count({ where: { groupId: group.id, deletedAt: null } });
  return serializeGroup(group, { linksCount: count });
};

const remove = async (user, id) => {
  const group = await findOwnedGroup(user, id);
  await Link.update(
    { groupId: null },
    { where: { userId: user.id, groupId: group.id } }
  );
  await group.destroy();
  return { message: 'Группа удалена', id: Number(id) };
};

module.exports = { list, create, getOne, update, remove, findOwnedGroup };
