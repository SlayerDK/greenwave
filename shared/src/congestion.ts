// keep in sync with the TrafficCongestion enum in schema.prisma
export const CONGESTION_LEVELS = [
  "free",
  "light",
  "moderate",
  "heavy",
  "closed",
] as const;

// relativeSpeed is current speed in % of free flow. TomTom sends currentSpeed 0
// for a closed road.
export const classifyCongestion = ({
  currentSpeed,
  relativeSpeed,
}: {
  currentSpeed: number;
  relativeSpeed: number;
}) => {
  if (currentSpeed === 0) return "closed";
  if (relativeSpeed < 50) return "heavy";
  if (relativeSpeed < 75) return "moderate";
  if (relativeSpeed < 90) return "light";

  return "free";
};

export type CongestionLevel = ReturnType<typeof classifyCongestion>;

export const CONGESTED_LENGTH_SHARE = 0.2;
export const SLOWER_THAN_USUAL_RATIO = 1.3;
export const FLAG_SWITCH_READINGS = 3;
export const STATE_TTL_SECONDS = 300;
