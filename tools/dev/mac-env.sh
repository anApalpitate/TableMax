# Source this file from the checkout root. Leave system toolchains untouched.
if [ ! -f tools/dev/mac.mjs ] || [ ! -f .node-version ]; then
  echo "请从 TableMax 仓库根目录加载 mac-env.sh" >&2
  return 1
fi
if [ -x "$PWD/.cache/node-v$(cat .node-version)-darwin-arm64/bin/node" ]; then
  export PATH="$PWD/.cache/node-v$(cat .node-version)-darwin-arm64/bin:$PATH"
fi
if [ -x "$PWD/.cache/rust-1.95.0/bin/rustc" ]; then
  export PATH="$PWD/.cache/rust-1.95.0/bin:$PATH"
  export CARGO_HOME="$PWD/.cache/cargo"
fi
export PLAYWRIGHT_BROWSERS_PATH="$PWD/.cache/playwright"
