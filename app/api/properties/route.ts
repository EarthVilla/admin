import { NextRequest, NextResponse } from 'next/server';
import { logSecurityEvent } from '@/lib/audit';
import { getAdminSession } from '@/lib/auth';
import { CITY_IMAGES } from '@/lib/constants';
import { getDestinations } from '@/lib/destinations';
import {
  checkMemoryRateLimit,
  getClientIp,
  propertyCreateSchema,
  verifySameOrigin,
} from '@/lib/security';
import { createProperty, getProperties } from '@/lib/store';

export async function GET(request: NextRequest) {
  const session = await getAdminSession();
  if (!session || session.role !== 'admin') {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const activeOnly = request.nextUrl.searchParams.get('activeOnly') === 'true';
  const properties = await getProperties(activeOnly);
  return NextResponse.json(
    { properties },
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

  const ip = getClientIp(request);
  const rate = checkMemoryRateLimit(`prop-write:${session.email}:${ip}`, 40, 60 * 1000);
  if (!rate.allowed) {
    return NextResponse.json(
      { error: 'Rate limit exceeded. Please slow down.' },
      { status: 429, headers: { 'Retry-After': String(rate.retryAfterSec) } }
    );
  }

  try {
    const raw = await request.json();
    const parsed = propertyCreateSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid property data.' },
        { status: 400 }
      );
    }

    const data = parsed.data;
    const validDestinations = await getDestinations();
    const matchedDest = validDestinations.find((d) => d.name === data.city);
    if (!matchedDest) {
      return NextResponse.json(
        { error: 'Please select an approved destination.' },
        { status: 400 }
      );
    }

    const amenities = Array.isArray(data.amenities)
      ? data.amenities
      : data.amenities
          .split(',')
          .map((a) => a.trim())
          .filter(Boolean);

    const images =
      data.images && data.images.length > 0
        ? data.images
        : [matchedDest.image || CITY_IMAGES[data.city] || ''].filter(Boolean);

    const created = await createProperty({
      name: data.name,
      type: data.type,
      city: data.city,
      category: data.category,
      description: data.description,
      amenities,
      images,
      pdfUrl: data.pdfUrl,
      pdfName: data.pdfName,
      active: data.active,
    });

    await logSecurityEvent({
      action: 'PROPERTY_CREATE',
      actor: session.email,
      ip,
      targetId: created.id,
      success: true,
    });

    return NextResponse.json(
      { property: created },
      { status: 201, headers: { 'Cache-Control': 'no-store' } }
    );
  } catch {
    return NextResponse.json(
      { error: 'Invalid request body.' },
      { status: 400 }
    );
  }
}
