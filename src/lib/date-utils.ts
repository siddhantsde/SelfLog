export function getLocalTodayKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function parseDateKeyUTC(dateKey: string): Date {
  const [y, m, d] = dateKey.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

export function formatDateKeyUTC(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, "0");
  const d = String(date.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function addDaysToDateKey(dateKey: string, days: number): string {
  const dt = parseDateKeyUTC(dateKey);
  dt.setUTCDate(dt.getUTCDate() + days);
  return formatDateKeyUTC(dt);
}

const SHORT_WEEKDAYS = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];

export interface WeekDayItem {
  dateKey: string;
  weekday: string;
  dayNum: string;
}

export function getWeekDatesForDateKey(dateKey: string): WeekDayItem[] {
  const dt = parseDateKeyUTC(dateKey);
  const utcDay = dt.getUTCDay(); // 0 = Sun, 1 = Mon, ...
  const diffToMonday = utcDay === 0 ? -6 : 1 - utcDay;
  const monday = new Date(dt);
  monday.setUTCDate(dt.getUTCDate() + diffToMonday);

  const items: WeekDayItem[] = [];
  for (let i = 0; i < 7; i++) {
    const cur = new Date(monday);
    cur.setUTCDate(monday.getUTCDate() + i);
    const key = formatDateKeyUTC(cur);
    items.push({
      dateKey: key,
      weekday: SHORT_WEEKDAYS[cur.getUTCDay()],
      dayNum: String(cur.getUTCDate()),
    });
  }
  return items;
}

export function formatDisplayDate(dateKey: string): string {
  const dt = parseDateKeyUTC(dateKey);
  return dt.toLocaleDateString("en-US", {
    weekday: "long",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
}

export function getIsoWeekNumber(dateKey: string): number {
  const dt = parseDateKeyUTC(dateKey);
  const dayNum = dt.getUTCDay() || 7;
  dt.setUTCDate(dt.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(dt.getUTCFullYear(), 0, 1));
  return Math.ceil(((dt.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
}

export function isValidMonthKey(value: string | null | undefined): value is string {
  return Boolean(value && /^\d{4}-\d{2}$/.test(value));
}

export function getLocalMonthKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  return `${y}-${m}`;
}

export function shiftMonthKey(monthKey: string, deltaMonths: number): string {
  const [y, m] = monthKey.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1 + deltaMonths, 1));
  const ny = dt.getUTCFullYear();
  const nm = String(dt.getUTCMonth() + 1).padStart(2, "0");
  return `${ny}-${nm}`;
}

export function formatMonthTitle(monthKey: string): string {
  const [y, m] = monthKey.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, 1));
  return dt.toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

export function getMonthGridMeta(monthKey: string) {
  const [y, m] = monthKey.split("-").map(Number);
  const firstDay = new Date(Date.UTC(y, m - 1, 1));
  const daysInMonth = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const utcDay = firstDay.getUTCDay(); // 0=Sun..6=Sat
  const leadingBlanks = utcDay === 0 ? 6 : utcDay - 1; // Monday-first
  const days: string[] = [];
  for (let d = 1; d <= daysInMonth; d++) {
    days.push(`${monthKey}-${String(d).padStart(2, "0")}`);
  }
  return {
    monthKey,
    title: formatMonthTitle(monthKey),
    leadingBlanks,
    days,
  };
}

export function subtractMonthsFromDateKey(dateKey: string, months: number): string {
  const [y, m, d] = dateKey.split("-").map(Number);
  const targetFirst = new Date(Date.UTC(y, m - 1 - months, 1));
  const ty = targetFirst.getUTCFullYear();
  const tm = targetFirst.getUTCMonth();
  const maxDay = new Date(Date.UTC(ty, tm + 1, 0)).getUTCDate();
  const clampedDay = Math.min(d, maxDay);
  return formatDateKeyUTC(new Date(Date.UTC(ty, tm, clampedDay)));
}
