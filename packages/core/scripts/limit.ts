/** N from --limit=N, which the smoke tests use to run a script on part of its input. */
export function parseLimit(): number {
  const arg = process.argv.find((a) => a.startsWith('--limit='));
  return arg ? Number(arg.split('=')[1]) : Infinity;
}
