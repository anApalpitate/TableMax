import { describe, expect, it } from 'vitest';
import { abilityMark } from './ability-mark';
import { categories as originalCategories } from '../rules/cards';
import { face as originalFace } from '../rules/project';

describe('authorized card ability symbols', () => {
  it('distinguishes original mandatory, optional and passive definitions', () => {
    for (const category of originalCategories) {
      const mark = abilityMark(originalFace(`${category.categoryId}#01`));
      const mode = category.abilityDefinition?.mode;
      expect(mark?.kind ?? null).toBe(
        mode === 'optional' ? 'optional' : mode ? 'mandatory' : null,
      );
    }
    expect(abilityMark(originalFace('special-ditto#01'))?.label).toBe(
      '被动复制能力',
    );
  });
  it('hides unavailable marks', () => expect(abilityMark(null)).toBeNull());
});
