import { createInterface } from 'node:readline';
import contract from './service-v1.json' with { type: 'json' };

// Private-pipe fixture only; it never listens or accesses a real data directory.
let mode, vector;
const alive = setInterval(() => {}, 1000);
const finish = (status, code) => {
  const exit = () => {
    clearInterval(alive);
    process.exit(code);
  };
  if (status === undefined) exit();
  else
    process.stdout.write(
      JSON.stringify({ type: 'stopped', status }) + '\n',
      exit,
    );
};
createInterface({ input: process.stdin }).on('line', (line) => {
  const message = JSON.parse(line);
  if (message.type === 'start') {
    mode = message.config.mode;
    vector = contract.cases.find((v) => v.mode === mode);
    for (const name of vector?.start ?? ['ready'])
      process.stdout.write(JSON.stringify(contract.frames[name]) + '\n');
  } else if (message.type === 'stop') {
    if (mode === 'hang') return;
    if (!vector) return finish('drained', 0);
    if (!vector.stop.length) return finish(undefined, vector.exit);
    for (const name of vector.stop.slice(0, -1))
      process.stdout.write(JSON.stringify(contract.frames[name]) + '\n');
    process.stdout.write(
      JSON.stringify(contract.frames[vector.stop.at(-1)]) + '\n',
      () => finish(undefined, vector.exit),
    );
  }
});
