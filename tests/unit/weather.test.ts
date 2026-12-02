import { describe, expect, it } from "vitest";
import { getDictionary } from "@/lib/i18n";
import { parseWeather, parseWeatherPoint, WEATHER_KINDS, weatherKind, weatherUrl } from "@/lib/weather";

describe("weather", () => {
  it("accepts a point in metropolitan France and rounds it to about a kilometre", () => {
    expect(parseWeatherPoint("48.78451", "2.45298")).toEqual({ lat: 48.78, lng: 2.45 });
    for (const [lat, lng] of [["abc", "2"], ["48.7", ""], [null, "2"], ["10", "2"], ["48.7", "40"], ["48.7&x=1", "2"], ["1e9", "2"]] as const) expect(parseWeatherPoint(lat, lng)).toBeNull();
  });

  it("sends nothing but the rounded point, and the key only to the customers' server", () => {
    const free = new URL(weatherUrl({ lat: 48.78, lng: 2.45 }));
    expect(free.host).toBe("api.open-meteo.com");
    expect([...free.searchParams.keys()]).toEqual(["latitude", "longitude", "current"]);
    const paid = new URL(weatherUrl({ lat: 48.78, lng: 2.45 }, "secret"));
    expect(paid.host).toBe("customer-api.open-meteo.com");
    expect(paid.searchParams.get("apikey")).toBe("secret");
  });

  it("reads the answer, and gives nothing rather than something made up", () => {
    expect(parseWeather({ current: { temperature_2m: 8.4, weather_code: 61, is_day: 1 } })).toEqual({ tempC: 8, kind: "rain", isDay: true });
    expect(Object.is(parseWeather({ current: { temperature_2m: -0.3, weather_code: 71, is_day: 0 } })?.tempC, 0)).toBe(true);
    expect(parseWeather({ current: { temperature_2m: 8.4, weather_code: 4, is_day: 1 } })).toBeNull();
    expect(parseWeather({ current: { weather_code: 61, is_day: 1 } })).toBeNull();
    expect(parseWeather({})).toBeNull();
    expect(parseWeather(null)).toBeNull();
  });

  it("names every kind of sky in both languages", () => {
    const codes = [0, 2, 3, 45, 51, 61, 71, 95];
    expect(codes.map(weatherKind)).toEqual([...WEATHER_KINDS]);
    for (const locale of ["fr", "en"] as const) for (const kind of WEATHER_KINDS) expect(getDictionary(locale).map.weather.kinds[kind]).toBeTruthy();
  });
});
