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
