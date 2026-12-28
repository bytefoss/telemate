import { db } from 'sdk';
import { and, asc, eq, lte } from 'sdk/db';
import { jobs } from '../../schema.js';

export const addJob = async (job) => (await db.insert(jobs).values(job).returning())[0];

export const scheduledSends = (ownerId) => db.select().from(jobs)
  .where(and(eq(jobs.ownerId, ownerId), eq(jobs.kind, 'send'))).orderBy(asc(jobs.runAt)).all();

/** Resolves to false when this owner has no such scheduled message. */
export const cancelSend = async (ownerId, id) => (await db.delete(jobs)
  .where(and(eq(jobs.id, id), eq(jobs.ownerId, ownerId), eq(jobs.kind, 'send'))).returning()).length > 0;

export const dueJobs = (status, before, limit) => db.select().from(jobs)
  .where(and(eq(jobs.status, status), lte(jobs.runAt, before))).orderBy(asc(jobs.runAt)).limit(limit).all();

/** True for exactly one caller, so a job never runs twice. */
export const claimJob = async (job) => (await db.update(jobs).set({ status: 'running' })
  .where(and(eq(jobs.id, job.id), eq(jobs.status, 'pending'))).returning()).length > 0;

/** Lets a job that was cut off run again. */
export const releaseJob = (job) => db.update(jobs).set({ status: 'pending' }).where(eq(jobs.id, job.id)).run();

/** Removes a finished job, or sets the next time of a daily one. */
export const finishJob = (job, nextRunAt) => (nextRunAt
  ? db.update(jobs).set({ status: 'pending', runAt: nextRunAt }).where(eq(jobs.id, job.id)).run()
  : db.delete(jobs).where(eq(jobs.id, job.id)).run());
