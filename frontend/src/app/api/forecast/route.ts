import { getSession } from "@/lib/auth/session";
import { getLatestForecast } from "@/lib/forecasts/data-access";
import { NextResponse } from "next/server";

// checks the session itself so the browser gets a 401 instead of an
// unauthorized() interrupt
export const GET = async () => {
  const session = await getSession();
  if (!session)
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });

  return NextResponse.json(await getLatestForecast());
};
