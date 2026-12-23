import { NextRequest, NextResponse } from 'next/server';
import { getAuthenticatedUser } from '@/lib/auth/middleware';
import supabaseAdmin from '@/lib/supabase/server';

const ALLOWED_MIME_TO_EXT: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'application/pdf': 'pdf',
};

const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB

export async function POST(req: NextRequest) {
  try {
    const user = await getAuthenticatedUser(req);
    if (!user) return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });

    const body = await req.json().catch(() => ({}));
    const { file, folder } = body;

    if (typeof file !== 'string' || !file.trim()) {
      return NextResponse.json({ success: false, message: 'File is required' }, { status: 400 });
    }

    let url = '/uploads/doc-placeholder.png';

    // If file is base64 data URL, validate MIME type and size, then upload scoped to user.id
    if (file.startsWith('data:')) {
      const matches = file.match(/^data:([a-zA-Z0-9.+\/-]+);base64,(.+)$/);
      if (!matches || matches.length !== 3) {
        return NextResponse.json({ success: false, message: 'Invalid file data URL' }, { status: 400 });
      }

      const contentType = matches[1].toLowerCase();
      const ext = ALLOWED_MIME_TO_EXT[contentType];
      if (!ext) {
        return NextResponse.json(
          { success: false, message: 'Unsupported file type. Only JPEG, PNG, WebP, and PDF are allowed.' },
          { status: 400 }
        );
      }

      const buffer = Buffer.from(matches[2], 'base64');
      if (buffer.length === 0 || buffer.length > MAX_FILE_SIZE_BYTES) {
        return NextResponse.json(
          { success: false, message: 'File size must be between 1 byte and 10 MB.' },
          { status: 400 }
        );
      }

      const cleanFolder = String(folder || 'kyc')
        .replace(/[^a-zA-Z0-9_-]/g, '_')
        .slice(0, 40) || 'kyc';
      const filePath = `${user.id}/${cleanFolder}/${Date.now()}.${ext}`;
      url = file;

      try {
        const { data, error } = await supabaseAdmin.storage
          .from('documents')
          .upload(filePath, buffer, {
            contentType,
            upsert: false,
          });

        if (!error && data) {
          const { data: pubData } = supabaseAdmin.storage
            .from('documents')
            .getPublicUrl(filePath);
          if (pubData?.publicUrl) {
            url = pubData.publicUrl;
          }
        }
      } catch {
        // Fallback to validated base64 string if storage bucket unavailable
      }
    } else if (file.startsWith('https://') || file.startsWith('http://') || file.startsWith('/')) {
      url = file;
    } else {
      return NextResponse.json({ success: false, message: 'Invalid file format' }, { status: 400 });
    }

    return NextResponse.json({
      success: true,
      url,
      data: { url },
    });
  } catch (error: any) {
    return NextResponse.json({ success: false, message: 'Upload failed' }, { status: 500 });
  }
}
