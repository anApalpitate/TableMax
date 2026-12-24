// Observe real play() outcomes inside the isolated, --mute-audio test browser.
// Do not collect paths, media data, room payloads or player identifiers.
export async function beginPlaybackSample({ frame }) {
  const root = frame.locator('.room-root');
  await root.evaluate(() => {
    if (window.tablePlayback) throw Error('Playback already sampled');
    const events = [];
    const nativePlay = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function () {
      const record = {
        muted: this.muted,
        volume: Number(this.volume.toFixed(3)),
        revision: Number(
          document.querySelector('.room-root')?.dataset.roomRevision,
        ),
        result: 'pending',
      };
      events.push(record);
      const playing = nativePlay.call(this);
      playing.then(
        () => {
          record.result = 'started';
        },
        (error) => {
          record.result = error.name;
        },
      );
      return playing;
    };
    window.tablePlayback = events;
  });
  return () =>
    root.evaluate(() => {
      if (!window.tablePlayback)
        throw Error('Sample lost after page navigation');
      return window.tablePlayback.filter((event) => !event.muted);
    });
}
