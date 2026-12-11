import type { ReactNode } from "react";
import { useLogoUrl } from "@/lib/branding";
import { cn } from "@/lib/utils";

// The uploaded logo, or `children` (the text wordmark) when none is set.
export default function BrandLogo({ className, children }: { className?: string; children: ReactNode }) {
  const url = useLogoUrl();
  // The white plate keeps a dark logo readable on dark backgrounds.
  return url
    ? <img src={url} alt="Heritage Repository" className={cn("h-10 w-auto max-w-[12rem] rounded-sm object-contain dark:bg-white dark:p-1", className)} />
    : <>{children}</>;
}
