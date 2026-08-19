"use client";

import {
  AlertTriangle,
  Cloud,
  CloudFog,
  CloudLightning,
  CloudRain,
  LocateFixed,
  MapPin,
  Search,
  Snowflake,
  Sun,
  X,
} from "lucide-react";
import { type FormEvent, useState } from "react";

import { Button } from "@/components/ui/button";
import type {
  WeatherConditionKind,
  WeatherLocation,
  WeatherLocationOption,
  WeatherSnapshot,
} from "@/features/weather/types";
import {
  clearWeatherLocationAction,
  refreshWeatherAction,
  searchWeatherLocationsAction,
  setBrowserWeatherLocationAction,
  setWeatherLocationAction,
} from "@/server/actions/weather-actions";

type HomeWeatherProps = {
  initialError?: string;
  initialLocation: WeatherLocation | null;
  initialWeather: WeatherSnapshot | null;
};

function WeatherIcon({ kind }: { kind: WeatherConditionKind }) {
  const className = "size-5";

  switch (kind) {
    case "clear":
      return <Sun aria-hidden="true" className={className} />;
    case "rain":
      return <CloudRain aria-hidden="true" className={className} />;
    case "storm":
      return <CloudLightning aria-hidden="true" className={className} />;
    case "snow":
      return <Snowflake aria-hidden="true" className={className} />;
    case "fog":
      return <CloudFog aria-hidden="true" className={className} />;
    case "cloudy":
      return <Cloud aria-hidden="true" className={className} />;
  }
}

function displayLocation(location: WeatherLocation) {
  return [location.name, location.region, location.country]
    .filter((part, index, values) => part && values.indexOf(part) === index)
    .join(", ");
}

function errorMessage(error: unknown) {
  return error instanceof Error
    ? error.message
    : "Weather is unavailable right now.";
}

