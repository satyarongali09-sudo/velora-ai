import { z } from "zod";

import {
  weatherLocationSchema,
  weatherSearchQuerySchema,
} from "../../features/weather/schemas.ts";
import type {
  CurrentWeather,
  DailyWeatherForecast,
  HourlyWeatherForecast,
  WeatherAdvisory,
  WeatherConditionKind,
  WeatherLocation,
  WeatherLocationOption,
  WeatherSnapshot,
} from "../../features/weather/types.ts";

const FORECAST_URL = "https://api.open-meteo.com/v1/forecast";
const GEOCODING_URL = "https://geocoding-api.open-meteo.com/v1/search";
const REQUEST_TIMEOUT_MS = 8_000;

const geocodingResponseSchema = z.object({
  results: z
    .array(
      z.object({
        admin1: z.string().optional(),
        country: z.string().optional(),
        id: z.number().int(),
        latitude: z.number(),
        longitude: z.number(),
        name: z.string(),
        timezone: z.string(),
      }),
    )
    .optional(),
});

const forecastResponseSchema = z.object({
  current: z.object({
    apparent_temperature: z.number(),
    temperature_2m: z.number(),
    time: z.string(),
    weather_code: z.number().int(),
  }),
  daily: z.object({
    precipitation_probability_max: z.array(z.number()),
    temperature_2m_max: z.array(z.number()),
    temperature_2m_min: z.array(z.number()),
    time: z.array(z.string()),
    weather_code: z.array(z.number().int()),
  }),
  hourly: z.object({
    precipitation_probability: z.array(z.number()),
    temperature_2m: z.array(z.number()),
    time: z.array(z.string()),
    weather_code: z.array(z.number().int()),
  }),
  timezone: z.string(),
});

export type WeatherServiceErrorCode =
  | "INVALID_LOCATION"
  | "LOCATION_NOT_FOUND"
  | "WEATHER_PROVIDER_FAILURE"
  | "WEATHER_PROVIDER_TIMEOUT"
  | "WEATHER_RESPONSE_INVALID";

export class WeatherServiceError extends Error {
  readonly code: WeatherServiceErrorCode;

  constructor(code: WeatherServiceErrorCode, message: string) {
    super(message);
    this.name = "WeatherServiceError";
    this.code = code;
  }
}

function roundCoordinate(value: number) {
  return Math.round(value * 100) / 100;
}

export function normalizeWeatherLocation(
  input: WeatherLocation,
): WeatherLocation {
  const parsed = weatherLocationSchema.safeParse(input);

  if (!parsed.success) {
    throw new WeatherServiceError(
      "INVALID_LOCATION",
      parsed.error.issues[0]?.message ?? "Choose a valid location.",
    );
  }

  return {
    ...parsed.data,
    latitude: roundCoordinate(parsed.data.latitude),
    longitude: roundCoordinate(parsed.data.longitude),
  };
}

function conditionForCode(code: number): {
  kind: WeatherConditionKind;
  label: string;
} {
  if (code === 0) return { kind: "clear", label: "Clear" };
  if (code <= 3) return { kind: "cloudy", label: "Partly cloudy" };
  if (code === 45 || code === 48) return { kind: "fog", label: "Foggy" };
  if (code >= 51 && code <= 67)
    return { kind: "rain", label: code >= 61 ? "Rain" : "Drizzle" };
  if (code >= 80 && code <= 82)
    return { kind: "rain", label: "Rain showers" };
  if ((code >= 71 && code <= 77) || (code >= 85 && code <= 86))
    return { kind: "snow", label: code >= 85 ? "Snow showers" : "Snow" };
  if (code >= 95) return { kind: "storm", label: "Thunderstorms" };

  return { kind: "cloudy", label: "Variable conditions" };
}

