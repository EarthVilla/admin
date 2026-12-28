import { Property } from './constants';
import { getDb } from './mongodb';

const COLLECTION = 'properties';

type PropertyDoc = Property & { _id?: unknown };

function stripMongoId(doc: PropertyDoc): Property {
  const { _id, ...rest } = doc;
  void _id;
  return rest;
}

export async function getProperties(activeOnly = false): Promise<Property[]> {
  const db = await getDb();
  const col = db.collection<PropertyDoc>(COLLECTION);
  const query = activeOnly ? { active: true } : {};
  const docs = await col
    .find(query)
    .sort({ updatedAt: -1, createdAt: -1 })
    .toArray();
  return docs.map(stripMongoId);
}

export async function createProperty(
  input: Omit<Property, 'id' | 'createdAt' | 'updatedAt'>
): Promise<Property> {
  const db = await getDb();
  const col = db.collection<PropertyDoc>(COLLECTION);
  const now = new Date().toISOString();
  const next: Property = {
    ...input,
    id: `ev${Date.now().toString(36)}`,
    createdAt: now,
    updatedAt: now,
  };
  await col.insertOne({ ...next });
  return next;
}

export async function updateProperty(
  id: string,
  patch: Partial<Property>
): Promise<Property | null> {
  const db = await getDb();
  const col = db.collection<PropertyDoc>(COLLECTION);
  const cleanPatch = { ...patch, updatedAt: new Date().toISOString() };
  delete (cleanPatch as PropertyDoc)._id;
  delete cleanPatch.id;

  const updated = await col.findOneAndUpdate(
    { id },
    { $set: cleanPatch },
    { returnDocument: 'after' }
  );
  return updated ? stripMongoId(updated) : null;
}

export async function deleteProperty(id: string): Promise<boolean> {
  const db = await getDb();
  const col = db.collection<PropertyDoc>(COLLECTION);
  const result = await col.deleteOne({ id });
  return result.deletedCount > 0;
}
