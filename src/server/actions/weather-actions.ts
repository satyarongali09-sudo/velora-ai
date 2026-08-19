"use server";

import { revalidatePath } from "next/cache";

import {
  browserCoordinatesSchema,
  weatherLocationSchema,
  weatherSearchQuerySchema,
  type BrowserCoordinatesInput,
} from "@/features/weather/schemas";
import type {
  WeatherLocation,
  WeatherLocationOption,
  WeatherSnapshot,
} from "@/features/weather/types";
import { createClient } from "@/lib/supabase/server";
import {
  WeatherService,
  WeatherServiceError,
} from "@/server/services/weather-service";
import {
  clearStoredWeatherLocation,
  getStoredWeatherLocation,
  setStoredWeatherLocation,
} from "@/server/weather/weather-location-store";

type WeatherSelectionResult = {
  location: WeatherLocation;
  weather: WeatherSnapshot;
};

async function requireOwnerId() {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();
  const ownerId = data?.claims?.sub;

  if (error || typeof ownerId !== "string") {
    throw new Error("Sign in to use weather intelligence.");
  }

  return ownerId;
}

function weatherActionError(error: unknown): never {
  if (error instanceof WeatherServiceError) {
    console.error("Weather request rejected", { code: error.code });
    throw new Error(error.message);
  }

  console.error("Weather request failed", {
    kind: error instanceof Error ? error.name : "unknown",
  });
  throw new Error("Weather is unavailable right now.");
}

export async function searchWeatherLocationsAction(
  query: string,
): Promise<WeatherLocationOption[]> {
  const parsed = weatherSearchQuerySchema.safeParse(query);
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message ?? "Enter a location.");
  }

  await requireOwnerId();

  try {
    return await new WeatherService().searchLocations(parsed.data);
  } catch (error) {
    return weatherActionError(error);
  }
}

export async function setWeatherLocationAction(
  input: WeatherLocation,
): Promise<WeatherSelectionResult> {
  const parsed = weatherLocationSchema.safeParse(input);
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message ?? "Choose a location.");
  }

  const ownerId = await requireOwnerId();

  try {
    const weather = await new WeatherService().getWeatherSnapshot(parsed.data);
    const location = await setStoredWeatherLocation(
      ownerId,
      weather.location,
    );
    revalidatePath("/");
    return { location, weather };
  } catch (error) {
    return weatherActionError(error);
  }
}

export async function setBrowserWeatherLocationAction(
  input: BrowserCoordinatesInput,
): Promise<WeatherSelectionResult> {
  const parsed = browserCoordinatesSchema.safeParse(input);
  if (!parsed.success) {
    throw new Error("Your browser returned an invalid location.");
  }

  return setWeatherLocationAction({
    country: null,
    latitude: parsed.data.latitude,
    longitude: parsed.data.longitude,
    name: "Current location",
    region: null,
    source: "browser",
    timezone: "auto",
  });
}

export async function refreshWeatherAction(): Promise<WeatherSnapshot> {
  const ownerId = await requireOwnerId();
  const location = await getStoredWeatherLocation(ownerId);

  if (!location) {
    throw new Error("Choose a location to see the forecast.");
  }

  try {
    return await new WeatherService().getWeatherSnapshot(location);
  } catch (error) {
    return weatherActionError(error);
  }
}

export async function clearWeatherLocationAction() {
  await requireOwnerId();
  await clearStoredWeatherLocation();
  revalidatePath("/");
}
