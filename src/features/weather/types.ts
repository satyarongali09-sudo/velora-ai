export type WeatherConditionKind =
  "clear" | "cloudy" | "fog" | "rain" | "snow" | "storm";

export type WeatherLocationSource = "browser" | "manual";

export type WeatherLocation = {
  country: string | null;
  latitude: number;
  longitude: number;
  name: string;
  region: string | null;
  source: WeatherLocationSource;
  timezone: string;
};

export type WeatherLocationOption = WeatherLocation & {
  id: number;
};

export type CurrentWeather = {
  apparentTemperatureC: number;
  condition: string;
  conditionKind: WeatherConditionKind;
  observedAt: string;
  temperatureC: number;
  weatherCode: number;
};

export type HourlyWeatherForecast = {
  condition: string;
  conditionKind: WeatherConditionKind;
  precipitationProbability: number;
  temperatureC: number;
  time: string;
  weatherCode: number;
};

export type DailyWeatherForecast = {
  condition: string;
  conditionKind: WeatherConditionKind;
  date: string;
  highC: number;
  lowC: number;
  precipitationProbability: number;
  weatherCode: number;
};

export type WeatherAdvisory = {
  detail: string;
  level: "notice" | "warning";
  title: string;
};

export type WeatherSnapshot = {
  advisory: WeatherAdvisory | null;
  current: CurrentWeather;
  daily: DailyWeatherForecast[];
  fetchedAt: string;
  hourly: HourlyWeatherForecast[];
  location: WeatherLocation;
};
