"use server";
import { z } from "zod";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { action, UserError, zId } from "@/lib/action";
import { AuthzError, can, type Viewer } from "@/lib/auth/viewer";
import { audit } from "@/lib/audit";

const MAX_BYTES = 1.5 * 1024 * 1024; // the browser resizes to ~400px first, so real photos are ~40 KB
const TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

/** You can change your own photo; HR can change anyone's. */
function assertCanEditPhoto(v: Viewer, employeeId: string) {
  if (employeeId === v.employeeId || can(v, "people.edit")) return;
  throw new AuthzError("You can only change your own photo.");
}

/** Image files start with known bytes; don't trust the browser's type alone. */
function sniff(b: Buffer) {
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  if (b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "image/png";
  if (b.subarray(0, 4).toString() === "RIFF" && b.subarray(8, 12).toString() === "WEBP") return "image/webp";
  return null;
}

export const setPhoto = action(z.object({ employeeId: zId, photo: z.instanceof(File) }), async ({ employeeId, photo }, v) => {
  assertCanEditPhoto(v, employeeId);
  if (!photo.size) throw new UserError("Choose a photo.");
  if (photo.size > MAX_BYTES) throw new UserError("That photo is too large. Try a smaller one.");
  const data = Buffer.from(await photo.arrayBuffer());
  const type = sniff(data);
  if (!type || !TYPES.has(type)) throw new UserError("Use a JPG, PNG or WebP photo.");
  const e = await db.employee.findUnique({ where: { id: employeeId }, select: { firstName: true, lastName: true } });
  if (!e) throw new UserError("Employee not found.");
  await db.employeePhoto.upsert({ where: { employeeId }, create: { employeeId, data, mimeType: type }, update: { data, mimeType: type } });
  await db.employee.update({ where: { id: employeeId }, data: { photoUrl: `/api/photos/${employeeId}?v=${Date.now().toString(36)}` } });
  await audit(v, { action: "employee.photo.update", entity: "Employee", entityId: employeeId, summary: `${v.employee?.firstName ?? v.email} updated ${employeeId === v.employeeId ? "their" : `${e.firstName} ${e.lastName}'s`} profile photo.` });
  revalidatePath("/", "layout");
  return { ok: true as const, message: "Profile photo updated." };
});

export const removePhoto = action(z.object({ employeeId: zId }), async ({ employeeId }, v) => {
  assertCanEditPhoto(v, employeeId);
  await db.employeePhoto.deleteMany({ where: { employeeId } });
  await db.employee.update({ where: { id: employeeId }, data: { photoUrl: null } });
  await audit(v, { action: "employee.photo.remove", entity: "Employee", entityId: employeeId, summary: `${v.employee?.firstName ?? v.email} removed a profile photo.` });
  revalidatePath("/", "layout");
  return { ok: true as const, message: "Profile photo removed." };
});
