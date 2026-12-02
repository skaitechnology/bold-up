import { NextResponse, type NextRequest } from "next/server";
import { allow, clientIp } from "@/lib/rate-limit";
import { parseWeather, parseWeatherPoint, weatherUrl } from "@/lib/weather";

/**
 * Current weather for a point, from Open-Meteo (data under CC BY 4.0).
 * Called by the server, so nothing about the visitor reaches Open-Meteo: only a point
 * rounded to two decimals, whose answer is shared by everyone for 15 minutes.
 * OPEN_METEO_API_KEY (optional) uses the paid service, required for commercial use.
 */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const point = parseWeatherPoint(params.get("lat"), params.get("lng"));
  if (!point) return NextResponse.json({ weather: null }, { status: 400 });
  if (!(await allow(`weather:${await clientIp()}`, 120, 600))) return NextResponse.json({ weather: null }, { status: 429 });

  try {
    const response = await fetch(weatherUrl(point, process.env.OPEN_METEO_API_KEY || undefined), { next: { revalidate: 900 }, signal: AbortSignal.timeout(4000) });
    if (!response.ok) throw new Error(`open-meteo ${response.status}`);
    const weather = parseWeather(await response.json());
    if (!weather) throw new Error("open-meteo: unreadable answer");
    return NextResponse.json({ weather }, { headers: { "Cache-Control": "public, max-age=300, s-maxage=900" } });
  } catch {
    // unavailable: the map shows nothing rather than a made-up value
    return NextResponse.json({ weather: null }, { status: 503 });
  }
}
