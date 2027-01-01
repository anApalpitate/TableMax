import assert from 'node:assert/strict';
import test from 'node:test';
import { runInNewContext } from 'node:vm';
import { installAudioAudit } from './audio-audit.mjs';

for (const mediaState of [false, true]) {
  test(
    'page audio evidence remains local and correlates replies, mediaState=' +
      mediaState,
    async () => {
      class Media extends EventTarget {
        duration = NaN;
        readyState = 0;
        play() {
          this.readyState = 4;
          this.duration = 1.25;
          return Promise.resolve();
        }
      }
      const events = new EventTarget();
      const calls = [];
      const webview = Object.assign(events, {
        postMessage(m) {
          calls.push(m);
        },
      });
      const context = {
        HTMLMediaElement: Media,
        document: new EventTarget(),
        performance,
        window: { chrome: { webview } },
      };
      const inject = runInNewContext(
        '(' + installAudioAudit.toString() + ')',
        context,
      );
      for (let i = 0; i < 2; i++) inject({ key: 'probe', mediaState });
      const audio = new Media();
      await audio.play();
      audio.dispatchEvent(new Event('playing'));
      const audit = context.window.probe;
      assert.equal(audit.plays.length, 1);
      assert.equal(audit.plays[0].fulfilled, true);
      assert.equal(audit.plays[0].readyState, mediaState ? 4 : undefined);
      assert.equal(audit.plays[0].duration, mediaState ? 1.25 : undefined);
      assert.equal(audit.playing[0].playId, 0);
      webview.postMessage({ method: 'audio.connect', id: 1 });
      webview.postMessage({
        method: 'audio.claim',
        id: 2,
        params: ['saved-key'],
      });
      const reply = (id, result) =>
        webview.dispatchEvent(
          Object.assign(new Event('message'), { data: { id, result } }),
        );
      reply(2, false);
      reply(1, true);
      reply(2, true);
      assert.equal(calls.length, 2);
      assert.equal(audit.claims[0].key, 'saved-key');
      assert.equal(audit.claims[0].result, false);
      assert.equal(audit.owner, true);
    },
  );
}
