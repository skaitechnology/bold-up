// Current weather on the map. Real data from Open-Meteo, read by the server route
// /api/weather: this file holds the pure part (vocabulary, validation, reading the answer).

export const WEATHER_KINDS = ["clear", "partly", "cloudy", "fog", "drizzle", "rain", "snow", "storm"] as const;
export type WeatherKind = (typeof WEATHER_KINDS)[number];

export type Weather = {
  /** Whole degrees Celsius. */
  tempC: number;
  kind: WeatherKind;
  isDay: boolean;
};

/** WMO weather interpretation codes, as Open-Meteo documents them. Null for a code it does not define. */
export function weatherKind(code: number): WeatherKind | null {
  if (code === 0 || code === 1) return "clear";
  if (code === 2) return "partly";
  if (code === 3) return "cloudy";
  if (code === 45 || code === 48) return "fog";
  if (code >= 51 && code <= 57) return "drizzle";
  if ((code >= 61 && code <= 67) || (code >= 80 && code <= 82)) return "rain";
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return "snow";
  if (code >= 95 && code <= 99) return "storm";
  return null;
}

/** Reads `lat` / `lng` and rounds them to two decimals (about 1 km). Null outside metropolitan France. */
export function parseWeatherPoint(lat: string | null, lng: string | null): { lat: number; lng: number } | null {
  const number = /^-?\d{1,3}(\.\d{1,8})?$/;
  if (!lat || !lng || !number.test(lat) || !number.test(lng)) return null;
  const point = { lat: Math.round(Number(lat) * 100) / 100, lng: Math.round(Number(lng) * 100) / 100 };
  return point.lat > 41 && point.lat < 51.5 && point.lng > -5.5 && point.lng < 10 ? point : null;
}

/** Address of the request. The free service is for non-commercial use: a paid key switches to the customers' server. */
export function weatherUrl(point: { lat: number; lng: number }, apiKey?: string): string {
  const url = new URL(apiKey ? "https://customer-api.open-meteo.com/v1/forecast" : "https://api.open-meteo.com/v1/forecast");
  url.searchParams.set("latitude", point.lat.toFixed(2));
  url.searchParams.set("longitude", point.lng.toFixed(2));
  url.searchParams.set("current", "temperature_2m,weather_code,is_day");
  if (apiKey) url.searchParams.set("apikey", apiKey);
  return url.toString();
}

/** Reads Open-Meteo's answer. Null as soon as something is missing: nothing is ever made up. */
export function parseWeather(body: unknown): Weather | null {
  const current = (body as { current?: Record<string, unknown> } | null)?.current;
  const temp = current?.temperature_2m;
  const code = current?.weather_code;
  const day = current?.is_day;
  if (typeof temp !== "number" || !Number.isFinite(temp) || typeof code !== "number" || (day !== 0 && day !== 1)) return null;
  const kind = weatherKind(code);
  // `+ 0` turns -0 into 0
  return kind ? { tempC: Math.round(temp) + 0, kind, isDay: day === 1 } : null;
}
