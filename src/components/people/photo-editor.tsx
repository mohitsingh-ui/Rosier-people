"use client";
import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Camera, Trash2, Loader2 } from "lucide-react";
import { EmployeeAvatar } from "@/components/ui/avatar";
import { useToast } from "@/components/ui/toast";
import { setPhoto, removePhoto } from "@/server/photos";
import { cn } from "@/lib/utils";

/** Square-crops and shrinks a photo in the browser (400×400 JPEG) before upload. */
async function shrink(file: File, size = 400): Promise<File> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error("bad image")); i.src = url; });
    const side = Math.min(img.naturalWidth, img.naturalHeight);
    const c = document.createElement("canvas");
    c.width = c.height = size;
    const ctx = c.getContext("2d")!;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(img, (img.naturalWidth - side) / 2, (img.naturalHeight - side) / 2, side, side, 0, 0, size, size);
    const blob = await new Promise<Blob>((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error("encode"))), "image/jpeg", 0.86));
    return new File([blob], "photo.jpg", { type: "image/jpeg" });
  } finally {
    URL.revokeObjectURL(url);
  }
}

type Emp = { id: string; firstName: string; lastName: string; photoUrl: string | null };

/** Avatar with a camera button: tap to add or change the profile photo. */
export function PhotoEditor({ employee, size = 92, className }: { employee: Emp; size?: number; className?: string }) {
  const input = useRef<HTMLInputElement>(null);
  const [pending, start] = useTransition();
  const [menu, setMenu] = useState(false);
  const toast = useToast();
  const router = useRouter();

  const onFile = (f: File | undefined) => {
    if (!f) return;
    start(async () => {
      try {
        const small = await shrink(f);
        const fd = new FormData();
        fd.set("employeeId", employee.id);
        fd.set("photo", small);
        const r = await setPhoto(fd);
        if (r.ok) { toast("success", r.message ?? "Photo updated"); router.refresh(); } else toast("error", r.error);
      } catch {
        toast("error", "Couldn't read that photo. Try a JPG or PNG.");
      } finally {
        if (input.current) input.current.value = "";
      }
    });
  };
  const onRemove = () => start(async () => {
    setMenu(false);
    const r = await removePhoto({ employeeId: employee.id });
    if (r.ok) { toast("success", r.message ?? "Removed"); router.refresh(); } else toast("error", r.error);
  });

  return (
    <div className={cn("relative inline-block shrink-0", className)}>
      <button type="button" onClick={() => (employee.photoUrl ? setMenu((m) => !m) : input.current?.click())} className="group relative rounded-full" aria-label={employee.photoUrl ? "Change profile photo" : "Add profile photo"} disabled={pending}>
        <EmployeeAvatar employee={employee} size={size} className="ring-4" />
        <span className="absolute inset-0 rounded-full bg-ink/45 text-white text-[11px] font-medium grid place-items-center opacity-0 group-hover:opacity-100 transition-opacity">{employee.photoUrl ? "Change" : "Add photo"}</span>
        <span className="absolute bottom-0.5 right-0.5 size-8 rounded-full bg-gradient-to-br from-orange to-pink text-white grid place-items-center ring-[3px] ring-white shadow-pop">
          {pending ? <Loader2 className="size-4 animate-spin" /> : <Camera className="size-4" />}
        </span>
      </button>
      <input ref={input} type="file" accept="image/jpeg,image/png,image/webp,image/heic,image/*" className="sr-only" onChange={(e) => onFile(e.target.files?.[0])} />
      {menu && (
        <div className="absolute left-0 top-full mt-2 w-48 card shadow-pop p-1.5 z-20">
          <button type="button" onClick={() => { setMenu(false); input.current?.click(); }} className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-[13.5px] hover:bg-soft"><Camera className="size-4 text-orange" />Change photo</button>
          <button type="button" onClick={onRemove} className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-[13.5px] hover:bg-soft text-bad"><Trash2 className="size-4" />Remove photo</button>
        </div>
      )}
    </div>
  );
}
