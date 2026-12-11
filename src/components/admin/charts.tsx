import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  ArcElement, BarController, BarElement, CategoryScale, Chart, DoughnutController, Filler, Legend,
  LinearScale, LineController, LineElement, PointElement, Tooltip, type ChartConfiguration,
} from "chart.js";
import { cn } from "@/lib/utils";

Chart.register(
  ArcElement, BarController, BarElement, CategoryScale, DoughnutController, Filler, Legend,
  LinearScale, LineController, LineElement, PointElement, Tooltip,
);

/** A dashboard card: coloured top edge, tag and title on the left, controls and total on the right. */
export function Panel({ tag, title, total, actions, accent = "#257de0", className, children }: {
  tag: string;
  title: string;
  total?: number;
  actions?: ReactNode;
  accent?: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section className={cn("flex min-w-0 flex-col rounded-xl border border-t-[3px] bg-card shadow-sm", className)} style={{ borderTopColor: accent }}>
      <div className="flex flex-wrap items-center justify-between gap-3 border-b px-5 py-3">
        <div>
          <span className="inline-block rounded-full border border-amber-300 bg-amber-50 px-2.5 text-[0.65rem] font-bold uppercase tracking-wider text-amber-700 dark:border-amber-700/60 dark:bg-amber-950/40 dark:text-amber-300">
            {tag}
          </span>
          <h2 className="mt-1 text-lg font-semibold leading-tight">{title}</h2>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {actions}
          {total !== undefined && (
            <span className="rounded-full border bg-muted/40 px-3 py-0.5 text-sm font-semibold tabular-nums text-muted-foreground">
              Total {total.toLocaleString()}
            </span>
          )}
        </div>
      </div>
      <div className="flex-1 p-5">{children}</div>
    </section>
  );
}

export function Segmented<T extends string | number>({ label, value, options, onChange }: {
  label: string;
  value: T;
  options: [T, string][];
  onChange: (value: T) => void;
}) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap overflow-hidden rounded-md border text-sm">
      {options.map(([option, text]) => (
        <button
          key={option}
          type="button"
          aria-pressed={option === value}
          onClick={() => onChange(option)}
          className={cn("px-2.5 py-1 transition-colors", option === value ? "bg-foreground text-background" : "hover:bg-muted")}
        >
          {text}
        </button>
      ))}
    </div>
  );
}

// Categorical colours in fixed order, with separate steps for the dark theme.
const CATEGORICAL = {
  light: ["#257de0", "#f47230", "#00b894", "#f2a600", "#ee7fac", "#008a17", "#6a4ce2", "#ec4647"],
  dark: ["#338ced", "#e76624", "#00a888", "#d28e05", "#e24d8b", "#0aac23", "#9887ef", "#eb6263"],
};

/** Canvas cannot use CSS classes, so charts redraw with the new colours when the theme changes. */
function useDarkTheme() {
  const isDark = () => document.documentElement.classList.contains("dark");
  const [dark, setDark] = useState(isDark);
  useEffect(() => {
    const observer = new MutationObserver(() => setDark(isDark()));
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
    return () => observer.disconnect();
  }, []);
  return dark;
}

export type Dataset = {
  label: string;
  data: number[];
  /** A fixed colour, or "primary". Doughnuts without `colors` use the categorical palette. */
  color?: string;
  colors?: string[];
};

type ChartViewProps = {
  type: "bar" | "line" | "doughnut";
  /** Names the chart for screen readers and heads the table view. */
  title: string;
  labels: string[];
  datasets: Dataset[];
  stacked?: boolean;
  horizontal?: boolean;
  /** Set false when the page already lists the series itself. */
  legend?: boolean;
  /** Called with the index of the clicked bar or slice. */
  onSelect?: (index: number) => void;
  height?: number;
  empty?: string;
};

