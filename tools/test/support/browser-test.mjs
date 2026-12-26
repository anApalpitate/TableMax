import {
  assertWorkspaceRoot,
  isDirectExecution,
} from '../../shared/workspace-root.mjs';
if (isDirectExecution(import.meta.url)) assertWorkspaceRoot();

import { chromium, webkit } from 'playwright';
import { scheduleMaintenance } from '../../maintenance/lifecycle.mjs';

// Keep verification output quiet without suppressing media decode/play events.
export function launchTestBrowser({
  soundEnabled = false,
  webkitFixture = false,
  ...options
} = {}) {
  scheduleMaintenance();
  if (webkitFixture) {
    if (soundEnabled || !options.headless)
      throw Error('WebKit checks must be silent and hidden');
    return webkit.launch({ headless: true });
  }
  const enabled = soundEnabled === true;
  return chromium.launch({
    ...options,
    // Playwright itself mutes headless Chromium; opt-in must remove that default.
    ignoreDefaultArgs:
      enabled && options.ignoreDefaultArgs !== true
        ? [...(options.ignoreDefaultArgs ?? []), '--mute-audio']
        : options.ignoreDefaultArgs,
    args: [...(options.args ?? []), ...(!enabled ? ['--mute-audio'] : [])],
  });
}
