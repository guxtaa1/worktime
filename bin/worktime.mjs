#!/usr/bin/env node
import { diff } from "../dist/index.mjs";

function parseArgs() {
  const args = process.argv.slice(2);
  const out = {};
  for (let i = 0; i < args.length; i++) {
    const [k, v] = args[i].startsWith("--")
      ? [args[i].slice(2), args[i + 1]]
      : [null, null];
    if (k) {
      out[k] = v ?? true;
      if (v) i++;
    }
  }
  return out;
}

const args = parseArgs();
if (args._help || args.help) {
  console.log(`Usage:
  worktime diff --from <date|now> --to <date> --units days,hours,minutes
`);
  process.exit(0);
}

if (args.diff !== undefined) {
  const from = args.from === "now" ? new Date() : args.from;
  const to = args.to;
  const units = (args.units ?? "days,hours,minutes").split(",");

  const result = diff(from, to, { units });
  console.log(JSON.stringify(result, null, 2));
}
