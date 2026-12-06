"use client";

import { Button } from "@/components/ui/button";

export default function MapError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="flex flex-col items-start gap-4">
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold">Traffic map</h1>
        <p className="text-sm text-muted-foreground">
          Could not load traffic data.
        </p>
        {error.digest && (
          <p className="text-xs text-muted-foreground">
            Reference: {error.digest}
          </p>
        )}
      </div>

      <Button variant="outline" onClick={reset}>
        Try again
      </Button>
    </div>
  );
}
