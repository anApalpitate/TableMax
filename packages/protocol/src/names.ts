export const PLAYER_NAME_MAX_UNITS = 16;
export const PLAYER_NAME_INPUT_LIMIT = 128;
export const PLAYER_NAME_LIMIT_HINT = '最多8个中文字或16个半角字符，混合计长';
const nameSegments = new Intl.Segmenter('zh-CN', { granularity: 'grapheme' });

/** Half-width ASCII costs one unit; other visible graphemes cost two. */
export function playerNameLength(input: string): number {
  let units = 0;
  for (const { segment } of nameSegments.segment(input.trim())) {
    units += /^[\x20-\x7e]+$/.test(segment) ? 1 : 2;
  }
  return units;
}

/** Validate both the submitted spelling and its generation-reversal result. */
export function playerNameError(input: string): string | null {
  if (!input.trim()) return '请输入昵称。';
  if (
    input.length > PLAYER_NAME_INPUT_LIMIT ||
    playerNameLength(input) > PLAYER_NAME_MAX_UNITS
  )
    return `${PLAYER_NAME_LIMIT_HINT}（中文、全角符号和表情计2，半角计1）。`;
  if (!/[\p{L}\p{N}\p{P}\p{S}]/u.test(nameKey(input))) return '请输入昵称。';
  if (playerNameLength(normalizePlayerName(input)) > PLAYER_NAME_MAX_UNITS)
    return '称呼转换后的昵称过长，请缩短后再确认。';
  return null;
}

/** Only father/son and grandfather/grandson nickname relations. */
const kinshipNames: Readonly<Record<string, string>> = {
  爸爸: '儿子',
  父亲: '儿子',
  父親: '儿子',
  爹地: '儿子',
  老爹: '乖儿',
  老父: '幼子',
  老子: '小子',
  义父: '义子',
  義父: '义子',
  继父: '继子',
  繼父: '继子',
  父皇: '皇子',
  养父: '养子',
  養父: '养子',
  生父: '亲子',
  干爹: '干儿',
  干爸: '干儿',
  乾爸: '干儿',
  爷爷: '孙子',
  爺爺: '孙子',
  外公: '外孙',
  姥爷: '外孙',
  姥爺: '外孙',
  祖父: '孙子',
  外祖父: '外孙子',
  曾祖父: '曾孙子',
  曾外祖父: '曾外孙',
  祖爷爷: '曾孙子',
  祖爺爺: '曾孙子',
  老爷子: '小孙子',
  老爺子: '小孙子',
  老爷: '孙子',
  老爺: '孙子',
  大爷: '孙子',
  大爺: '孙子',
  曾爷爷: '曾孙子',
  曾爺爺: '曾孙子',
  太爷爷: '曾孙子',
  太爺爺: '曾孙子',
  太姥爷: '曾外孙',
  太姥爺: '曾外孙',
  太爷: '曾孙',
  太爺: '曾孙',
  父: '子',
  爸: '儿',
  爹: '儿',
  爷: '孙',
  爺: '孙',
};
const chinese = kinshipNames;
// These compounds contain 父/爸/爹 but belong to other relationships. Match whole first.
const excludedTerms = [
  '父母',
  '爸妈',
  '爸媽',
  '爹娘',
  '岳父',
  '伯父',
  '叔父',
  '姑父',
  '舅父',
  '姨父',
  '师父',
  '師父',
  '教父',
  '神父',
];
const english: Readonly<Record<string, string>> = {
  dad: '儿子',
  daddy: '儿子',
  papa: '儿子',
  father: '儿子',
  baba: '儿子',
  laoba: '儿子',
  grandpa: '孙子',
  granddad: '孙子',
  grandfather: '孙子',
  yeye: '孙子',
  stepfather: '继子',
};
function makeNormalizer(separators: RegExp) {
  const gap = separators.source + '*';
  const chinesePattern = [...Object.keys(chinese), ...excludedTerms]
    .sort((a, b) => b.length - a.length)
    .map((word) => [...word].join(gap))
    .join('|');
  const englishPattern = Object.keys(english)
    .sort((a, b) => b.length - a.length)
    .map((word) =>
      [...word]
        .map(
          (letter) =>
            `[${letter}${String.fromCharCode(letter.charCodeAt(0) + 0xfee0)}]`,
        )
        .join(gap),
    )
    .join('|');
  const matcher = new RegExp(
    `${chinesePattern}|(?<![a-zａ-ｚ])(?:${englishPattern})(?![a-zａ-ｚ])`,
    'giu',
  );
  return (input: string) =>
    input.trim().replace(matcher, (match) => {
      const key = match.replace(separators, '');
      return (
        chinese[key as keyof typeof chinese] ??
        english[key.normalize('NFKC').toLowerCase()] ??
        match
      );
    });
}

// Only the comparison key drops these characters. Keep joined emoji intact.
const ignored = '\\p{Default_Ignorable_Code_Point}\\p{Cf}\\p{Cc}\\u2800';
const invisible = new RegExp('[' + ignored + ']', 'gu');
export const normalizePlayerName = makeNormalizer(
  new RegExp('[' + ignored + '\\s·・._-]', 'gu'),
);

// A saved seat must already be canonical under the current or previous
// submission rules. Never use the older rules for a new name or rewrite a seat.
const priorNormalizer = makeNormalizer(/[\s\u200b-\u200d\u2060\ufeff·・._-]/gu);
export function isStoredPlayerName(input: string): boolean {
  if (
    input.length > PLAYER_NAME_INPUT_LIMIT ||
    playerNameLength(input) > PLAYER_NAME_MAX_UNITS
  )
    return false;
  if (normalizePlayerName(input) === input && nameKey(input)) return true;
  return (
    priorNormalizer(input) === input &&
    !!input
      .normalize('NFKC')
      .replace(/[\u200b\u2060\ufeff]/gu, '')
      .trim()
  );
}

// Ignore whitespace before composition (e + space + accent) and after
// compatibility expansion. Keep the submitted spelling in the seat and never
// rewrite names on restore. The caller may be renaming an existing seat.
const nameKey = (name: string) =>
  normalizePlayerName(name)
    .replace(invisible, '')
    .replace(/\s+/gu, '')
    .normalize('NFKC')
    .replace(/\s+/gu, '')
    .toLowerCase();

export function playerNameTaken(
  input: string,
  seats: readonly { id: string; name: string }[],
  exceptId?: string,
): boolean {
  const key = nameKey(input);
  return seats.some(
    (seat) => seat.id !== exceptId && nameKey(seat.name) === key,
  );
}
