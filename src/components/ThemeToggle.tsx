import { useEffect, useState } from "react";
import { Moon, Sun } from "lucide-react";
import { cn } from "@/lib/utils";

// Same storage key as the public website, so the theme follows the visitor between both apps.
export default function ThemeToggle({ className }: { className?: string }) {
  const [dark, setDark] = useState(false);

  // index.html applies the saved theme before first paint; only sync the icon here.
  useEffect(() => setDark(document.documentElement.classList.contains("dark")), []);

  function toggle() {
    const next = !dark;
    setDark(next);
    document.documentElement.classList.toggle("dark", next);
    localStorage.setItem("theme", next ? "dark" : "light");
  }

  return (
    <button
      type="button"
      aria-label={dark ? "Use light theme" : "Use dark theme"}
      aria-pressed={dark}
      onClick={toggle}
      className={cn("rounded-sm p-2 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground", className)}
    >
      {dark ? <Sun className="h-[1.1rem] w-[1.1rem]" /> : <Moon className="h-[1.1rem] w-[1.1rem]" />}
    </button>
  );
}
