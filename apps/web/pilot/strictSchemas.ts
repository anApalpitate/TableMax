// The pinned Zod 4.6 runtime reads this setting while it constructs the first
// protocol schema. Set it only in this standalone document, before any schema
// imports: even its caught feature probe trips WebKit's no-eval policy.
const runtime = globalThis as typeof globalThis & {
  __zod_globalConfig?: { jitless?: boolean };
};
(runtime.__zod_globalConfig ??= {}).jitless = true;
export {};
