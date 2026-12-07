const { MongoClient } = require('mongodb');

let client = null;
let roomsCol = null;

async function init(uri, dbName = 'findmovie') {
  if (!uri) return;
  client = new MongoClient(uri);
  await client.connect();
  const db = client.db(dbName);
  roomsCol = db.collection('rooms');
  await roomsCol.createIndex({ roomId: 1 }, { unique: true }).catch(() => {});
  console.log('✅ db.init: connected to MongoDB', dbName);
}

function enabled() {
  return !!roomsCol;
}

async function createOrGetRoom(roomId, username, initialMovie = null) {
  if (!roomsCol) return null;
  const onInsert = {
    roomId,
    host: username,
    createdAt: new Date().toISOString(),
    messages: [],
  };
  if (initialMovie) onInsert.currentMovie = initialMovie;

  await roomsCol.updateOne(
    { roomId },
    {
      $setOnInsert: onInsert,
      $addToSet: { users: username },
    },
    { upsert: true }
  );
  return roomsCol.findOne({ roomId });
}

async function getRoom(roomId) {
  if (!roomsCol) return null;
  return roomsCol.findOne({ roomId });
}

async function addUserToRoom(roomId, username) {
  if (!roomsCol) return null;
  await roomsCol.updateOne({ roomId }, { $addToSet: { users: username } });
  return roomsCol.findOne({ roomId });
}

async function addMessageToRoom(roomId, message) {
  if (!roomsCol) return null;
  await roomsCol.updateOne(
    { roomId },
    { $push: { messages: { $each: [message], $slice: -200 } } }
  );
  return message;
}

async function removeUserFromRoom(roomId, username) {
  if (!roomsCol) return null;
  await roomsCol.updateOne({ roomId }, { $pull: { users: username } });
  const updated = await roomsCol.findOne({ roomId });
  if (updated && updated.host === username) {
    const nextHost = Array.isArray(updated.users) && updated.users.length > 0 ? updated.users[0] : null;
    await roomsCol.updateOne({ roomId }, { $set: { host: nextHost } });
    updated.host = nextHost;
  }
  return updated;
}

async function setCurrentMovie(roomId, currentMovie) {
  if (!roomsCol) return null;
  await roomsCol.updateOne({ roomId }, { $set: { currentMovie } });
  return roomsCol.findOne({ roomId });
}

module.exports = {
  init,
  enabled,
  createOrGetRoom,
  getRoom,
  addUserToRoom,
  addMessageToRoom,
  removeUserFromRoom,
  setCurrentMovie,
};
