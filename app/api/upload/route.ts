import { Binary } from 'mongodb';
import { NextRequest, NextResponse } from 'next/server';
import path from 'path';
import { logSecurityEvent } from '@/lib/audit';
import { getAdminSession } from '@/lib/auth';
import { getDb } from '@/lib/mongodb';
import {
  checkMemoryRateLimit,
  getClientIp,
  validateImageMagicBytes,
  validatePdfMagicBytes,
  verifySameOrigin,
} from '@/lib/security';

const ALLOWED_IMAGE_MIME_TO_EXT: Record<string, string[]> = {
  'image/jpeg': ['.jpg', '.jpeg'],
  'image/png': ['.png'],
  'image/webp': ['.webp'],
};
const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
const MAX_PDF_BYTES = 5 * 1024 * 1024;

function safeName(original: string, fallbackExt: string): string {
  const ext = path.extname(original).toLowerCase() || fallbackExt;
  const base = path
    .basename(original, ext)
    .replace(/[^a-z0-9-_]/gi, '-')
    .slice(0, 40);
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}-${base}${ext}`;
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
  const rate = checkMemoryRateLimit(`upload:${session.email}:${ip}`, 20, 60 * 1000);
  if (!rate.allowed) {
    return NextResponse.json(
      { error: 'Upload rate limit exceeded.' },
      { status: 429, headers: { 'Retry-After': String(rate.retryAfterSec) } }
    );
  }

  try {
    const formData = await request.formData();
    const imageFiles = formData
      .getAll('images')
      .filter((f): f is File => f instanceof File && f.size > 0);
    const pdfEntry = formData.get('pdf');
    const pdfFile =
      pdfEntry instanceof File && pdfEntry.size > 0 ? pdfEntry : null;

    if (imageFiles.length > 6) {
      return NextResponse.json(
        { error: 'Maximum 6 images can be uploaded per request.' },
        { status: 400 }
      );
    }

    const db = await getDb();
    const uploadsCol = db.collection('uploads');
    const imageUrls: string[] = [];

    for (const file of imageFiles) {
      const allowedExts = ALLOWED_IMAGE_MIME_TO_EXT[file.type];
      const ext = path.extname(file.name).toLowerCase();
      if (!allowedExts || !allowedExts.includes(ext)) {
        return NextResponse.json(
          { error: 'Unsupported image format or mismatched extension.' },
          { status: 400 }
        );
      }
      if (file.size > MAX_IMAGE_BYTES) {
        return NextResponse.json(
          { error: 'Image exceeds 10 MB limit.' },
          { status: 400 }
        );
      }

      const buffer = Buffer.from(await file.arrayBuffer());
      if (!validateImageMagicBytes(buffer, file.type)) {
        return NextResponse.json(
          { error: 'Invalid or corrupted image file content.' },
          { status: 400 }
        );
      }

      const id = safeName(file.name, allowedExts[0]);
      await uploadsCol.insertOne({
        id,
        filename: path.basename(file.name).slice(0, 120),
        contentType: file.type,
        data: new Binary(buffer),
        uploadedBy: session.email,
        createdAt: new Date().toISOString(),
      });
      imageUrls.push(`/uploads/images/${id}`);
    }

    let pdfUrl = '';
    let pdfName = '';
    if (pdfFile) {
      const ext = path.extname(pdfFile.name).toLowerCase();
      if (pdfFile.type !== 'application/pdf' || ext !== '.pdf') {
        return NextResponse.json(
          { error: 'Only genuine PDF files are supported.' },
          { status: 400 }
        );
      }
      if (pdfFile.size > MAX_PDF_BYTES) {
        return NextResponse.json(
          { error: 'PDF file exceeds 5 MB limit.' },
          { status: 400 }
        );
      }

      const buffer = Buffer.from(await pdfFile.arrayBuffer());
      if (!validatePdfMagicBytes(buffer)) {
        return NextResponse.json(
          { error: 'Invalid PDF file content.' },
          { status: 400 }
        );
      }

      const id = safeName(pdfFile.name, '.pdf');
      await uploadsCol.insertOne({
        id,
        filename: path.basename(pdfFile.name).slice(0, 120),
        contentType: 'application/pdf',
        data: new Binary(buffer),
        uploadedBy: session.email,
        createdAt: new Date().toISOString(),
      });
      pdfUrl = `/uploads/pdfs/${id}`;
      pdfName = path.basename(pdfFile.name).slice(0, 120);
    }

    await logSecurityEvent({
      action: 'FILE_UPLOAD',
      actor: session.email,
      ip,
      success: true,
      details: `images=${imageUrls.length}, pdf=${pdfUrl ? 'yes' : 'no'}`,
    });

    return NextResponse.json(
      { imageUrls, pdfUrl, pdfName },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch {
    return NextResponse.json({ error: 'Upload failed.' }, { status: 500 });
  }
}
