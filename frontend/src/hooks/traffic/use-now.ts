"use client";

import { useEffect, useState } from "react";

const TICK_MS = 30_000;

export const useNow = (initialNow: number) => {
  const [now, setNow] = useState(initialNow);

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), TICK_MS);
    return () => clearInterval(timer);
  }, []);

  return now;
};
