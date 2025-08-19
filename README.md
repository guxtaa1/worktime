# @gustavo-ro/worktime

<p align="left">
  <!-- npm (só aparece após publicar) -->
  <a href="https://www.npmjs.com/package/%40gustavo-ro%2Fworktime">
    <img alt="npm" src="https://img.shields.io/npm/v/%40gustavo-ro%2Fworktime?label=npm">
  </a>
  <a href="https://www.npmjs.com/package/%40gustavo-ro%2Fworktime">
    <img alt="downloads" src="https://img.shields.io/npm/dm/%40gustavo-ro%2Fworktime.svg">
  </a>
  <a href="https://bundlephobia.com/package/%40gustavo-ro%2Fworktime">
    <img alt="bundle size" src="https://img.shields.io/bundlephobia/minzip/%40gustavo-ro%2Fworktime">
  </a>
  <!-- types: badge estático só pra comunicar -->
  <img alt="types" src="https://img.shields.io/badge/TS-Types-informational">
  <!-- CI: seu repo -->
  <a href="https://github.com/guxtaa1/worktime/actions/workflows/ci.yml">
    <img alt="CI" src="https://github.com/guxtaa1/worktime/actions/workflows/ci.yml/badge.svg?branch=main">
  </a>
  <a href="./LICENSE">
    <img alt="license" src="https://img.shields.io/github/license/guxtaa1/worktime.svg">
  </a>
</p>

SLA-ready date math: horário útil (business time) com fuso IANA, feriados, intervalos, ISO 8601 durations, i18n simples. Funciona em Node/Deno/Bun/Edge. ESM + CJS, typings TS e CLI.

Por que?

Contar “dias/horas/minutos” é fácil. O difícil é prazo real de negócio:

Contar só tempo útil (seg–sex, 08–17).

Pular feriados e intervalos (ex.: almoço).

Respeitar fuso (IANA) e horário de verão.

Entregar DX top: TS, ESM/CJS, simples de usar.

worktime mira exatamente nisso — SLA, suporte, logística, saúde, jurídico.

Instalação
npm i @gustavo-ro/worktime

# ou

pnpm add @gustavo-ro/worktime

# ou

bun add @gustavo-ro/worktime

TL;DR (2 minutos)
import {
diff,
businessDiff,
addBusinessTime,
formatHuman
} from '@gustavo-ro/worktime';

// 24/7
const d = diff(new Date(), '2025-12-31T23:59:59', { units: ['days','hours','minutes'] });
// -> { days, hours, minutes }

// Horário útil (seg–sex 08–17, almoço 12–13, fuso São Paulo)
const opts = {
timezone: 'America/Sao_Paulo',
businessHours: [
{ day: 1, start: '08:00', end: '17:00', breaks: [{ start: '12:00', end: '13:00' }] },
{ day: 2, start: '08:00', end: '17:00', breaks: [{ start: '12:00', end: '13:00' }] },
{ day: 3, start: '08:00', end: '17:00', breaks: [{ start: '12:00', end: '13:00' }] },
{ day: 4, start: '08:00', end: '17:00', breaks: [{ start: '12:00', end: '13:00' }] },
{ day: 5, start: '08:00', end: '17:00', breaks: [{ start: '12:00', end: '13:00' }] },
],
holidays: ['2025-09-07']
};

const sla = businessDiff(new Date('2025-08-22T16:00:00Z'), '2025-08-25T16:30:00Z', opts);
// -> só minutos úteis entre sexta 13h local e segunda 13h30 local, pulando fds e almoço

console.log(formatHuman(sla, { locale: 'pt-BR', style: 'long' }));
// "1 dia, 3 horas e 30 minutos úteis" (exemplo)

const due = addBusinessTime(new Date('2025-08-22T16:00:00Z'), { hours: 4 }, opts);
// -> próxima segunda por volta de 12:00 local (com almoço e fds considerados)

## Features

- ✅ diff 24/7 com unidades e arredondamento
- ✅ Business time (SLA): `businessDiff` e `addBusinessTime`
- ✅ ISO 8601 durations
- ✅ formatHuman (compact/long; pt-BR/en-US)
- ✅ ESM + CJS, typings TS, tree-shakeable
- ✅ CLI opcional

API (resumo)
type Units = Array<'days'|'hours'|'minutes'|'seconds'|'milliseconds'>;

interface Duration {
years?: number; months?: number; days?: number;
hours?: number; minutes?: number; seconds?: number; milliseconds?: number;
}

