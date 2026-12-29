/// <reference types="node" />
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

type Json = {[key: string]: Json | string | number};

const file = join(process.cwd(), 'src/design/tokens.json');
/** Groups short enough for one line, the rest gets a line per value. */
const oneLine = new Set(['fonts', 'rarity', 'space', 'radius', 'icon', 'size', 'motion']);

function inline(value: Json | string | number): string {
  if (typeof value !== 'object') return JSON.stringify(value);
  return `{${Object.entries(value).map(([key, item]) => `${JSON.stringify(key)}: ${inline(item)}`).join(', ')}}`;
}

function format(tokens: Json) {
  const groups = Object.entries(tokens).map(([name, group]) => {
    if (oneLine.has(name) || typeof group !== 'object') return `  ${JSON.stringify(name)}: ${inline(group)}`;
    const lines = Object.entries(group).map(([key, value]) => `    ${JSON.stringify(key)}: ${inline(value)}`);
    return `  ${JSON.stringify(name)}: {\n${lines.join(',\n')}\n  }`;
  });
  return `{\n${groups.join(',\n')}\n}\n`;
}

/** Only a value of the same kind may replace the old one, so the page can never break the app. */
function allowed(before: string | number, value: unknown, tokens: Json, key: string): value is string | number {
  if (typeof before === 'number') return typeof value === 'number' && Number.isFinite(value) && value >= -20 && value <= 5000;
  if (typeof value !== 'string') return false;
  if (before.startsWith('#')) return /^#([0-9A-F]{6}|[0-9A-F]{8})$/i.test(value);
  if (key === 'font') return Object.hasOwn(tokens.fonts as Json, value);
  return before.includes('px') && /^[\w\s#.,-]{3,240}$/.test(value);
}

// Two quick edits must not overwrite each other.
let queue: Promise<unknown> = Promise.resolve();

async function save(path: string, value: unknown) {
  const tokens = JSON.parse(await readFile(file, 'utf8')) as Json;
  const keys = path.split('.');
  const last = keys.pop() ?? '';
  let group = tokens;
  for (const key of keys) {
    const next = Object.hasOwn(group, key) ? group[key] : undefined;
    if (typeof next !== 'object') return false;
    group = next;
  }
  const before = Object.hasOwn(group, last) ? group[last] : undefined;
  if (before === undefined || typeof before === 'object' || !allowed(before, value, tokens, last)) return false;
  group[last] = typeof value === 'string' && value.startsWith('#') ? value.toUpperCase() : value;
  await writeFile(file, format(tokens));
  return true;
}

/** Saves one value from the component library. Works only while the app is being developed. */
export async function POST(request: Request) {
  if (process.env.NODE_ENV !== 'development') return new Response(null, {status: 404});
  const origin = request.headers.get('origin');
  // Another website must not be able to change the design through the browser.
  if (!origin || new URL(origin).host !== request.headers.get('host')) return Response.json({error: 'Wrong origin'}, {status: 403});
  const body = await request.json().catch(() => undefined) as {path?: unknown; value?: unknown} | undefined;
  if (typeof body?.path !== 'string') return Response.json({error: 'Missing path'}, {status: 400});
  const {path, value} = body;
  const saving = queue.then(() => save(path, value));
  queue = saving.catch(() => undefined);
  const saved = await saving.catch(() => false);
  return saved ? Response.json({ok: true}) : Response.json({error: 'Not a valid value'}, {status: 400});
}
