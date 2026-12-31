// Define supported names only. Ownership, links, pins and SHA are checked in the shared collector.
export const macSessionRoot =
  /^(?:runtime-[a-zA-Z0-9]{6}|(?:dev|signed)-[a-f0-9]{64}|probe-[a-zA-Z0-9]{6})$/;
export const macEmptyCache =
  /^(?:probe-[a-zA-Z0-9]{6}|(?:dev|signed)-[a-f0-9]{64})\/games\/\.(staging|transactions)$/;
export function macSessionMember(task, name) {
  if (
    /(?:^|\/)(?:credentials|private-keys|secrets\.json|credentials\.json|local state|(?:cookies|login data|\.env)[^/]*)(?:\/|$)|\.(?:key|pem|pfx|p12)$/i.test(
      name,
    )
  )
    return false;
  const [dir, ...tail] = name.split('/');
  const local = tail.join('/');
  if (
    !dir.startsWith('runtime-') &&
    local.startsWith('games/') &&
    !/^games\/(?:(?:catalog|index|\.preinstalled\/[a-f0-9]{64})\.json|[a-z][a-z0-9-]*\/blobs\/[a-f0-9]{64}\/(?:games|rules|bots|web|resources)\/.+)$/.test(
      local,
    )
  )
    return false;
  return (
    task.id.startsWith('mac-') &&
    (/^runtime-[a-zA-Z0-9]{6}\/(?:node|Node-LICENSE\.txt|runtime-manifest\.json|\.tablemax-development\.json|modules\.json|server\.cjs(?:\.br)?|bot-worker\.cjs|(?:web|games|bots|preinstalled-games)\/.+)$/.test(
      name,
    ) ||
      /^(?:probe-[a-zA-Z0-9]{6}|(?:dev|signed)-[a-f0-9]{64})\/(?:\.tablemax-tauri-prototype|\.tablemax-data\.json|(?:display|network)-settings\.json|(?:room|foundation)\.sqlite(?:-wal|-shm)?|logs\/service\.log|learning\/(?:uno-decisions-v1\.jsonl|preferences\.json)|games\/.+)$/.test(
        name,
      ))
  );
}
