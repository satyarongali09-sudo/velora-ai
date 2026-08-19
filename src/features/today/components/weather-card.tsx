import { Sun } from "lucide-react";

import { CardShell } from "@/features/today/components/card-shell";
import type { Weather } from "@/features/today/types";

type WeatherCardProps = {
  weather: Weather;
};

export function WeatherCard({ weather }: WeatherCardProps) {
  return (
    <CardShell className="p-5">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-sm font-medium text-foreground">Weather</h2>
          <p className="mt-3 text-3xl font-medium tabular-nums text-foreground">
            {weather.temperature}
          </p>
          <p className="mt-1 text-sm text-muted-foreground">
            {weather.condition}
          </p>
        </div>
        <div className="flex size-10 items-center justify-center rounded-lg border border-primary/20 bg-primary/10 text-primary">
          <Sun aria-hidden="true" className="size-5" />
        </div>
      </div>
      <p className="mt-4 text-sm leading-6 text-muted-foreground">
        {weather.note}
      </p>
    </CardShell>
  );
}
