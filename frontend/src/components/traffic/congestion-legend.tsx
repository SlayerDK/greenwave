import {
  CONGESTION_STYLE,
  STALE_STYLE,
  type CongestionStyle,
} from "@/components/traffic/congestion-style";

const LegendEntry = ({ color, label }: { color: string; label: string }) => (
  <li className="flex items-center gap-2">
    <span
      aria-hidden
      className="h-1.5 w-6 rounded-full"
      style={{ backgroundColor: color }}
    />
    <span className="text-muted-foreground">{label}</span>
  </li>
);

export const CongestionLegend = ({
  levels = CONGESTION_STYLE,
  caption,
  showStale = false,
}: {
  levels?: readonly CongestionStyle[];
  caption?: string;
  showStale?: boolean;
}) => (
  <div className="flex flex-col gap-1">
    <ul className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
      {levels.map(({ level, color, label }) => (
        <LegendEntry key={level} color={color} label={label} />
      ))}
      {showStale && <LegendEntry {...STALE_STYLE} />}
    </ul>
    {caption && <p className="text-xs text-muted-foreground">{caption}</p>}
  </div>
);
