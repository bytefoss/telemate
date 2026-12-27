/** Logs a failure without its message, because that can quote what people wrote. */
export function logError(where, error) {
  console.error(where, {
    error: error?.name,
    type: error?.type,
    method: error?.method,
    code: error?.code,
    description: error?.description?.replace(/"[^"]*"/g, '"…"'),
    at: error?.stack?.split('\n').filter((line) => /^\s+at /.test(line)).slice(0, 3).map((line) => line.trim()),
  });
}
