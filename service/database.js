const { MongoClient } = require('mongodb');
const config = require('./dbConfig.json');

for (const field of ['hostname', 'userName', 'password']) {
  if (typeof config[field] !== 'string' || !config[field].trim()) {
    throw new Error(`MongoDB configuration is missing ${field}`);
  }
}

const uri = `mongodb+srv://${encodeURIComponent(config.userName)}:${encodeURIComponent(config.password)}@${config.hostname}`;
const client = new MongoClient(uri);
const database = client.db('startup');
let userCollection;
let connected = false;

async function connectToDatabase() {
  await client.connect();
  await database.command({ ping: 1 });
  userCollection = database.collection('user');
  await userCollection.createIndex({ email: 1 }, { unique: true });
  await userCollection.createIndex({ token: 1 }, { unique: true, sparse: true });
  connected = true;
  console.log('Connected to MongoDB database startup');
}

function getUserCollection() {
  if (!connected) {
    throw new Error('MongoDB has not connected');
  }
  return userCollection;
}

function findUserByEmail(email) {
  return getUserCollection().findOne({ email });
}

function findUserByToken(token) {
  if (!token) return null;
  return getUserCollection().findOne({ token });
}

function addUser(user) {
  return getUserCollection().insertOne(user);
}

function updateUserToken(email, token) {
  return getUserCollection().updateOne({ email }, { $set: { token } });
}

function removeUserToken(email) {
  return getUserCollection().updateOne({ email }, { $unset: { token: '' } });
}

async function getUserData(email) {
  const user = await getUserCollection().findOne({ email }, { projection: { data: 1 } });
  return user?.data ?? null;
}

async function saveUserData(email, data) {
  const result = await getUserCollection().updateOne({ email }, { $set: { data } });
  if (result.matchedCount !== 1) {
    throw new Error('Unable to find account while saving user data');
  }
}

module.exports = {
  connectToDatabase,
  findUserByEmail,
  findUserByToken,
  addUser,
  updateUserToken,
  removeUserToken,
  getUserData,
  saveUserData,
};
