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
let connected = false;

async function connectToDatabase() {
  await client.connect();
  await database.command({ ping: 1 });
  connected = true;
  console.log('Connected to MongoDB database startup');
}

function getDatabase() {
  if (!connected) {
    throw new Error('MongoDB has not connected');
  }
  return database;
}

module.exports = { connectToDatabase, getDatabase };
