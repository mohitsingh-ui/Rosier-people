import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getViewer } from "@/lib/auth/viewer";

/** Profile photos: visible to anyone signed in (like the people directory). URLs carry a version, so they cache well. */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const v = await getViewer();
  if (!v) return new NextResponse(null, { status: 401 });
  const { id } = await params;
  const p = await db.employeePhoto.findUnique({ where: { employeeId: id } });
  if (!p) return new NextResponse(null, { status: 404, headers: { "Cache-Control": "no-store" } });
  return new NextResponse(new Uint8Array(p.data), {
    headers: { "Content-Type": p.mimeType, "Cache-Control": "private, max-age=31536000, immutable", "X-Content-Type-Options": "nosniff", "Content-Security-Policy": "default-src 'none'" },
  });
}
