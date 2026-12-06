import { getSession } from "@/lib/auth/session";
import { getLatestForecast } from "@/lib/forecasts/data-access";
import { NextResponse } from "next/server";

export const GET = async () => {
  const session = await getSession();
  if (!session)
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });

  return NextResponse.json(await getLatestForecast());
};
