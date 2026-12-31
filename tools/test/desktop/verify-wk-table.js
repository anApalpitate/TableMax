// Run only in an isolated restored room by the Mac debug or Windows test host.
// Never request the session credential or issue a room command.
(async () => {
  const prefix = 'TableMax prototype bridge:';
  const until = async (find) => {
    const end = performance.now() + 65000;
    while (performance.now() < end) {
      const value = find();
      if (value) return value;
      await new Promise((resolve) => setTimeout(resolve, 80));
    }
    throw Error('table');
  };
  try {
    const link = await until(() =>
      document.querySelector('a.box-enter-game[href="/host/game"]'),
    );
    link.click();
    const table = await until(() =>
      document.querySelector('main[data-table-active][data-table-game]'),
    );
    const game = table.dataset.tableGame;
    const ready = {
      manila:
        '.mh-view[data-render=stage] [data-frame=ready][data-drawn=yes] canvas[data-renderer]',
      ra: '.sun-bank[data-art=painted] .sun-canvas',
      rummikub: '.rm-stage .rm-field .rm-felt',
      'pokemon-encounters': '[data-garden=valley] .pk-world',
      'power-grid': '.kw-table[data-stage=regions] canvas',
      'modern-art': 'canvas.ma-room[data-mode=sculpted]',
      uno: '.u8-table[data-art=painted] canvas.u8-lacquer',
      avalon: '.avl-hall canvas[data-painted=true]',
    };
    if (
      !Object.hasOwn(ready, game) ||
      table.hasAttribute('data-player-table') ||
      table.dataset.quality !== 'standard'
    )
      throw Error('role');
    await until(() => {
      const el = table.querySelector('.table-playfield ' + ready[game]);
      const rect = el?.getBoundingClientRect();
      return (
        rect?.width > 0 &&
        rect.height > 0 &&
        (!(el instanceof HTMLCanvasElement) || (el.width && el.height))
      );
    });
    if (
      location.pathname !== '/host/game' ||
      !table.isConnected ||
      table.querySelector(
        '.rm-rack,.u8-palm,.pk-slot[data-move="true"],.kw-purse,.ma-rack,.avl-secret',
      )
    )
      throw Error('projection');
    await window.tablemaxDisplay.read();
    document.title = prefix + 'table-' + game;
  } catch {
    document.title = prefix + 'scene';
  }
})();
