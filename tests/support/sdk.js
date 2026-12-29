import { DatabaseSync } from 'node:sqlite';
import { drizzle } from 'drizzle-orm/sqlite-proxy';
import { getTableConfig } from 'drizzle-orm/sqlite-core';

// --- database -------------------------------------------------------------
let sqlite;
export const db = drizzle(async (query, params, method) => {
  const statement = sqlite.prepare(query);
  if (method === 'run') {
    statement.run(...params);
    return { rows: [] };
  }
  const rows = statement.all(...params).map((row) => Object.values(row));
  return { rows: method === 'get' ? rows[0] : rows };
});

// The platform's query builder has no joins.
const select = db.select.bind(db);
db.select = (...fields) => {
  const builder = select(...fields);
  const from = builder.from.bind(builder);
  builder.from = (table) => Object.assign(from(table), { innerJoin: undefined, leftJoin: undefined, rightJoin: undefined, fullJoin: undefined, crossJoin: undefined });
  return builder;
};

export function resetDatabase(tables) {
  sqlite = new DatabaseSync(':memory:');
  for (const table of tables) {
    const { name, columns, indexes } = getTableConfig(table);
    const ddl = columns.map((c) =>
      [
        `"${c.name}"`,
        c.getSQLType(),
        c.primary && 'primary key',
        c.autoIncrement && 'autoincrement',
        c.notNull && 'not null',
        c.isUnique && 'unique',
      ].filter(Boolean).join(' '));
    sqlite.exec(`create table "${name}" (${ddl.join(', ')})`);
    for (const { config } of indexes) {
      const on = config.columns.map((c) => `"${c.name}"`).join(', ');
      sqlite.exec(`create ${config.unique ? 'unique ' : ''}index "${config.name}" on "${name}" (${on})`);
    }
  }
}

// --- key-value stores -----------------------------------------------------
export class KvError extends Error {}

function store() {
  const data = new Map();
  const live = (key) => {
    if (!/^[A-Za-z0-9_\-.:/]{1,128}$/.test(key)) throw new KvError('INVALID_REQUEST');
    const hit = data.get(key);
    if (hit && hit.expires <= Date.now()) data.delete(key);
    return data.get(key);
  };
  const write = (key, value, options = {}) => {
    if (value === null || value === undefined) throw new TypeError('null cannot be stored');
    if ('ttl' in options && !(Number.isInteger(options.ttl) && options.ttl >= 1 && options.ttl <= 2_592_000)) {
      throw new TypeError(`bad ttl ${options.ttl}`);
    }
    data.set(key, {
      value: JSON.parse(JSON.stringify(value)),
      expires: options.ttl ? Date.now() + options.ttl * 1000 : Infinity,
    });
    return true;
  };
  return {
    data,
    down: false,
    check() { if (this.down) throw new KvError('UNAVAILABLE'); },
    async get(key) { this.check(); return live(key)?.value ?? null; },
    async getMany(keys) { this.check(); return keys.map((key) => live(key)?.value ?? null); },
    async set(key, value, options) { this.check(); live(key); return write(key, value, options); },
    async add(key, value, options) { this.check(); return live(key) ? false : write(key, value, options); },
    async list({ prefix }) { this.check(); return { keys: [...data.keys()].filter((key) => key.startsWith(prefix)), cursor: null }; },
    async delete(key) { this.check(); live(key); return data.delete(key); },
    async incr(key, delta = 1, options) {
      this.check();
      const hit = live(key);
      if (hit) return (hit.value += delta);
      write(key, delta, options);
      return delta;
    },
  };
}
export const kv = store();
export const cache = store();

// --- Bot API --------------------------------------------------------------
export class BotApiError extends Error {
  constructor(method, code, description, parameters) {
    super(description);
    Object.assign(this, { method, code, description, parameters });
  }
}

export const calls = [];
export const failures = {};   // method -> { code, description, parameters }
export const responses = {};  // method -> result
export const api = new Proxy({}, {
  get: (_, method) => async (params) => {
    calls.push({ method, params });
    const failure = failures[method];
    if (failure) throw new BotApiError(method, failure.code, failure.description ?? 'failed', failure.parameters);
    if (typeof responses[method] === 'function') return responses[method](params);
    return responses[method] ?? { message_id: 1000 + calls.length };
  },
});

export class InputFile { constructor(bytes, name, { type } = {}) { Object.assign(this, { bytes, name, type }); } }
export class FormData { fields = []; append(name, value) { this.fields.push([name, value]); } }

// --- tasks ----------------------------------------------------------------
export const queued = [];
export const tasks = {
  async enqueue(name, input = {}, options = {}) {
    queued.push({ name, input: JSON.parse(JSON.stringify(input)), options });
  },
};

// --- outbound HTTP --------------------------------------------------------
export const web = {};      // part of a URL -> JSON body, or { status, body, url }, or an Error
export const fetched = [];
export async function fetch(url, options = {}) {
  fetched.push({ url, options });
  const hit = Object.keys(web).find((part) => url.includes(part));
  if (!hit) throw new TypeError(`unexpected request to ${url}`);
  const value = typeof web[hit] === 'function' ? await web[hit]() : web[hit];
  if (value instanceof Error) throw value;
  const { status = 200, body = value, url: finalUrl = url } = 'status' in value || 'url' in value ? value : {};
  return { status, ok: status >= 200 && status < 300, url: finalUrl, json: async () => body, text: async () => JSON.stringify(body) };
}

export class EndpointError extends Error {
  constructor(description, parameters) {
    super(description);
    if (typeof description !== 'string') throw new TypeError('description must be a string');
    this.parameters = parameters;
  }
}
