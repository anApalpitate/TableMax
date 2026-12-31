/* global mediaFiles:readonly, verifyInvitation:readonly */
// The macOS debug host supplies the verified local asset paths.
// Runs only in the opted-in hidden debug probe, after management is online.
(async () => {
  const prefix = 'TableMax prototype bridge:';
  let check = 'display';
  const require = (condition) => {
    if (!condition) throw new Error(check);
  };
  const rejects = async (operation) => {
    try {
      await operation();
    } catch {
      return true;
    }
    return false;
  };

  try {
    const { tablemaxDisplay: display, tablemaxWindow: nativeWindow } = window;
    const initial = (await display.read()).preferences;
    const changed = {
      resolution: '2560x1440',
      interfaceScale: initial.interfaceScale === 150 ? 125 : 150,
    };
    require(
      (await display.update(changed)).preferences.interfaceScale ===
        changed.interfaceScale,
    );
    require(
      await rejects(() => display.update({ ...changed, interfaceScale: 175 })),
    );
    await display.update(initial);

    check = 'invitation';
    require(
      window.tablemaxDesktopVersion === 1 &&
        window.tablemaxJoinAction === 'copy-current',
    );
    // Older frozen payloads do not implement the new copy button. Only
    // the opt-in invitation probe requires it. Never modify the clipboard.
    if (verifyInvitation) {
      for (
        let i = 0;
        i < 100 && !document.querySelector('.invite-friends__open');
        i++
      )
        await new Promise((resolve) => setTimeout(resolve, 50));
      require(
        document
          .querySelector('button.invite-friends__open')
          ?.textContent?.trim() === '复制网址',
      );
      require(!document.querySelector('a[data-tablemax-join-link]'));
    }

    check = 'window';
    require((await nativeWindow.read()).mode === 'windowed');
    require((await nativeWindow.setMode('borderless')).mode === 'borderless');
    require((await nativeWindow.setMode('windowed')).mode === 'windowed');

    check = 'audio';
    require(await rejects(() => window.tablemaxAudio.connect()));
    const interaction = window.tablemaxInteractionAudio;
    require(await interaction.connect());
    require(await interaction.claimEvent('prototype-bridge-probe'));
    require(!(await interaction.claimEvent('prototype-bridge-probe')));
    await interaction.disconnect();
    require(!(await interaction.claimEvent('prototype-after-disconnect')));

    if (typeof mediaFiles !== 'undefined') {
      check = 'graphics';
      const gl = document.createElement('canvas').getContext('webgl2');
      require(gl && !gl.isContextLost() && typeof Worker === 'function');
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      require(
        WebAssembly.validate(new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0])),
      );

      check = 'decode';
      const decoder = new OfflineAudioContext(1, 128, 44100);
      for (const [index, path] of mediaFiles.entries()) {
        check = 'fetch-' + index;
        const url = new URL(path, location.origin);
        require(url.origin === location.origin);
        const source = await fetch(url, { redirect: 'error' });
        require(source.ok);
        check = 'decode-' + index;
        const audio = await decoder.decodeAudioData(await source.arrayBuffer());
        require(audio.length > 0 && audio.numberOfChannels > 0);
      }
    }

    check = 'frame';
    const response = await fetch('/host', { cache: 'no-store' });
    require(
      response.ok &&
        response.headers
          .get('Content-Security-Policy')
          ?.includes("frame-src 'none'"),
    );
    const frame = document.createElement('iframe');
    frame.hidden = true;
    document.body.append(frame);
    require(frame.contentWindow && !frame.contentWindow.tablemaxWindow);
    frame.remove();

    check = 'route';
    history.replaceState(null, '', '/player');
    try {
      require(await rejects(() => display.update(changed)));
    } finally {
      history.replaceState(null, '', '/host');
    }
    // Allow native navigation metadata to catch up with the restored route.
    await new Promise((resolve) => setTimeout(resolve, 250));
    const final = (await display.read()).preferences;
    require(
      final.resolution === initial.resolution &&
        final.interfaceScale === initial.interfaceScale,
    );
    document.title = prefix + 'passed';
  } catch {
    document.title = prefix + check;
  }
})();
