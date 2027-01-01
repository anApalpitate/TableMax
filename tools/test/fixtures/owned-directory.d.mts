export function createTestDirectory(
  prefix: string,
  parent?: string,
): { path: string; release(): void };
export function testDirectory(
  context: Pick<import('node:test').TestContext, 'after'>,
  prefix: string,
  parent?: string,
): string;
