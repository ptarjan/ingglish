import { vi } from 'vitest';

export type Script = () => Promise<{ main: () => Promise<void> }>;

/** Run a script's main() with `args` on the command line; returns what it prints. */
export async function run(script: Script, args: string[] = []): Promise<string> {
  const { argv } = process;
  process.argv = ['node', 'test', ...args];
  const log = vi.spyOn(console, 'log').mockImplementation(() => {});
  const exit = vi.spyOn(process, 'exit').mockImplementation((code) => {
    throw new Error(`exit ${code}`);
  });
  try {
    const { main } = await script();
    await main();
  } catch (error) {
    if (!(error as Error).message.startsWith('exit ')) throw error;
    console.log((error as Error).message);
  } finally {
    process.argv = argv;
    exit.mockRestore();
  }
  const output = log.mock.calls.map((call) => call.join(' ')).join('\n');
  log.mockRestore();
  return output;
}
