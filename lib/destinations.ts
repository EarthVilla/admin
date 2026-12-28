import { CITIES, CITY_IMAGES } from './constants';
import { getDb } from './mongodb';

export interface DestinationItem {
  name: string;
  image: string;
  createdAt?: string;
  updatedAt?: string;
}

const COLLECTION = 'destinations';

type DestinationDoc = DestinationItem & { _id?: unknown };

function stripMongoId(doc: DestinationDoc): DestinationItem {
  const { _id, ...rest } = doc;
  void _id;
  return rest;
}

async function ensureSeeded() {
  const db = await getDb();
  const col = db.collection<DestinationDoc>(COLLECTION);
  const count = await col.countDocuments();
  if (count === 0) {
    const now = new Date().toISOString();
    await col.insertMany(
      CITIES.map((name, idx) => ({
        name,
        image: CITY_IMAGES[name] || '',
        createdAt: new Date(Date.now() + idx).toISOString(),
        updatedAt: now,
      }))
    );
  }
  return col;
}

export async function getDestinations(): Promise<DestinationItem[]> {
  const col = await ensureSeeded();
  const docs = await col.find({}).sort({ createdAt: 1 }).toArray();
  return docs.map(stripMongoId);
}

export async function addDestination(
  name: string,
  image = ''
): Promise<DestinationItem> {
  const col = await ensureSeeded();
  const now = new Date().toISOString();
  const doc: DestinationItem = {
    name,
    image,
    createdAt: now,
    updatedAt: now,
  };
  await col.insertOne({ ...doc });
  return doc;
}

export async function updateDestinationImage(
  name: string,
  image: string
): Promise<DestinationItem | null> {
  const col = await ensureSeeded();
  const updated = await col.findOneAndUpdate(
    { name },
    { $set: { image, updatedAt: new Date().toISOString() } },
    { returnDocument: 'after' }
  );
  return updated ? stripMongoId(updated) : null;
}

export async function removeDestination(name: string): Promise<boolean> {
  const col = await ensureSeeded();
  const res = await col.deleteOne({ name });
  return res.deletedCount > 0;
}
