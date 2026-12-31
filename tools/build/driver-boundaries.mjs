import { dirname, relative, resolve } from 'node:path';

// Host policies contain plain data. The drivers below can launch programs or
// load native toolchains and must not be pulled in by a shared import.
const dispatch = new Map([
  ['tools/dev/dev.mjs', ['tools/dev/windows-legacy.mjs']],
  ['tools/dev/local.mjs', ['tools/dev/windows-local.mjs', 'tools/dev/mac.mjs']],
  ['tools/dev/doctor.mjs', ['tools/build/setup-desktop.mjs']],
  ['tools/build/module-build.mjs', ['tools/build/setup-desktop.mjs']],
  [
    'tools/test/runner/verify-local.mjs',
    [
      'tools/test/desktop/verify-dual-windows.mjs',
      'tools/test/desktop/verify-dual-macos.mjs',
      'tools/dev/mac-task.mjs',
    ],
  ],
]);
function driver(path) {
  if (
    /^tools\/(?:dev\/windows-|shared\/windows-executable-security\.|build\/setup-desktop\.|test\/desktop\/(?:verify-dual-windows|verify-service-stop)\.)/.test(
      path,
    )
  )
    return 'windows';
  if (
    /^tools\/(?:dev\/mac(?:-|\.)|build\/stage-apple-silicon-runtime\.|test\/desktop\/verify-dual-macos\.)/.test(
      path,
    )
  )
    return 'macos';
}
export const driverBoundaryRule = {
  meta: {
    type: 'problem',
    schema: [],
    messages: {
      bad: 'Use a reviewed, lazy platform dispatcher for {{target}}.',
      dynamic: 'Choose a literal module in the platform dispatcher.',
    },
  },
  create(context) {
    const path = (absolute) =>
      relative(context.cwd, absolute).replaceAll('\\', '/');
    const source = path(context.filename);
    if (source.endsWith('.test.mjs')) return {};
    function check(node, lazy = false) {
      if (!node) return;
      const request =
        node.type === 'TemplateLiteral' && !node.expressions.length
          ? node.quasis[0].value.cooked
          : node.value;
      if (typeof request !== 'string') {
        if (dispatch.has(source))
          context.report({ node, messageId: 'dynamic' });
        return;
      }
      const spec = request.split(/[?#]/)[0].replaceAll('\\', '/');
      const target =
        spec.startsWith('.') || spec.startsWith('/')
          ? path(resolve(dirname(context.filename), spec))
          : spec;
      const owner = driver(target.toLowerCase());
      if (!owner || owner === driver(source)) return;
      if (lazy && dispatch.get(source)?.includes(target)) return;
      context.report({ node, messageId: 'bad', data: { target } });
    }
    return {
      ImportDeclaration: (n) => check(n.source),
      ExportNamedDeclaration: (n) => check(n.source),
      ExportAllDeclaration: (n) => check(n.source),
      ImportExpression: (n) => check(n.source, true),
      CallExpression: (n) => {
        if (n.callee.type === 'Identifier' && n.callee.name === 'require')
          check(n.arguments[0]);
      },
    };
  },
};
