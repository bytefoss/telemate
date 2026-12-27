// The platform's schema DSL follows Drizzle, so Drizzle itself is the stand-in.
import { integer, sqliteTable, text } from 'drizzle-orm/sqlite-core';

export { index, integer, text, uniqueIndex } from 'drizzle-orm/sqlite-core';
export { and, asc, count, desc, eq, gt, gte, inArray, lt, lte, ne, sql } from 'drizzle-orm';
export const table = sqliteTable;
export const boolean = (name) => integer(name, { mode: 'boolean' });
export const json = (name) => text(name, { mode: 'json' });
