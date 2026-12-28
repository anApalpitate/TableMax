import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
// Listen for actual playback in the muted test browser. Match the loaded FLAC
// bytes, not filenames in hashed bundles, the play request or a mocked player.
export async function listenForClips(client, game, labels, report) {
  const page = client.frame;
  await page
    .getByRole('button', { name: '游戏菜单', exact: true })
    .first()
    .click();
  await page
    .getByRole('button', { name: '关闭面板', exact: true })
    .last()
    .click();
  const assets = Object.fromEntries(
    labels.map((label) => [
      createHash('sha256')
        .update(
          readFileSync('assets/games/' + game + '/audio/' + label + '.flac'),
        )
        .digest('hex'),
      label,
    ]),
  );
  await page.evaluate((map) => {
    const records = (window.tableSoundChecks = []);
    const play = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function () {
      const revision = Number(
        document.querySelector('.room-root').dataset.roomRevision,
      );
      if (!this.loop && !this.muted && this.volume > 0)
        this.addEventListener(
          'playing',
          async () => {
            const item = { revision, clip: null };
            records.push(item);
            const data = await (await fetch(this.currentSrc)).arrayBuffer();
            const sha = await crypto.subtle.digest('SHA-256', data);
            const key = Array.from(new Uint8Array(sha), (b) =>
              b.toString(16).padStart(2, '0'),
            ).join('');
            item.clip = map[key] ?? 'other';
          },
          { once: true },
        );
      return play.call(this);
    };
  }, assets);
  return {
    client,
    async check(revision, expected) {
      await client.sync();
      const read = () =>
        page.evaluate(
          (rev) =>
            window.tableSoundChecks
              .filter((r) => r.revision === rev)
              .map((r) => r.clip),
          revision,
        );
      await page
        .waitForFunction(
          ({ revision, expected }) =>
            expected.every((clip) =>
              window.tableSoundChecks.some(
                (r) => r.revision === revision && r.clip === clip,
              ),
            ),
          { revision, expected },
          { timeout: 8500 },
        )
        .catch(async () => {
          throw Error(
            game +
              ' expected ' +
              expected +
              ' heard ' +
              JSON.stringify(await read()),
          );
        });
      const actual = await read();
      assert.deepEqual(actual, expected);
      report.sounds.push({ game, revision, actual });
    },
  };
}
