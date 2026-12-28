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
  await db.collection('amenity_library').deleteMany({ category, deleted: true });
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

export async function getDeletedAmenityCategories(): Promise<string[]> {
  const db = await getDb();
  const docs = await db
    .collection('amenity_library')
    .find({ deleted: true })
    .toArray();
  return docs.map((d) => String(d.category || '').trim()).filter(Boolean);
}

export async function deleteAmenityCategory(category: string): Promise<void> {
  const db = await getDb();
  await db.collection('amenity_library').deleteMany({ category });
  const isBuiltIn = Object.keys(AMENITY_CATEGORIES).some(
    (k) => k.toLowerCase() === category.toLowerCase()
  );
  if (isBuiltIn) {
    await db.collection('amenity_library').updateOne(
      { categoryLower: category.toLowerCase(), deleted: true },
      {
        $setOnInsert: {
          category,
          categoryLower: category.toLowerCase(),
          deleted: true,
          createdAt: new Date().toISOString(),
        },
      },
      { upsert: true }
    );
  }
}