interface WeekdayRange {
day: 0|1|2|3|4|5|6; // 0=domingo ... 6=sábado
start: string; // 'HH:mm'
end: string; // 'HH:mm'
breaks?: Array<{ start: string; end: string }>;
}

type Holiday = string | { date: string; name?: string };

interface CalendarOptions {
timezone?: string; // IANA ('America/Sao_Paulo')
locale?: string; // 'pt-BR', 'en-US'...
businessHours?: WeekdayRange[]; // default: seg–sex 09–17
holidays?: Holiday[]; // 'YYYY-MM-DD'
excludeWeekends?: boolean; // default: true
maintenanceWindows?: Array<{ startCron: string; endCron: string }>; // futuro
}

interface DiffOptions extends CalendarOptions {
business?: boolean; // se true, delega p/ businessDiff
units?: Units; // default: ['days','hours','minutes']
rounding?: 'floor'|'ceil'|'round' // default: 'floor'
}

// 24/7
function diff(from: Date|string, to: Date|string, opts?: DiffOptions): Duration;

// Business time (SLA)
function businessDiff(from: Date|string, to: Date|string, opts: CalendarOptions): Duration;
function addBusinessTime(base: Date|string, duration: Duration, opts: CalendarOptions): Date;

// ISO durations
function parseISODuration(iso: string): Duration; // 'P1DT2H30M'
function formatISODuration(d: Duration): string;

// Human format
function formatHuman(d: Duration, opts?: { locale?: string; style?: 'long'|'compact' }): string;

Receitas de uso (prontas)

1. SLA 8h úteis entre abertura e fechamento
   const open = '2025-08-22T13:00:00-03:00';
   const close = '2025-08-25T13:30:00-03:00';
   const sla = businessDiff(open, close, opts);
   // => minutos úteis; converte para {days,hours,minutes} usando dia útil=8h

2. Somar 4h úteis a partir de agora
   const due = addBusinessTime(new Date(), { hours: 4 }, opts);

3. ISO 8601 durations
   const dur = parseISODuration('P1DT2H30M'); // { days:1, hours:2, minutes:30 }
   formatISODuration(dur); // 'P1DT2H30M'

4. Formatar humano (pt-BR)
   formatHuman({ days: 1, hours: 3, minutes: 30 }, { locale: 'pt-BR', style:'long' });
   // "1 dia, 3 horas e 30 minutos"

CLI (opcional)

# após npm run build

npx worktime diff --from "2025-08-22 16:00Z" --to "2025-08-25 16:30Z" --units days,hours,minutes

Opções de calendário (exemplo rápido)
const calendars = {
spOffice: {
timezone: 'America/Sao_Paulo',
excludeWeekends: true,
businessHours: [
{ day: 1, start: '08:00', end: '17:00', breaks: [{ start:'12:00', end:'13:00' }] },
// ... dias 2..5
],
holidays: ['2025-09-07','2025-10-12']
}
};

Precisão & limites (MVP honesto)

✅ Fuso IANA por dia; DST tratado com offset do dia (suficiente para 99% dos SLAs).
Roadmap: granularizar em cada janela (start/end) para transições raras dentro do mesmo dia.

✅ businessDiff retorna { days, hours, minutes } assumindo 1 “dia útil” = 8h para facilitar relatórios.
Roadmap: opção para somente minutos úteis e/ou converter com base nas horas úteis configuradas.

🚧 nextBusinessMoment e isBusinessTime ainda não expostos; a base está pronta internamente e será liberada.

🚧 maintenanceWindows (janelas que não contam) planejadas para v1.

Performance

Varre somente janelas úteis por dia.

Zero dependências pesadas; tree-shaking habilitado.

Funciona em Node ≥ 18, Deno, Bun, Edge (sem APIs Node no core).

Roadmap

nextBusinessMoment(after, opts)

isBusinessTime(date, opts) público

DST intra-dia (recalcular offset por ponto de janela)

Conversão de “dia útil” baseada nas janelas do calendário

Adaptadores de feriados por país (BR/US/EU) e isHoliday(date) custom

maintenanceWindows

Benchmarks + bundlephobia badge

Site/docs com exemplos (Docusaurus)

Contribuindo

PRs e issues são super bem-vindos 🙌

Rodar testes: npm test

Lint: npm run lint

Build: npm run build

## Licença

ISC © Gustavo Rodrigues Oliveira
