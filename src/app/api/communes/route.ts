import { NextResponse, type NextRequest } from "next/server";
import { communeAt, communeByCode } from "@/lib/communes-server";
import { allow, clientIp } from "@/lib/rate-limit";

const CACHE = { "Cache-Control": "public, max-age=86400, s-maxage=2592000" };

/**
 * The outline of one commune, by INSEE code (`?code=94028`) or by a point inside it
 * (`?lat=…&lng=…`). Open data (Etalab, IGN), see lib/communes-server.ts.
 */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const code = params.get("code");
  const lat = Number(params.get("lat") ?? NaN);
  const lng = Number(params.get("lng") ?? NaN);
  const byCode = code !== null && /^(\d{5}|2[AB]\d{3})$/.test(code);
  // metropolitan France only, like the town search
  const byPoint = code === null && lat > 41 && lat < 51.5 && lng > -5.5 && lng < 10;
  if (!byCode && !byPoint) return NextResponse.json({ commune: null }, { status: 400 });
  if (!(await allow(`communes:${await clientIp()}`, 200, 600))) return NextResponse.json({ commune: null }, { status: 429 });

  try {
    const commune = byCode ? await communeByCode(code) : await communeAt({ lat, lng });
    if (!commune) return NextResponse.json({ commune: null }, { status: 404 });
    return NextResponse.json({ commune }, { headers: CACHE });
  } catch {
    return NextResponse.json({ commune: null }, { status: 503 });
  }
}
