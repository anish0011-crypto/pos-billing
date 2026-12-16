import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import mongoose from 'mongoose';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const SERVER_ROOT = path.resolve(__dirname, '../..');
const REPO_ROOT = path.resolve(SERVER_ROOT, '..');

let memoryServer = null;

function findCachedMongodBinary() {
  const candidateDirs = [
    path.join(SERVER_ROOT, 'node_modules', '.cache', 'mongodb-memory-server'),
    path.join(REPO_ROOT, 'node_modules', '.cache', 'mongodb-memory-server'),
  ];
  for (const dir of candidateDirs) {
    if (!fs.existsSync(dir)) continue;
    const files = fs.readdirSync(dir);
    const match = files.find((f) => f.startsWith('mongod') && (f.endsWith('.exe') || !f.includes('.')));
    if (match) {
      return path.join(dir, match);
    }
  }
  return null;
}

async function startEmbeddedMongo() {
  const { MongoMemoryServer } = await import('mongodb-memory-server');
  const dbPath = path.join(SERVER_ROOT, '.mongodb-data');
  fs.mkdirSync(dbPath, { recursive: true });

  const systemBinary = findCachedMongodBinary();
  const options = {
    instance: {
      dbPath,
      storageEngine: 'wiredTiger',
    },
    ...(systemBinary ? { binary: { systemBinary } } : {}),
  };

  memoryServer = await MongoMemoryServer.create(options);
  const uri = memoryServer.getUri('garments_shop');
  await mongoose.connect(uri);
  console.log(`Connected to embedded persistent MongoDB (${dbPath})`);
  return mongoose.connection;
}

/**
 * Connect to MongoDB using MONGODB_URI.
 * If USE_MEMORY_DB=true, or if local MongoDB (127.0.0.1/localhost) is not running,
 * automatically starts an embedded persistent MongoDB instance backed by server/.mongodb-data/.
 */
export async function connectDB(uri = process.env.MONGODB_URI) {
  const targetUri = uri || 'mongodb://127.0.0.1:27017/garments_shop';

  if (process.env.USE_MEMORY_DB === 'true') {
    return startEmbeddedMongo();
  }

  const isLocalUri =
    targetUri.includes('127.0.0.1') || targetUri.includes('localhost');

  try {
    await mongoose.connect(targetUri, {
      serverSelectionTimeoutMS: isLocalUri ? 2500 : 10000,
    });
    console.log(`Connected to MongoDB: ${targetUri}`);
    return mongoose.connection;
  } catch (err) {
    if (isLocalUri) {
      console.warn(
        `Local MongoDB not running at ${targetUri} (${err.message}). Starting embedded persistent MongoDB...`
      );
      return startEmbeddedMongo();
    }
    throw err;
  }
}

export async function disconnectDB() {
  await mongoose.disconnect();
  if (memoryServer) {
    await memoryServer.stop();
    memoryServer = null;
  }
}
