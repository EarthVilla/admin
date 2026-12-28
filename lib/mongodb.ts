import { Db, MongoClient } from 'mongodb';

const globalForMongo = globalThis as unknown as {
  _mongoClientPromise?: Promise<MongoClient>;
  _indexesEnsured?: boolean;
};

async function ensureIndexes(db: Db): Promise<void> {
  if (globalForMongo._indexesEnsured) return;
  globalForMongo._indexesEnsured = true;
  await Promise.all([
    db.collection('uploads').createIndex({ id: 1 }, { background: true }),
    db
      .collection('properties')
      .createIndex(
        { active: 1, updatedAt: -1, createdAt: -1 },
        { background: true }
      ),
    db.collection('properties').createIndex({ id: 1 }, { background: true }),
    db
      .collection('destinations')
      .createIndex({ createdAt: 1 }, { background: true }),
  ]).catch(() => {
    globalForMongo._indexesEnsured = false;
  });
}

export async function getDb(): Promise<Db> {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    throw new Error('MONGODB_URI is not set in environment variables.');
  }

  if (!globalForMongo._mongoClientPromise) {
    const client = new MongoClient(uri, {
      maxPoolSize: 10,
      serverSelectionTimeoutMS: 5000,
      connectTimeoutMS: 5000,
    });
    globalForMongo._mongoClientPromise = client.connect().catch((err) => {
      globalForMongo._mongoClientPromise = undefined;
      throw err;
    });
  }

  const client = await globalForMongo._mongoClientPromise;
  const db = client.db(process.env.MONGODB_DB || 'earth_villas');
  void ensureIndexes(db);
  return db;
}
