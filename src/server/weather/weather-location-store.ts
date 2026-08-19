import { cookies } from "next/headers";
import { z } from "zod";

import { weatherLocationSchema } from "@/features/weather/schemas";
import type { WeatherLocation } from "@/features/weather/types";
import { normalizeWeatherLocation } from "@/server/services/weather-service";

const WEATHER_LOCATION_COOKIE = "velora_weather_location";
const WEATHER_LOCATION_MAX_AGE = 60 * 60 * 24 * 180;

const storedWeatherLocationSchema = z
  .object({
    location: weatherLocationSchema,
    ownerId: z.string().min(1).max(160),
  })
  .strict();

export async function getStoredWeatherLocation(
  ownerId: string,
): Promise<WeatherLocation | null> {
  const value = (await cookies()).get(WEATHER_LOCATION_COOKIE)?.value;
  if (!value) return null;

  try {
    const parsed = storedWeatherLocationSchema.safeParse(
      JSON.parse(decodeURIComponent(value)),
    );

    if (!parsed.success || parsed.data.ownerId !== ownerId) return null;
    return normalizeWeatherLocation(parsed.data.location);
  } catch {
    return null;
  }
}

export async function setStoredWeatherLocation(
  ownerId: string,
  input: WeatherLocation,
) {
  const location = normalizeWeatherLocation(input);
  const value = encodeURIComponent(JSON.stringify({ ownerId, location }));

  (await cookies()).set(WEATHER_LOCATION_COOKIE, value, {
    httpOnly: true,
    maxAge: WEATHER_LOCATION_MAX_AGE,
    path: "/",
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
  });

  return location;
}

export async function clearStoredWeatherLocation() {
  (await cookies()).delete(WEATHER_LOCATION_COOKIE);
}
