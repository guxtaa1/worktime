#!/usr/bin/env node
// bin/worktime.mjs
import { pathToFileURL, fileURLToPath } from "url";
import { createRequire } from "module";
import { dirname, resolve } from "path";
import fs from "fs";

const __dirname = dirname(fileURLToPath(import.meta.url));

/** Tenta carregar a API do pacote (ESM .js, ESM .mjs, fallback CJS). */
async function loadAPI() {
  // 1) ESM (.js)
  try {
    const esm = await import(
      pathToFileURL(resolve(__dirname, "../dist/index.js")).href
    );
    return esm;
  } catch {}
  // 2) ESM (.mjs) – caso o build gere .mjs no futuro
  try {
    const esmMjs = await import(
      pathToFileURL(resolve(__dirname, "../dist/index.mjs")).href
    );
    return esmMjs;
  } catch {}
  // 3) CJS
  const require = createRequire(import.meta.url);
  return require("../dist/index.cjs");
}

/** Parser simples de argv estilo --key value | --flag */
function parseArgs(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith("--")) {
      const key = a.slice(2);
      const next = argv[i + 1];
      if (!next || next.startsWith("--")) {
        args[key] = true;
      } else {
        args[key] = next;
        i++;
      }
    } else if (!args._) {
      args._ = [a];
    } else {
      args._.push(a);
    }
  }
  return args;
}

function printHelp() {
  console.log(`
worktime — SLA-ready date math (business time)

Uso:
  worktime diff --from <date|now> --to <date> [--units days,hours,minutes]
  worktime diff --business --from <date|now> --to <date> [--tz IANA] [--holidays YYYY-MM-DD,YYYY-MM-DD] [--hours '<json>'] [--units days,hours,minutes]
  worktime add  --base <date|now> --add '<isoDuration|json>' [--business] [--tz IANA] [--holidays ...] [--hours '<json>']

Opções:
  --business                usa calendário útil (businessDiff / addBusinessTime)
  --tz <IANA>               timezone, ex: America/Sao_Paulo
  --holidays <csv>          feriados 'YYYY-MM-DD' separados por vírgula
  --hours '<json>'          JSON de businessHours (array de {day,start,end,breaks?})
  --units <csv>             ex: days,hours,minutes (só em diff)
  --add '<iso|json>'        ISO 8601 (ex P1DT2H30M) ou JSON { "hours": 4 }
  --version                 mostra versão
  --help                    mostra ajuda

Exemplos:
  worktime diff --from now --to "2025-12-31T23:59:59" --units days,hours,minutes

  worktime diff --business --from "2025-08-22T16:00Z" --to "2025-08-25T16:30Z" \\
    --tz America/Sao_Paulo \\
    --holidays 2025-09-07 \\
    --hours '[{"day":1,"start":"08:00","end":"17:00","breaks":[{"start":"12:00","end":"13:00"}]},{"day":2,"start":"08:00","end":"17:00","breaks":[{"start":"12:00","end":"13:00"}]},{"day":3,"start":"08:00","end":"17:00","breaks":[{"start":"12:00","end":"13:00"}]},{"day":4,"start":"08:00","end":"17:00","breaks":[{"start":"12:00","end":"13:00"}]},{"day":5,"start":"08:00","end":"17:00","breaks":[{"start":"12:00","end":"13:00"}]}]'

  worktime add --base "2025-08-22T16:00Z" --add '{"hours":4}' --business \\
    --tz America/Sao_Paulo --holidays 2025-09-07 --hours '[{"day":1,"start":"08:00","end":"17:00","breaks":[{"start":"12:00","end":"13:00"}]},{"day":2,"start":"08:00","end":"17:00","breaks":[{"start":"12:00","end":"13:00"}]},{"day":3,"start":"08:00","end":"17:00","breaks":[{"start":"12:00","end":"13:00"}]},{"day":4,"start":"08:00","end":"17:00","breaks":[{"start":"12:00","end":"13:00"}]},{"day":5,"start":"08:00","end":"17:00","breaks":[{"start":"12:00","end":"13:00"}]}]'
`);
}

/** Remove aspas externas (PowerShell costuma passá-las no valor) */
function stripOuterQuotes(s) {
  if (typeof s !== "string") return s;
  const t = s.trim();
  if (
    (t.startsWith("'") && t.endsWith("'")) ||
    (t.startsWith('"') && t.endsWith('"'))
  ) {
    return t.slice(1, -1);
  }
  return t;
}

/** Serializa apenas campos conhecidos de Duration para evitar {} no JSON.stringify */
function toPrintableDuration(out) {
  const keys = [
    "years",
    "months",
    "days",
    "hours",
    "minutes",
    "seconds",
    "milliseconds",
  ];
  const obj = {};
  for (const k of keys) if (out?.[k] != null) obj[k] = out[k];
  return Object.keys(obj).length ? obj : out;
}

