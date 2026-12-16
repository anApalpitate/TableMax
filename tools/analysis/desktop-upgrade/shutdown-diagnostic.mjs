// Never retain arbitrary desktop stderr. Only fixed diagnostics and three
// non-sensitive booleans are needed to distinguish service and WebView errors.
const known = new Set([
  'WebView2 browser exited abnormally',
  'WebView2 close or registration failed',
  'Could not dispatch WebView2 close',
  'Hidden WebView2 mute not confirmed',
  'Could not hide management window',
  'Could not unload management page',
  'Management page did not unload',
  'Service did not confirm a drained shutdown',
  'Service stopped with an error',
]);
const prefix = 'TableMax prototype: ';
export function isShutdownDiagnostic(line) {
  if (!line.startsWith(prefix)) return false;
  const message = line.slice(prefix.length);
  return (
    known.has(message) ||
    /^WebView2 release incomplete: controller=(?:true|false) window=(?:true|false) browser=(?:true|false)$/.test(
      message,
    )
  );
}