export function HomeWeather({
  initialError,
  initialLocation,
  initialWeather,
}: HomeWeatherProps) {
  const [weather, setWeather] = useState(initialWeather);
  const [location, setLocation] = useState(initialLocation);
  const [isEditing, setIsEditing] = useState(!initialLocation);
  const [isLocating, setIsLocating] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isSearching, setIsSearching] = useState(false);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<WeatherLocationOption[]>([]);
  const [error, setError] = useState(initialError ?? "");

  const today = weather?.daily[0];

  async function searchLocations(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setIsSearching(true);

    try {
      const nextResults = await searchWeatherLocationsAction(query);
      setResults(nextResults);
      if (!nextResults.length) setError("No matching locations were found.");
    } catch (nextError) {
      setResults([]);
      setError(errorMessage(nextError));
    } finally {
      setIsSearching(false);
    }
  }

  async function chooseLocation(option: WeatherLocationOption) {
    const selection: WeatherLocation = {
      country: option.country,
      latitude: option.latitude,
      longitude: option.longitude,
      name: option.name,
      region: option.region,
      source: option.source,
      timezone: option.timezone,
    };
    setError("");
    setIsSaving(true);

    try {
      const result = await setWeatherLocationAction(selection);
      setLocation(result.location);
      setWeather(result.weather);
      setIsEditing(false);
      setQuery("");
      setResults([]);
    } catch (nextError) {
      setError(errorMessage(nextError));
    } finally {
      setIsSaving(false);
    }
  }

  function useBrowserLocation() {
    setError("");

    if (!navigator.geolocation) {
      setError("This browser does not support location access.");
      return;
    }

    setIsLocating(true);
    navigator.geolocation.getCurrentPosition(
      async (position) => {
        try {
          const result = await setBrowserWeatherLocationAction({
            latitude: position.coords.latitude,
            longitude: position.coords.longitude,
          });
          setLocation(result.location);
          setWeather(result.weather);
          setIsEditing(false);
          setQuery("");
          setResults([]);
        } catch (nextError) {
          setError(errorMessage(nextError));
        } finally {
          setIsLocating(false);
        }
      },
      () => {
        setError("Location permission was not granted.");
        setIsLocating(false);
      },
      { enableHighAccuracy: false, maximumAge: 900_000, timeout: 10_000 },
    );
  }

  async function retryWeather() {
    setError("");
    setIsSaving(true);

    try {
      setWeather(await refreshWeatherAction());
    } catch (nextError) {
      setError(errorMessage(nextError));
    } finally {
      setIsSaving(false);
    }
  }

  async function removeLocation() {
    setError("");
    setIsSaving(true);

    try {
      await clearWeatherLocationAction();
      setLocation(null);
      setWeather(null);
      setResults([]);
      setQuery("");
      setIsEditing(true);
    } catch (nextError) {
      setError(errorMessage(nextError));
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <section
      className="surface-subtle p-5"
      aria-labelledby="home-weather-heading"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-primary">
            <MapPin aria-hidden="true" className="size-4" />
            <p className="text-xs font-medium">Weather</p>
          </div>
          <h2
            id="home-weather-heading"
            className="mt-3 break-words text-base font-semibold leading-6"
          >
            {location ? displayLocation(location) : "Add your location"}
          </h2>
        </div>
        {location ? (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setIsEditing((current) => !current)}
            aria-expanded={isEditing}
          >
            {isEditing ? "Done" : "Change"}
          </Button>
        ) : null}
      </div>

      {weather ? (
        <div className="mt-5">
          <div className="flex items-center gap-3">
            <span className="grid size-10 place-items-center rounded-lg bg-accent text-primary">
              <WeatherIcon kind={weather.current.conditionKind} />
            </span>
            <div>
              <p className="text-3xl font-semibold tabular-nums">
                {Math.round(weather.current.temperatureC)}°
              </p>
              <p className="text-sm text-muted-foreground">
                {weather.current.condition}
              </p>
            </div>
          </div>

          {today ? (
            <dl className="mt-5 grid grid-cols-2 divide-x divide-border border-y border-border py-3 text-sm">
              <div className="pr-4">
                <dt className="text-xs text-muted-foreground">High / low</dt>
                <dd className="mt-1 font-medium tabular-nums">
                  {Math.round(today.highC)}° / {Math.round(today.lowC)}°
                </dd>
              </div>
              <div className="pl-4">
                <dt className="text-xs text-muted-foreground">Rain</dt>
                <dd className="mt-1 font-medium tabular-nums">
                  {Math.round(today.precipitationProbability)}%
                </dd>
              </div>
            </dl>
          ) : null}

          {weather.advisory ? (
            <div
              className="mt-4 flex gap-3 text-sm"
              role={weather.advisory.level === "warning" ? "alert" : "status"}
            >
              <AlertTriangle
                aria-hidden="true"
                className="mt-0.5 size-4 shrink-0 text-primary"
              />
              <div>
                <p className="font-medium">{weather.advisory.title}</p>
                <p className="mt-1 leading-5 text-muted-foreground">
                  {weather.advisory.detail}
                </p>
              </div>
            </div>
          ) : (
            <p className="mt-4 text-sm leading-6 text-muted-foreground">
              No significant weather warning for today.
            </p>
          )}
        </div>
      ) : !isEditing ? (
        <div className="mt-4">
          <p className="text-sm leading-6 text-muted-foreground">
            The forecast could not be loaded for this location.
          </p>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            className="mt-3"
            disabled={isSaving}
            onClick={retryWeather}
          >
            Try again
          </Button>
        </div>
      ) : null}

      {!location && !isEditing ? (
        <div className="mt-4">
          <p className="text-sm leading-6 text-muted-foreground">
            Add a city to make daily planning weather-aware.
          </p>
          <Button
            type="button"
            className="mt-4 w-full"
            onClick={() => setIsEditing(true)}
          >
            Set location
          </Button>
        </div>
      ) : null}

      {isEditing ? (
        <div className="mt-5 border-t border-border pt-5">
          <form onSubmit={searchLocations} className="flex gap-2">
            <label htmlFor="weather-location-search" className="sr-only">
              Search for a city or location
            </label>
            <input
              id="weather-location-search"
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search city or place"
              autoComplete="off"
              className="min-h-11 min-w-0 flex-1 rounded-lg border border-input bg-background px-3 text-sm outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring"
            />
            <Button
              type="submit"
              size="icon"
              variant="secondary"
              aria-label="Search locations"
              disabled={isSearching || query.trim().length < 2}
            >
              <Search aria-hidden="true" className="size-4" />
            </Button>
          </form>

          <Button
            type="button"
            variant="ghost"
            className="mt-2 w-full justify-start"
            disabled={isLocating || isSaving}
            onClick={useBrowserLocation}
          >
            <LocateFixed aria-hidden="true" className="size-4" />
            {isLocating ? "Finding your location..." : "Use current location"}
          </Button>

          {results.length ? (
            <ul className="mt-3 space-y-1" aria-label="Location results">
              {results.map((option) => (
                <li key={option.id}>
                  <button
                    type="button"
                    className="flex min-h-11 w-full items-center justify-between gap-3 rounded-lg px-3 py-2 text-left text-sm transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    disabled={isSaving}
                    onClick={() => chooseLocation(option)}
                  >
                    <span className="min-w-0">
                      <span className="block truncate font-medium">
                        {option.name}
                      </span>
                      <span className="block truncate text-xs text-muted-foreground">
                        {[option.region, option.country]
                          .filter(Boolean)
                          .join(", ")}
                      </span>
                    </span>
                    <MapPin
                      aria-hidden="true"
                      className="size-4 shrink-0 text-muted-foreground"
                    />
                  </button>
                </li>
              ))}
            </ul>
          ) : null}

          {location ? (
            <button
              type="button"
              className="mt-4 inline-flex min-h-11 items-center gap-2 text-sm text-muted-foreground hover:text-destructive focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              disabled={isSaving}
              onClick={removeLocation}
            >
              <X aria-hidden="true" className="size-4" />
              Remove weather location
            </button>
          ) : null}
        </div>
      ) : null}

      {error ? (
        <p className="mt-3 text-sm leading-5 text-destructive" role="alert">
          {error}
        </p>
      ) : null}
    </section>
  );
}