async function fetchJson<T>(url: URL, schema: z.ZodType<T>): Promise<T> {
  let response: Response;

  try {
    response = await fetch(url, {
      headers: { Accept: "application/json" },
      next: { revalidate: 900 },
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
  } catch (error) {
    if (error instanceof Error && /abort|timeout/i.test(error.message)) {
      throw new WeatherServiceError(
        "WEATHER_PROVIDER_TIMEOUT",
        "The weather service took too long to respond.",
      );
    }

    throw new WeatherServiceError(
      "WEATHER_PROVIDER_FAILURE",
      "Weather is unavailable right now.",
    );
  }

  if (!response.ok) {
    throw new WeatherServiceError(
      "WEATHER_PROVIDER_FAILURE",
      "Weather is unavailable right now.",
    );
  }

  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    throw new WeatherServiceError(
      "WEATHER_RESPONSE_INVALID",
      "The weather service returned an invalid response.",
    );
  }

  const parsed = schema.safeParse(payload);
  if (!parsed.success) {
    throw new WeatherServiceError(
      "WEATHER_RESPONSE_INVALID",
      "The weather service returned an invalid response.",
    );
  }

  return parsed.data;
}

function dailyForecasts(
  payload: z.infer<typeof forecastResponseSchema>,
): DailyWeatherForecast[] {
  const length = Math.min(
    payload.daily.time.length,
    payload.daily.weather_code.length,
    payload.daily.temperature_2m_max.length,
    payload.daily.temperature_2m_min.length,
    payload.daily.precipitation_probability_max.length,
  );

  return Array.from({ length }, (_, index) => {
    const code = payload.daily.weather_code[index] ?? 3;
    const condition = conditionForCode(code);

    return {
      condition: condition.label,
      conditionKind: condition.kind,
      date: payload.daily.time[index] ?? "",
      highC: payload.daily.temperature_2m_max[index] ?? 0,
      lowC: payload.daily.temperature_2m_min[index] ?? 0,
      precipitationProbability:
        payload.daily.precipitation_probability_max[index] ?? 0,
      weatherCode: code,
    };
  });
}

function hourlyForecasts(
  payload: z.infer<typeof forecastResponseSchema>,
): HourlyWeatherForecast[] {
  const length = Math.min(
    payload.hourly.time.length,
    payload.hourly.weather_code.length,
    payload.hourly.temperature_2m.length,
    payload.hourly.precipitation_probability.length,
  );

  return Array.from({ length }, (_, index) => {
    const code = payload.hourly.weather_code[index] ?? 3;
    const condition = conditionForCode(code);

    return {
      condition: condition.label,
      conditionKind: condition.kind,
      precipitationProbability:
        payload.hourly.precipitation_probability[index] ?? 0,
      temperatureC: payload.hourly.temperature_2m[index] ?? 0,
      time: payload.hourly.time[index] ?? "",
      weatherCode: code,
    };
  }).filter((forecast) => forecast.time >= payload.current.time);
}

function currentWeather(
  payload: z.infer<typeof forecastResponseSchema>,
): CurrentWeather {
  const condition = conditionForCode(payload.current.weather_code);

  return {
    apparentTemperatureC: payload.current.apparent_temperature,
    condition: condition.label,
    conditionKind: condition.kind,
    observedAt: payload.current.time,
    temperatureC: payload.current.temperature_2m,
    weatherCode: payload.current.weather_code,
  };
}

function advisoryFor(
  today: DailyWeatherForecast | undefined,
  tomorrow: DailyWeatherForecast | undefined,
): WeatherAdvisory | null {
  if (!today) return null;

  if (today.conditionKind === "storm") {
    return {
      level: "warning",
      title: "Thunderstorms in the forecast",
      detail: `Thunderstorms are forecast for today. Forecasts can change.`,
    };
  }

  if (today.precipitationProbability >= 70) {
    return {
      level: "warning",
      title: "Rain is likely today",
      detail: `Rain probability reaches ${Math.round(today.precipitationProbability)}%.`,
    };
  }

  if (today.highC >= 34) {
    return {
      level: "notice",
      title: "A hot day is forecast",
      detail: `Today is forecast to reach ${Math.round(today.highC)}°C.`,
    };
  }

  if (tomorrow?.precipitationProbability !== undefined) {
    if (tomorrow.precipitationProbability >= 80) {
      return {
        level: "notice",
        title: "Rain is likely tomorrow",
        detail: `Tomorrow's rain probability reaches ${Math.round(tomorrow.precipitationProbability)}%.`,
      };
    }

    if (tomorrow.highC >= 34) {
      return {
        level: "notice",
        title: "A hot day is forecast tomorrow",
        detail: `Tomorrow is forecast to reach ${Math.round(tomorrow.highC)}°C.`,
      };
    }
  }

  return null;
}

export class WeatherService {
  async searchLocations(query: string): Promise<WeatherLocationOption[]> {
    const parsed = weatherSearchQuerySchema.safeParse(query);
    if (!parsed.success) {
      throw new WeatherServiceError(
        "INVALID_LOCATION",
        parsed.error.issues[0]?.message ?? "Enter a valid location.",
      );
    }

    const url = new URL(GEOCODING_URL);
    url.searchParams.set("name", parsed.data);
    url.searchParams.set("count", "5");
    url.searchParams.set("language", "en");
    url.searchParams.set("format", "json");

    const payload = await fetchJson(url, geocodingResponseSchema);

    return (payload.results ?? []).map((result) => ({
      country: result.country ?? null,
      id: result.id,
      latitude: roundCoordinate(result.latitude),
      longitude: roundCoordinate(result.longitude),
      name: result.name,
      region: result.admin1 ?? null,
      source: "manual",
      timezone: result.timezone,
    }));
  }

  async getWeatherSnapshot(input: WeatherLocation): Promise<WeatherSnapshot> {
    const location = normalizeWeatherLocation(input);
    const url = new URL(FORECAST_URL);
    url.searchParams.set("latitude", String(location.latitude));
    url.searchParams.set("longitude", String(location.longitude));
    url.searchParams.set(
      "current",
      "temperature_2m,apparent_temperature,weather_code",
    );
    url.searchParams.set(
      "hourly",
      "temperature_2m,precipitation_probability,weather_code",
    );
    url.searchParams.set(
      "daily",
      "weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max",
    );
    url.searchParams.set("timezone", "auto");
    url.searchParams.set("forecast_days", "3");

    const payload = await fetchJson(url, forecastResponseSchema);
    const daily = dailyForecasts(payload);

    return {
      advisory: advisoryFor(daily[0], daily[1]),
      current: currentWeather(payload),
      daily,
      fetchedAt: new Date().toISOString(),
      hourly: hourlyForecasts(payload).slice(0, 48),
      location: { ...location, timezone: payload.timezone },
    };
  }

  async getCurrentWeather(location: WeatherLocation) {
    return (await this.getWeatherSnapshot(location)).current;
  }

  async getHourlyForecast(location: WeatherLocation) {
    return (await this.getWeatherSnapshot(location)).hourly;
  }

  async getDailyForecast(location: WeatherLocation) {
    return (await this.getWeatherSnapshot(location)).daily;
  }

  async getTomorrowForecast(location: WeatherLocation) {
    return (await this.getWeatherSnapshot(location)).daily[1] ?? null;
  }
}
