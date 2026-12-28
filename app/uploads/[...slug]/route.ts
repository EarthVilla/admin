import { NextRequest, NextResponse } from 'next/server';
import fs from 'fs/promises';
import path from 'path';
import { getDb } from '@/lib/mongodb';

const MIME_MAP: Record<string, string> = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.pdf': 'application/pdf',
};

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ slug: string[] }> }
) {
  const { slug } = await context.params;
  if (!slug || slug.some((s) => s.includes('..'))) {
    return new NextResponse('Not found', { status: 404 });
  }

  const fileId = slug[slug.length - 1];
  try {
    const db = await getDb();
    const doc = await db.collection('uploads').findOne({ id: fileId });
    if (doc?.data) {
      const buf = Buffer.isBuffer(doc.data)
        ? doc.data
        : Buffer.from(doc.data.buffer);
      return new NextResponse(buf, {
        headers: {
          'Content-Type': String(doc.contentType || 'application/octet-stream'),
          'Content-Disposition': 'inline',
          'X-Content-Type-Options': 'nosniff',
          'Cache-Control': 'public, max-age=31536000, immutable',
        },
      });
    }
  } catch {
    // fallback to disk below
  }

  const candidates = [
    path.resolve(process.cwd(), '..', 'frontend', 'public', 'uploads', ...slug),
    path.resolve(process.cwd(), 'public', 'uploads', ...slug),
  ];

  for (const filePath of candidates) {
    try {
      const data = await fs.readFile(filePath);
      const ext = path.extname(filePath).toLowerCase();
      return new NextResponse(data, {
        headers: {
          'Content-Type': MIME_MAP[ext] || 'application/octet-stream',
          'Cache-Control': 'public, max-age=31536000, immutable',
        },
      });
    } catch {
      // try next
    }
  }

  return new NextResponse('Not found', { status: 404 });
}