function coerceDate(v) {
  if (v === "now") return new Date();
  const d = new Date(v);
  if (isNaN(d.getTime())) throw new Error(`Invalid date: ${v}`);
  return d;
}

function parseHolidays(csv) {
  if (!csv) return [];
  return stripOuterQuotes(csv)
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

function parseHours(json) {
  if (!json) return undefined;
  const cleaned = stripOuterQuotes(json);

  // Suporta arquivo: --hours @hours.json
  if (typeof cleaned === "string" && cleaned.startsWith("@")) {
    const p = cleaned.slice(1);
    try {
      let content = fs.readFileSync(p, "utf8");
      content = content.replace(/^\uFEFF/, ""); // remove BOM
      const arr = JSON.parse(content);
      if (!Array.isArray(arr)) throw new Error("hours must be a JSON array");
      return arr;
    } catch (e) {
      throw new Error(`Invalid --hours file ${p}: ${e.message}`);
    }
  }

  // JSON inline
  try {
    const arr = JSON.parse(cleaned);
    if (!Array.isArray(arr)) throw new Error("hours must be a JSON array");
    return arr;
  } catch (e) {
    throw new Error(`Invalid --hours JSON: ${e.message}`);
  }
}

function parseAdd(v) {
  if (!v) throw new Error('--add is required for "add" command');
  const cleaned = stripOuterQuotes(v);

  // ISO 8601?
  if (typeof cleaned === "string" && cleaned.trim().startsWith("P")) {
    return { iso: cleaned.trim() };
  }
  // JSON embutido
  try {
    const obj = JSON.parse(cleaned);
    return { json: obj };
  } catch {
    // arquivo com @path
    if (typeof cleaned === "string" && cleaned.startsWith("@")) {
      const p = cleaned.slice(1);
      const content = fs.readFileSync(p, "utf8");
      try {
        const obj = JSON.parse(content);
        return { json: obj };
      } catch (e) {
        throw new Error(`Invalid JSON in file ${p}: ${e.message}`);
      }
    }
    throw new Error(
      `--add must be ISO duration (e.g. P1DT2H) or JSON (e.g. {"hours":4})`
    );
  }
}

function buildCalendarOptions(args /*, api */) {
  const opts = {};
  if (args.tz) opts.timezone = stripOuterQuotes(args.tz);
  if (args.holidays) opts.holidays = parseHolidays(args.holidays);
  const hours = parseHours(args.hours);
  if (hours) opts.businessHours = hours;
  // excludeWeekends default true já vem do core
  return opts;
}

try {
  const api = await loadAPI();
  const {
    diff,
    businessDiff,
    addBusinessTime,
    parseISODuration,
    formatHuman, // disponível para futuro uso no CLI
  } = api;

  const argv = process.argv.slice(2);
  const args = parseArgs(argv);

  if (args.version || args._?.[0] === "--version") {
    try {
      const pkg = JSON.parse(
        fs.readFileSync(resolve(__dirname, "../package.json"), "utf8")
      );
      console.log(pkg.version || "unknown");
    } catch {
      console.log("unknown");
    }
    process.exit(0);
  }

  if (args.help || args._?.[0] === "--help" || !args._) {
    printHelp();
    process.exit(0);
  }

  const cmd = args._[0];

  if (cmd === "diff") {
    if (!args.from || !args.to) {
      console.error("Error: --from and --to are required.");
      process.exit(1);
    }
    const from = coerceDate(args.from);
    const to = coerceDate(args.to);

    if (args.business) {
      const cal = buildCalendarOptions(args, api);
      const out = businessDiff(from, to, cal);
      console.log(JSON.stringify(toPrintableDuration(out), null, 2));
      process.exit(0);
    } else {
      const units = (args.units ?? "days,hours,minutes")
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
      const out = diff(from, to, { units });
      console.log(JSON.stringify(toPrintableDuration(out), null, 2));
      process.exit(0);
    }
  }

  if (cmd === "add") {
    if (!args.base || !args.add) {
      console.error('Error: --base and --add are required for "add".');
      process.exit(1);
    }
    const base = coerceDate(args.base);
    const addSpec = parseAdd(args.add);
    const cal = buildCalendarOptions(args, api);

    let duration;
    if (addSpec.iso) {
      duration = parseISODuration(addSpec.iso);
    } else {
      duration = addSpec.json;
    }

    // Soma 24/7 (quando não-business)
    const ms =
      (duration.milliseconds ?? 0) +
      (duration.seconds ?? 0) * 1000 +
      (duration.minutes ?? 0) * 60000 +
      (duration.hours ?? 0) * 3600000 +
      (duration.days ?? 0) * 86400000;

    const when = args.business
      ? addBusinessTime(base, duration, cal)
      : new Date(base.getTime() + ms);

    console.log(when.toISOString());
    process.exit(0);
  }

  // fallback comando desconhecido
  printHelp();
  process.exit(0);
} catch (err) {
  console.error("Fatal:", err?.message || err);
  process.exit(1);
}
