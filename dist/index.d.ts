type Units = Array<"days" | "hours" | "minutes" | "seconds" | "milliseconds">;
interface Duration {
    years?: number;
    months?: number;
    days?: number;
    hours?: number;
    minutes?: number;
    seconds?: number;
    milliseconds?: number;
}
interface WeekdayRange {
    /** 0=Dom ... 6=Sáb */
    day: number;
    start: string;
    end: string;
    breaks?: Array<{
        start: string;
        end: string;
    }>;
}
type Holiday = string | {
    date: string;
    name?: string;
};
interface CalendarOptions {
    timezone?: string;
    locale?: string;
    businessHours?: WeekdayRange[];
    holidays?: Holiday[];
    excludeWeekends?: boolean;
    maintenanceWindows?: Array<{
        startCron: string;
        endCron: string;
    }>;
}
interface DiffOptions extends CalendarOptions {
    business?: boolean;
    units?: Units;
    rounding?: "floor" | "ceil" | "round";
}

declare function diff(from: Date | string, to: Date | string, opts?: DiffOptions): Duration;

declare function parseISODuration(iso: string): Duration;
declare function formatISODuration(d: Duration): string;

declare function formatHuman(d: Duration, opts?: {
    locale?: string;
    style?: "long" | "compact";
}): string;

declare function businessDiff(from: Date, to: Date, opts: CalendarOptions): Duration;

/** Soma minutos úteis avançando pelas janelas */
declare function addBusinessTime(base: Date, duration: Duration, optsIn: CalendarOptions): Date;

export { type CalendarOptions, type DiffOptions, type Duration, type Holiday, type Units, type WeekdayRange, addBusinessTime, businessDiff, diff, formatHuman, formatISODuration, parseISODuration };
