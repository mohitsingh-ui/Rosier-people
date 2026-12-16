import { cn, initials } from "@/lib/utils";
import { accentFor } from "@/lib/colors";

export function EmployeeAvatar({ employee, size = 36, className }: { employee: { firstName: string; lastName: string; photoUrl?: string | null; id?: string }; size?: number; className?: string }) {
  const c = accentFor(employee.id ?? `${employee.firstName}${employee.lastName}`);
  const style = { width: size, height: size, fontSize: Math.max(10, size * 0.36) };
  if (employee.photoUrl)
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={employee.photoUrl} alt="" loading="lazy" style={style} className={cn("rounded-full object-cover ring-2 ring-white shrink-0 bg-soft", className)} />;
  return (
    <span aria-hidden style={{ ...style, background: c.bg, color: c.fg }} className={cn("inline-flex shrink-0 items-center justify-center rounded-full font-semibold ring-2 ring-white", className)}>
      {initials(employee)}
    </span>
  );
}
