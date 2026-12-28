import { logError } from '../lib/core/log.js';
import { isOwner } from '../lib/core/owner.js';
import { runQueuedCommand } from '../lib/commands/run.js';

// The slow part of a command, such as asking another service.
export default async function (input) {
  if (!isOwner(input.ownerId)) return;
  try {
    await runQueuedCommand(input);
  } catch (error) {
    logError('runCommand', error);
  }
}
