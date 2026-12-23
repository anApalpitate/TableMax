export type AbilityMarkKind = 'mandatory' | 'optional';

const optional = new Set(['special-charizard', 'special-snorlax']);

/** Called only with an authorized face, including its public usage mark. */
export function abilityMark(
  face: {
    categoryId: string;
    ability: unknown;
    abilityUsed?: boolean;
  } | null,
): { kind: AbilityMarkKind; label: string } | null {
  if (!face?.ability || face.abilityUsed) return null;
  if (face.categoryId === 'special-ditto')
    return { kind: 'mandatory', label: '被动复制能力' };
  return optional.has(face.categoryId)
    ? { kind: 'optional', label: '可选择发动的能力' }
    : { kind: 'mandatory', label: '必须发动的能力' };
}
