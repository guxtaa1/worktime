export type Units = Array<
  "days" | "hours" | "minutes" | "seconds" | "milliseconds"
>;

export interface Duration {
  years?: number;
  months?: number;
  days?: number;
  hours?: number;
  minutes?: number;
  seconds?: number;
  milliseconds?: number;
}

export interface WeekdayRange {
  /** 0=Dom ... 6=Sáb */
  day: number;
  start: string; // HH:mm
  end: string; // HH:mm
  breaks?: Array<{ start: string; end: string }>;
}

export type Holiday = string | { date: string; name?: string };

export interface CalendarOptions {
  timezone?: string;
  locale?: string;
  businessHours?: WeekdayRange[];
  holidays?: Holiday[];
  excludeWeekends?: boolean;
  maintenanceWindows?: Array<{ startCron: string; endCron: string }>;
}

export interface DiffOptions extends CalendarOptions {
  business?: boolean;
  units?: Units;
  rounding?: "floor" | "ceil" | "round";
}
