import { AMENITY_CATEGORIES } from './constants';
import { getDb } from './mongodb';

export { AMENITY_CATEGORIES };

export async function getCustomAmenities(): Promise<Record<string, string[]>> {
  const db = await getDb();
  const docs = await db.collection('amenity_library').find({}).toArray();
  const result: Record<string, string[]> = {};
  for (const doc of docs) {
    const category = String(doc.category || '');
    const name = String(doc.name || '').trim();
    if (!category || !name) continue;
    if (!result[category]) result[category] = [];
    if (!result[category].some((x) => x.toLowerCase() === name.toLowerCase())) {
      result[category].push(name);
    }
  }
  return result;
}

export async function addCustomAmenity(
  category: string,
  name: string
): Promise<void> {
  const db = await getDb();
  await db.collection('amenity_library').updateOne(
    { category, nameLower: name.toLowerCase() },
    {
      $setOnInsert: {
        category,
        name,
        nameLower: name.toLowerCase(),
        createdAt: new Date().toISOString(),
      },
    },
    { upsert: true }
  );
}

export async function deleteCustomAmenityCategory(
  category: string
): Promise<number> {
  const db = await getDb();
  const res = await db.collection('amenity_library').deleteMany({ category });
  return res.deletedCount;
}
