import { NextRequest, NextResponse } from 'next/server';
import { logSecurityEvent } from '@/lib/audit';
import { getAdminSession } from '@/lib/auth';
import {
  addDestination,
  getDestinations,
  removeDestination,
  updateDestinationImage,
} from '@/lib/destinations';
import {
  destinationCreateSchema,
  destinationImageUpdateSchema,
  destinationNameSchema,
  getClientIp,
  verifySameOrigin,
} from '@/lib/security';
import { getProperties } from '@/lib/store';

export async function GET() {
  const session = await getAdminSession();
  if (!session || session.role !== 'admin') {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const destinations = await getDestinations();
  return NextResponse.json(
    { destinations },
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
    const parsed = destinationCreateSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid destination.' },
        { status: 400 }
      );
    }

    const cleanName = parsed.data.name.replace(/\s+/g, ' ');
    const existing = await getDestinations();
    if (
      existing.some((d) => d.name.toLowerCase() === cleanName.toLowerCase())
    ) {
      return NextResponse.json(
        { error: 'This destination is already in the list.' },
        { status: 409 }
      );
    }

    const destination = await addDestination(cleanName, parsed.data.image);
    await logSecurityEvent({
      action: 'PROPERTY_CREATE',
      actor: session.email,
      ip: getClientIp(request),
      targetId: cleanName,
      success: true,
      details: 'Added destination',
    });

    return NextResponse.json(
      { destination },
      { status: 201, headers: { 'Cache-Control': 'no-store' } }
    );
  } catch {
    return NextResponse.json(
      { error: 'Could not add destination.' },
      { status: 400 }
    );
  }
}

export async function PATCH(request: NextRequest) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ error: 'Forbidden origin.' }, { status: 403 });
  }
  const session = await getAdminSession();
  if (!session || session.role !== 'admin') {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const raw = await request.json();
    const parsed = destinationImageUpdateSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid destination.' },
        { status: 400 }
      );
    }

    const updated = await updateDestinationImage(
      parsed.data.name,
      parsed.data.image
    );
    if (!updated) {
      return NextResponse.json(
        { error: 'Destination not found.' },
        { status: 404 }
      );
    }

    await logSecurityEvent({
      action: 'PROPERTY_UPDATE',
      actor: session.email,
      ip: getClientIp(request),
      targetId: parsed.data.name,
      success: true,
      details: parsed.data.image
        ? 'Updated destination cover image'
        : 'Removed destination cover image',
    });

    return NextResponse.json(
      { destination: updated },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch {
    return NextResponse.json(
      { error: 'Could not update destination.' },
      { status: 400 }
    );
  }
}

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
    const parsed = destinationNameSchema.safeParse(raw?.name);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Invalid destination name.' },
        { status: 400 }
      );
    }

    const props = await getProperties(false);
    if (props.some((p) => p.city === parsed.data)) {
      return NextResponse.json(
        {
          error:
            'This destination is assigned to a property. Reassign or remove that property first.',
        },
        { status: 409 }
      );
    }

    const removed = await removeDestination(parsed.data);
    if (!removed) {
      return NextResponse.json(
        { error: 'Destination not found.' },
        { status: 404 }
      );
    }

    await logSecurityEvent({
      action: 'PROPERTY_DELETE',
      actor: session.email,
      ip: getClientIp(request),
      targetId: parsed.data,
      success: true,
      details: 'Removed destination',
    });

    return NextResponse.json(
      { ok: true },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch {
    return NextResponse.json(
      { error: 'Could not remove destination.' },
      { status: 400 }
    );
  }
}
