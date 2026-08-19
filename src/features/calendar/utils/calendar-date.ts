type DateParts = {
  day: string;
  hour: string;
  minute: string;
  month: string;
  year: string;
};

function partsFor(date: Date | string, timeZone: string): DateParts {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date(date));

  return parts.reduce<DateParts>(
    (result, part) => {
      if (part.type in result) {
        result[part.type as keyof DateParts] = part.value;
      }

      return result;
    },
    {
      year: "",
      month: "",
      day: "",
      hour: "",
      minute: "",
    },
  );
}

function timeZoneOffset(date: Date, timeZone: string) {
  const parts = partsFor(date, timeZone);
  const asUtc = Date.UTC(
    Number(parts.year),
    Number(parts.month) - 1,
    Number(parts.day),
    Number(parts.hour),
    Number(parts.minute),
  );

  return asUtc - date.getTime();
}

export function getBrowserTimeZone() {
  return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
}

export function toDateKey(date: Date | string, timeZone: string) {
  const parts = partsFor(date, timeZone);
  return `${parts.year}-${parts.month}-${parts.day}`;
}

export function toDateInputValue(date: Date | string, timeZone: string) {
  return toDateKey(date, timeZone);
}

export function toDateTimeInputValue(date: Date | string, timeZone: string) {
  const parts = partsFor(date, timeZone);
  return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}`;
}

export function zonedValueToUtc(value: string, timeZone: string) {
  const [datePart, timePart = "00:00"] = value.split("T");
  const [year, month, day] = datePart.split("-").map(Number);
  const [hour, minute] = timePart.split(":").map(Number);
  const localAsUtc = Date.UTC(year, month - 1, day, hour, minute);
  let utcTime = localAsUtc - timeZoneOffset(new Date(localAsUtc), timeZone);
  utcTime = localAsUtc - timeZoneOffset(new Date(utcTime), timeZone);

  return new Date(utcTime).toISOString();
}

export function addDaysToDateValue(value: string, days: number) {
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day + days));
  return date.toISOString().slice(0, 10);
}

export function getWeekRange(anchor: Date, timeZone: string) {
  const day = anchor.getDay();
  const weekStart = new Date(
    anchor.getFullYear(),
    anchor.getMonth(),
    anchor.getDate() - day,
  );
  const startDate = toDateKey(weekStart, timeZone);
  const endDate = addDaysToDateValue(startDate, 7);

  return {
    startsAt: zonedValueToUtc(`${startDate}T00:00`, timeZone),
    endsAt: zonedValueToUtc(`${endDate}T00:00`, timeZone),
  };
}

export function getWeekDates(anchor: Date) {
  const start = new Date(
    anchor.getFullYear(),
    anchor.getMonth(),
    anchor.getDate() - anchor.getDay(),
  );

  return Array.from(
    { length: 7 },
    (_, index) =>
      new Date(start.getFullYear(), start.getMonth(), start.getDate() + index),
  );
}

export function moveWeek(anchor: Date, amount: number) {
  return new Date(
    anchor.getFullYear(),
    anchor.getMonth(),
    anchor.getDate() + amount * 7,
  );
}

export function formatWeekLabel(anchor: Date, timeZone: string) {
  const dates = getWeekDates(anchor);
  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone,
    month: "short",
    day: "numeric",
  });

  return `${formatter.format(dates[0])} - ${formatter.format(dates[6])}`;
}

export function formatDayLabel(date: Date, timeZone: string) {
  return new Intl.DateTimeFormat("en-US", {
    timeZone,
    weekday: "short",
    month: "short",
    day: "numeric",
  }).format(date);
}

export function formatEventTime(date: Date | string, timeZone: string) {
  return new Intl.DateTimeFormat("en-US", {
    timeZone,
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(date));
}
