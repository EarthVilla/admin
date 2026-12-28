import { NextRequest, NextResponse } from 'next/server';
import { logSecurityEvent } from '@/lib/audit';
import { getAdminSession } from '@/lib/auth';
import { getCategoriesForType, PropertyType } from '@/lib/constants';
import { getDestinations } from '@/lib/destinations';
import {
  checkMemoryRateLimit,
  getClientIp,
  propertyIdSchema,
  propertyUpdateSchema,
  verifySameOrigin,
} from '@/lib/security';
import { deleteProperty, updateProperty } from '@/lib/store';

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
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
      { error: 'Rate limit exceeded.' },
      { status: 429, headers: { 'Retry-After': String(rate.retryAfterSec) } }
    );
  }

  try {
    const { id } = await context.params;
    const idCheck = propertyIdSchema.safeParse(id);
    if (!idCheck.success) {
      return NextResponse.json(
        { error: 'Invalid property ID.' },
        { status: 400 }
      );
    }

    const raw = await request.json();
    const parsed = propertyUpdateSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid update payload.' },
        { status: 400 }
      );
    }

    const patch = parsed.data;
    if (patch.city) {
      const validDestinations = await getDestinations();
      if (!validDestinations.some((d) => d.name === patch.city)) {
        return NextResponse.json(
          { error: 'Please select an approved destination.' },
          { status: 400 }
        );
      }
    }
    if (patch.type && patch.category) {
      const allowed = getCategoriesForType(patch.type as PropertyType);
      if (!allowed.includes(patch.category)) {
        return NextResponse.json(
          { error: 'Invalid BHK / room category for property type.' },
          { status: 400 }
        );
      }
    }

    const updated = await updateProperty(idCheck.data, patch);
    if (!updated) {
      return NextResponse.json(
        { error: 'Property not found.' },
        { status: 404 }
      );
    }

    await logSecurityEvent({
      action: 'PROPERTY_UPDATE',
      actor: session.email,
      ip,
      targetId: idCheck.data,
      success: true,
    });

    return NextResponse.json(
      { property: updated },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch {
    return NextResponse.json(
      { error: 'Failed to update property.' },
      { status: 400 }
    );
  }
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ error: 'Forbidden origin.' }, { status: 403 });
  }

  const session = await getAdminSession();
  if (!session || session.role !== 'admin') {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const ip = getClientIp(request);
  const { id } = await context.params;
  const idCheck = propertyIdSchema.safeParse(id);
  if (!idCheck.success) {
    return NextResponse.json(
      { error: 'Invalid property ID.' },
      { status: 400 }
    );
  }

  const removed = await deleteProperty(idCheck.data);
  if (!removed) {
    return NextResponse.json({ error: 'Property not found.' }, { status: 404 });
  }

  await logSecurityEvent({
    action: 'PROPERTY_DELETE',
    actor: session.email,
    ip,
    targetId: idCheck.data,
    success: true,
  });

  return NextResponse.json(
    { ok: true },
    { headers: { 'Cache-Control': 'no-store' } }
  );
}
