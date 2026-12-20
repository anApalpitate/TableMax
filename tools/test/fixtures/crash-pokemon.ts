import { createService } from '../../../apps/server/src/service';
import { prepare } from './prepare-pokemon';
async function run() {
  const dataDir = process.env.TABLEMAX_CRASH_DATA!;
  const scenario = process.env.TABLEMAX_CRASH_SCENARIO;
  // Test-only setup happens in this exact compiled executable. The second
  // process starts the same bundle without a scenario, solely from its save.
  const players = scenario ? await prepare(scenario, dataDir) : undefined;
  const service = await createService({
    host: '127.0.0.1',
    port: Number(process.env.TABLEMAX_CRASH_PORT ?? 0),
    dataDir,
    webDir: process.env.TABLEMAX_CRASH_WEB!,
  });
  const port = await service.listen();
  process.send!({
    port,
    hostToken: service.hostToken,
    ...(players ? { players } : {}),
  });
}
void run();