export function ChartView({ type, title, labels, datasets, stacked, horizontal, legend = true, onSelect, height = 260, empty = "No data yet." }: ChartViewProps) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const select = useRef(onSelect);
  select.current = onSelect;
  const dark = useDarkTheme();
  const hasData = datasets.some((set) => set.data.some((n) => n > 0));
  // Compared by value, so an unrelated re-render of the page does not redraw and re-animate.
  const spec = JSON.stringify({ type, labels, datasets, stacked, horizontal, legend, clickable: !!onSelect });

  useEffect(() => {
    if (!hasData || !canvas.current) return;
    const { type, labels, datasets, stacked, horizontal, legend, clickable } = JSON.parse(spec) as ChartViewProps & { clickable: boolean };
    const style = getComputedStyle(document.documentElement);
    const token = (name: string, alpha = 1) => `hsla(${style.getPropertyValue(name).trim().split(/\s+/).join(", ")}, ${alpha})`;
    const ink = token("--muted-foreground");
    const surface = token("--card");
    const palette = CATEGORICAL[dark ? "dark" : "light"];
    const round = type === "doughnut";
    Chart.defaults.font.family = getComputedStyle(document.body).fontFamily;

    const config = {
      type,
      data: {
        labels,
        datasets: datasets.map(({ label, data, color, colors }) => {
          const solid = color === "primary" ? token("--primary") : color ?? palette[0];
          if (round) {
            return { label, data, backgroundColor: colors ?? labels.map((_, i) => palette[i % palette.length]), borderColor: surface, borderWidth: 2, hoverOffset: 8 };
          }
          if (type === "line") {
            const fill = color === "primary" ? token("--primary", 0.15) : `${solid}26`;
            return { label, data, borderColor: solid, backgroundColor: fill, fill: true, cubicInterpolationMode: "monotone" as const, borderWidth: 2.5, pointRadius: 4, pointHoverRadius: 6, pointBorderWidth: 2.5, pointBackgroundColor: surface, pointBorderColor: solid, pointHoverBackgroundColor: solid };
          }
          return { label, data, backgroundColor: solid, hoverBackgroundColor: solid, borderColor: surface, borderWidth: stacked ? 1 : 0, borderRadius: 4, maxBarThickness: 28 };
        }),
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        indexAxis: horizontal ? "y" : "x",
        cutout: round ? "64%" : undefined,
        // Anywhere in a column or row counts, so small values are still easy to hover and click.
        interaction: round ? { mode: "nearest", intersect: true } : { mode: "index", intersect: false, axis: horizontal ? "y" : "x" },
        onClick: (_event, elements) => elements[0] && select.current?.(elements[0].index),
        onHover: (event, elements) => {
          const target = event.native?.target as HTMLElement | null;
          if (target) target.style.cursor = clickable && elements.length ? "pointer" : "default";
        },
        plugins: {
          legend: {
            display: legend && (round || datasets.length > 1),
            position: round ? "bottom" : "top",
            align: round ? "center" : "start",
            labels: { color: token("--foreground"), usePointStyle: true, boxWidth: 8 },
          },
          tooltip: { backgroundColor: token("--foreground"), titleColor: token("--background"), bodyColor: token("--background"), padding: 10, usePointStyle: true },
        },
        scales: round ? {} : Object.fromEntries((["x", "y"] as const).map((axis) => {
          const isValue = axis === (horizontal ? "x" : "y");
          return [axis, {
            stacked,
            beginAtZero: true,
            border: { display: false },
            grid: { display: isValue, color: token("--border", 0.7) },
            ticks: { color: ink, ...(isValue ? { precision: 0 } : { maxRotation: 0, autoSkip: !horizontal, autoSkipPadding: 12 }) },
          }];
        })),
      },
    } as ChartConfiguration;

    const chart = new Chart(canvas.current, config);
    return () => chart.destroy();
  }, [spec, dark, hasData]);

  if (!hasData) {
    return <p style={{ height }} className="flex items-center justify-center border border-dashed text-muted-foreground">{empty}</p>;
  }

  return (
    <div>
      <div className="relative" style={{ height }}>
        <canvas ref={canvas} role="img" aria-label={`${title}. The figures are in the table below.`} />
      </div>
      <details className="mt-3 text-sm">
        <summary className="cursor-pointer text-muted-foreground">View as table</summary>
        <div className="mt-2 max-h-56 overflow-auto">
          <table className="w-full tabular-nums">
            <caption className="sr-only">{title}</caption>
            <thead>
              <tr className="border-b text-left">
                <th className="py-1 font-medium">Name</th>
                {datasets.map((set) => <th key={set.label} className="py-1 text-right font-medium">{set.label}</th>)}
              </tr>
            </thead>
            <tbody>
              {labels.map((label, i) => (
                <tr key={`${i}-${label}`} className="border-b border-border/60">
                  <td className="py-1">{label}</td>
                  {datasets.map((set) => <td key={set.label} className="py-1 text-right">{set.data[i]}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  );
}
