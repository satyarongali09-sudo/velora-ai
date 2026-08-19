import assert from "node:assert/strict";
import test from "node:test";

import { WeatherService, WeatherServiceError } from "./weather-service.ts";

const location = {
  country: "India",
  latitude: 17.38405,
  longitude: 78.45636,
  name: "Hyderabad",
  region: "Telangana",
  source: "manual" as const,
  timezone: "Asia/Kolkata",
};

const forecastPayload = {
  timezone: "Asia/Kolkata",
  current: {
    time: "2026-08-15T10:00",
    temperature_2m: 29.4,
    apparent_temperature: 32.1,
    weather_code: 3,
  },
  hourly: {
    time: ["2026-08-15T10:00", "2026-08-15T17:00", "2026-08-16T06:00"],
    temperature_2m: [29.4, 27.2, 24.5],
    precipitation_probability: [20, 78, 35],
    weather_code: [3, 63, 2],
  },
  daily: {
    time: ["2026-08-15", "2026-08-16"],
    weather_code: [63, 2],
    temperature_2m_max: [31.2, 32.4],
    temperature_2m_min: [23.8, 24.1],
    precipitation_probability_max: [78, 35],
  },
};

test("searches locations and retains only weather-safe location fields", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = (async () =>
    new Response(
      JSON.stringify({
        results: [
          {
            id: 1269843,
            name: "Hyderabad",
            latitude: 17.38405,
            longitude: 78.45636,
            timezone: "Asia/Kolkata",
            country: "India",
            admin1: "Telangana",
            population: 6_993_262,
          },
        ],
      }),
      { status: 200 },
    )) as typeof fetch;

  try {
    const results = await new WeatherService().searchLocations("Hyderabad");

    assert.deepEqual(results, [
      {
        country: "India",
        id: 1269843,
        latitude: 17.38,
        longitude: 78.46,
        name: "Hyderabad",
        region: "Telangana",
        source: "manual",
        timezone: "Asia/Kolkata",
      },
    ]);
    assert.equal("population" in results[0]!, false);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("normalizes a forecast and derives a factual weather advisory", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = (async () =>
    new Response(JSON.stringify(forecastPayload), {
      status: 200,
    })) as typeof fetch;

  try {
    const snapshot = await new WeatherService().getWeatherSnapshot(location);

    assert.equal(snapshot.location.latitude, 17.38);
    assert.equal(snapshot.current.condition, "Partly cloudy");
    assert.equal(snapshot.daily[0]?.precipitationProbability, 78);
    assert.equal(snapshot.hourly[1]?.time, "2026-08-15T17:00");
    assert.deepEqual(snapshot.advisory, {
      level: "warning",
      title: "Rain is likely today",
      detail: "Rain probability reaches 78%.",
    });
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("returns controlled errors for invalid searches and provider failures", async () => {
  const service = new WeatherService();

  await assert.rejects(
    service.searchLocations("x"),
    (error: unknown) =>
      error instanceof WeatherServiceError && error.code === "INVALID_LOCATION",
  );

  const originalFetch = globalThis.fetch;
  globalThis.fetch = (async () =>
    new Response("Unavailable", { status: 503 })) as typeof fetch;

  try {
    await assert.rejects(
      service.getWeatherSnapshot(location),
      (error: unknown) =>
        error instanceof WeatherServiceError &&
        error.code === "WEATHER_PROVIDER_FAILURE",
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
});
