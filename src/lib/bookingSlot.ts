const WEEKDAY: Record<string, number> = {
  Sun: 0,
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6,
};

const ZONE = "Europe/Berlin";

type Wall = { year: number; month: number; day: number; hour: number; minute: number; dow: number };

function wall(date: Date): Wall {
  const bag: Record<string, string> = {};
  for (const part of new Intl.DateTimeFormat("en-US", {
    timeZone: ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    weekday: "short",
    hourCycle: "h23",
  }).formatToParts(date)) {
    bag[part.type] = part.value;
  }
  return {
    year: Number(bag.year),
    month: Number(bag.month),
    day: Number(bag.day),
    hour: Number(bag.hour),
    minute: Number(bag.minute),
    dow: WEEKDAY[bag.weekday],
  };
}

function fromWall(year: number, month: number, day: number, hour: number, minute: number): Date {
  let utc = Date.UTC(year, month - 1, day, hour, minute, 0);
  const seen = wall(new Date(utc));
  const wanted = Date.UTC(year, month - 1, day, hour, minute, 0);
  const got = Date.UTC(seen.year, seen.month - 1, seen.day, seen.hour, seen.minute, 0);
  utc -= got - wanted;
  return new Date(utc);
}

function addDays(year: number, month: number, day: number, days: number) {
  const next = new Date(Date.UTC(year, month - 1, day + days));
  return { year: next.getUTCFullYear(), month: next.getUTCMonth() + 1, day: next.getUTCDate() };
}

function parseTime(value: string): { hour: number; minute: number } {
  const [hour, minute] = value.slice(0, 5).split(":").map(Number);
  return { hour, minute };
}

/** Erster Terminbeginn an oder nach createdAt. dayOfWeek: 0 = Sonntag. */
export function bookingSlotStart(createdAt: Date, dayOfWeek: number, startTime: string): Date {
  const created = wall(createdAt);
  const delta = (dayOfWeek - created.dow + 7) % 7;
  const day = addDays(created.year, created.month, created.day, delta);
  const start = parseTime(startTime);
  let startAt = fromWall(day.year, day.month, day.day, start.hour, start.minute);
  if (startAt.getTime() < createdAt.getTime()) {
    const next = addDays(day.year, day.month, day.day, 7);
    startAt = fromWall(next.year, next.month, next.day, start.hour, start.minute);
  }
  return startAt;
}

export function bookingSlotEnd(
  createdAt: Date,
  dayOfWeek: number,
  startTime: string,
  endTime: string,
  endsNextDay = false,
): Date {
  const startAt = bookingSlotStart(createdAt, dayOfWeek, startTime);
  const startWall = wall(startAt);
  const end = parseTime(endTime);
  let endAt = fromWall(startWall.year, startWall.month, startWall.day, end.hour, end.minute);
  if (endsNextDay || endAt.getTime() <= startAt.getTime()) {
    const next = addDays(startWall.year, startWall.month, startWall.day, 1);
    endAt = fromWall(next.year, next.month, next.day, end.hour, end.minute);
  }
  return endAt;
}

export function bookingEndReached(
  booking: { created_at: string; day_of_week: number; start_time: string; end_time: string; ends_next_day?: boolean | null },
  now = new Date(),
): boolean {
  return now.getTime() >= bookingSlotEnd(
    new Date(booking.created_at),
    booking.day_of_week,
    booking.start_time,
    booking.end_time,
    Boolean(booking.ends_next_day),
  ).getTime();
}
