/** A mistake or refusal with a message the owner may read. Anything else counts as a crash. */
export class UserError extends Error {
  constructor(message, code = 'INVALID') {
    super(message);
    this.code = code;
  }
}
