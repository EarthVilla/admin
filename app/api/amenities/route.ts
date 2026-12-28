import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import {
  addCustomAmenity,
  AMENITY_CATEGORIES,
  deleteAmenityCategory,
  getCustomAmenities,
  getDeletedAmenityCategories,
} from '@/lib/amenities';
import { logSecurityEvent } from '@/lib/audit';
import { getAdminSession } from '@/lib/auth';
import { getClientIp, verifySameOrigin } from '@/lib/security';

const customAmenitySchema = z
  .object({
    category: z.string().trim().min(2, 'Enter a category name.').max(60),
    name: z.string().trim().min(1, 'Enter an amenity name first.').max(55),
  })
  .strict();

export async function GET() {
  const session = await getAdminSession();
  if (!session || session.role !== 'admin') {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const customAmenities = await getCustomAmenities();
  return NextResponse.json(
    { customAmenities },
    { headers: { 'Cache-Control': 'no-store' } }
  );
}

export async function POST(request: NextRequest) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ error: 'Forbidden origin.' }, { status: 403 });
  }
  const session = await getAdminSession();
  if (!session || session.role !== 'admin') {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const raw = await request.json();
    const parsed = customAmenitySchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid amenity.' },
        { status: 400 }
      );
    }

    const cleanCategory = parsed.data.category.replace(/\s+/g, ' ');
    const cleanName = parsed.data.name.replace(/\s+/g, ' ');

    const existingCustom = await getCustomAmenities();
    const matchedKey =
      Object.keys(AMENITY_CATEGORIES).find(
        (k) => k.toLowerCase() === cleanCategory.toLowerCase()
      ) ||
      Object.keys(existingCustom).find(
        (k) => k.toLowerCase() === cleanCategory.toLowerCase()
      ) ||
      cleanCategory;

    const allInCat = [
      ...(AMENITY_CATEGORIES[matchedKey] || []),
      ...(existingCustom[matchedKey] || []),
    ];
    if (allInCat.some((x) => x.toLowerCase() === cleanName.toLowerCase())) {
      return NextResponse.json(
        { error: 'This amenity already exists in that category.' },
        { status: 409 }
      );
    }

    await addCustomAmenity(matchedKey, cleanName);
    await logSecurityEvent({
      action: 'PROPERTY_UPDATE',
      actor: session.email,
      ip: getClientIp(request),
      targetId: matchedKey,
      success: true,
      details: `Added custom amenity: ${cleanName}`,
    });

    return NextResponse.json(
      { category: matchedKey, name: cleanName },
      { status: 201, headers: { 'Cache-Control': 'no-store' } }
    );
  } catch {
    return NextResponse.json(
      { error: 'Could not save amenity.' },
      { status: 400 }
    );
  }
}

const deleteCategorySchema = z
  .object({
    category: z.string().trim().min(1, 'Category name is required.').max(60),
  })
  .strict();

export async function DELETE(request: NextRequest) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ error: 'Forbidden origin.' }, { status: 403 });
  }
  const session = await getAdminSession();
  if (!session || session.role !== 'admin') {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const raw = await request.json();
    const parsed = deleteCategorySchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid category.' },
        { status: 400 }
      );
    }

    const cleanCategory = parsed.data.category.replace(/\s+/g, ' ');
    const builtInMatch = Object.keys(AMENITY_CATEGORIES).find(
      (k) => k.toLowerCase() === cleanCategory.toLowerCase()
    );
    const existingCustom = await getCustomAmenities();
    const customMatch = Object.keys(existingCustom).find(
      (k) => k.toLowerCase() === cleanCategory.toLowerCase()
    );
    const matchedKey = builtInMatch || customMatch;

    if (!matchedKey) {
      return NextResponse.json(
        { error: 'Category not found.' },
        { status: 404 }
      );
    }

    const deletedList = await getDeletedAmenityCategories();
    if (deletedList.some((c) => c.toLowerCase() === matchedKey.toLowerCase())) {
      return NextResponse.json(
        { error: 'Category already deleted.' },
        { status: 404 }
      );
    }

    await deleteAmenityCategory(matchedKey);
    await logSecurityEvent({
      action: 'PROPERTY_UPDATE',
      actor: session.email,
      ip: getClientIp(request),
      targetId: matchedKey,
      success: true,
      details: `Deleted amenity category: ${matchedKey}`,
    });

    return NextResponse.json(
      { ok: true, category: matchedKey },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch {
    return NextResponse.json(
      { error: 'Could not delete category.' },
      { status: 400 }
    );
  }
}
