import { useState, type ReactNode } from "react";
import { Eye, EyeOff } from "lucide-react";
import { Input } from "@/components/ui/input";

// Same rule the backend enforces on sign-up and password reset.
export const validatePassword = (p: string): string | null => {
  if (p.length < 8) return "Use at least 8 characters";
  if (!/[A-Z]/.test(p)) return "Include an uppercase letter";
  if (!/[a-z]/.test(p)) return "Include a lowercase letter";
  if (!/[^A-Za-z0-9]/.test(p)) return "Include a special character";
  return null;
};

// Shared pieces for the sign-in, sign-up and recovery screens.
export function AuthHeading({ eyebrow, title, children }: { eyebrow: string; title: ReactNode; children?: ReactNode }) {
  return (
    <div className="mb-8 space-y-3">
      <p className="eyebrow">{eyebrow}</p>
      <h1 className="text-[clamp(2.4rem,5vw,3.2rem)] font-medium leading-[1] tracking-[-0.02em]">{title}</h1>
      {children && <p className="text-muted-foreground">{children}</p>}
    </div>
  );
}

export function FormNotice({ tone, children }: { tone: "error" | "success"; children: ReactNode }) {
  return tone === "error" ? (
    <p role="alert" className="border-l-2 border-destructive bg-destructive/5 px-4 py-3 text-sm text-destructive">
      {children}
    </p>
  ) : (
    <p role="status" className="border-l-2 border-tier-public bg-tier-public/5 px-4 py-3 text-sm">
      {children}
    </p>
  );
}

export function PasswordInput(props: React.ComponentProps<typeof Input>) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <Input {...props} type={show ? "text" : "password"} className="pr-11" />
      <button
        type="button"
        className="absolute right-1 top-1/2 -translate-y-1/2 rounded-sm p-2 text-muted-foreground hover:text-foreground"
        onClick={() => setShow(!show)}
        aria-label={show ? "Hide password" : "Show password"}
      >
        {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
      </button>
    </div>
  );
}
