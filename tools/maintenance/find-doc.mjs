import {
  boundedLines,
  clipUtf8,
  formatDocumentError,
  listMarkdownSources,
  loadMarkdown,
  markdownLinks,
  validateByteBudget,
} from './markdown-source.mjs';
import { isDirectExecution } from '../shared/workspace-root.mjs';
import { readDocument } from './read-doc.mjs';

const normalize = (text) =>
  text.normalize('NFKC').toLowerCase().replace(/\s+/g, ' ').trim();

function readArguments(document, section) {
  return [
    document.path,
    ...(section ? [`--heading-line=${section.line}`] : []),
    `--expect-sha256=${document.sha256}`,
  ];
}

function excerpt(lines, start, end, terms) {
  const selected = lines.slice(start - 1, end);
  let line = start;
  let best = 0;
  for (const [index, value] of selected.entries()) {
    const normalized = normalize(value);
    const count = terms.filter((term) => normalized.includes(term)).length;
    if (count > best) {
      best = count;
      line = start + index;
      if (best === terms.length) break;
    }
  }
  const text = lines[line - 1] ?? '';
  const normalized = normalize(text);
  const needle = terms.find((term) => normalized.includes(term));
  const position = needle ? normalized.indexOf(needle) : 0;
  const from = Math.max(
    0,
    Array.from(normalized.slice(0, position)).length - 30,
  );
  const tail = Array.from(text).slice(from).join('');
  const prefix = from ? '…' : '';
  const budget = 240 - Buffer.byteLength(prefix);
  const clipped = Buffer.byteLength(tail) > budget;
  return {
    line,
    text:
      prefix +
      clipUtf8(tail, budget - (clipped ? 3 : 0)) +
      (clipped ? '…' : ''),
    truncated: Boolean(from || clipped),
  };
}

function matchSection(title, body, parents, query, terms) {
  if (title === query) return { match: 'heading-exact', rank: 0 };
  if (title.includes(query)) return { match: 'heading-contains', rank: 1 };
  if (terms.length > 1 && terms.every((term) => title.includes(term)))
    return { match: 'section-terms', rank: 2 };
  if (body.includes(query)) return { match: 'body', rank: 3 };
  if (terms.length < 2) return;

  const titleHits = terms.filter((term) => title.includes(term)).length;
  const missing = terms.filter(
    (term) => !title.includes(term) && !body.includes(term),
  );
  if (!missing.length)
    return { match: 'section-terms', rank: titleHits ? 4 : 6, titleHits };
  if (
    titleHits &&
    missing.every((term) =>
      parents.some((parent) => normalize(parent.title).includes(term)),
    )
  )
    return { match: 'heading-context', rank: 5, titleHits };
}

function findInDocument(document, query, terms, literal) {
  const candidates = [];
  const preambleEnd =
    (document.headings[0]?.line ?? document.lines.length + 1) - 1;
  const sections = [
    ...(preambleEnd
      ? [
          {
            line: 1,
            end: preambleEnd,
            leadEnd: preambleEnd,
            title: '',
            titles: [],
            parents: [],
            preamble: true,
          },
        ]
      : []),
    ...document.sections,
  ];
  for (const section of sections) {
    const title = normalize(section.title);
    const body = normalize(
      document.lines
        .slice(
          section.preamble ? section.line - 1 : section.line,
          section.leadEnd,
        )
        .join('\n'),
    );
    // Old URL aliases and quoted search examples are navigation, not prose.
    // Literal mode still finds the original markup and commands.
    const searchable = literal
      ? body
      : body
          .replace(/<a\b[^>]*>\s*<\/a>/gi, ' ')
          .replace(/(find-doc\.mjs|docs:find)\s+(?:"[^"]*"|'[^']*')/gu, '$1 ');
    const hit = matchSection(title, searchable, section.parents, query, terms);
    if (hit) candidates.push({ document, section, titleHits: 0, ...hit });
  }
  return candidates;
}

function compareCandidates(a, b) {
  return (
    a.rank - b.rank ||
    b.titleHits - a.titleHits ||
    (a.rank === 1 ? a.section.title.length - b.section.title.length : 0) ||
    (a.document.path < b.document.path
      ? -1
      : a.document.path > b.document.path
        ? 1
        : a.section.line - b.section.line)
  );
}

function describeCandidate(
  { document, section, match, rank },
  terms,
  linkCache,
) {
  if (!linkCache.has(document))
    linkCache.set(document, markdownLinks(document.source));
  const ranges = [section, ...section.parents];
  const related = linkCache
    .get(document)
    .filter((link) =>
      ranges.some(
        (range) => link.line >= range.line && link.line <= range.leadEnd,
      ),
    );
  return {
    path: document.path,
    sha256: document.sha256,
    heading: section.title || '(document preamble)',
    headingPath: section.titles,
    line: section.line,
    range: { start: section.line, end: section.end },
    match,
    rank,
    excerpt: excerpt(document.lines, section.line, section.leadEnd, terms),
    readArgs: readArguments(document, section.preamble ? undefined : section),
    context: {
      complete: false,
      reason:
        'Locator excerpt only; read the section, parent prerequisites and referenced exceptions before relying on it',
      parents: section.parents.map((parent) => ({
        headingPath: parent.titles,
        leadRange: { start: parent.line, end: parent.leadEnd },
        readArgs: readArguments(document, parent),
      })),
      related: related.slice(0, 3),
      omittedRelated: Math.max(0, related.length - 3),
    },
  };
}

function renderCompact(result, index) {
  return [
    `${index + 1}. ${result.path}:${result.line} | sha256=${result.sha256}`,
    `TITLE: ${result.headingPath.join(' > ') || result.heading} | lines ${result.range.start}-${result.range.end} | ${result.match}`,
    `EXCERPT ${result.excerpt.line}: ${result.excerpt.text}`,
  ];
}

function renderResult(result, index) {
  const parents = result.context.parents.map(
    (parent) =>
      `${parent.headingPath.join(' > ')} [lines ${parent.leadRange.start}-${parent.leadRange.end}; --heading-line=${parent.leadRange.start}]`,
  );
  return [
    `${index + 1}. ${result.path}:${result.line} | sha256=${result.sha256}`,
    `TITLE: ${result.headingPath.join(' > ') || result.heading} | lines ${result.range.start}-${result.range.end} | ${result.match}`,
    `EXCERPT ${result.excerpt.line}: ${result.excerpt.text}${result.excerpt.truncated ? ' [excerpt truncated]' : ''}`,
    'READ: node tools/maintenance/read-doc.mjs ' +
      result.readArgs
        .map((value) => "'" + value.replaceAll("'", "''") + "'")
        .join(' '),
    'CONTEXT: partial; locator excerpt does not establish complete prerequisites, scope, status or exceptions',
    ...(parents.length
      ? ['PARENT READS (same file/SHA): ' + parents.join('; ')]
      : []),
    ...(result.context.related.length
      ? [
          'RELATED SOURCE LINKS: ' +
            result.context.related
              .map((link) => `line ${link.line}: ${link.href}`)
              .join('; '),
        ]
      : []),
    ...(result.context.omittedRelated
      ? [
          `RELATED OMITTED: ${result.context.omittedRelated}; read the source section`,
        ]
      : []),
  ];
}

export function findDocuments({
  root = process.cwd(),
  query,
  path,
  history = false,
  limit = 5,
  maxBytes = 8192,
  compact = false,
  literal = false,
  read = false,
}) {
  validateByteBudget(maxBytes);
  if (typeof query !== 'string' || !normalize(query))
    throw new Error('Expected a nonempty search query');
  if (!Number.isSafeInteger(limit) || limit < 1 || limit > 100)
    throw new Error('limit must be an integer from 1 to 100');
  const needle = normalize(query);
  const terms = literal ? [needle] : [...new Set(needle.split(' '))];
  let enumeration = 'git';
  let enumerationNotice;
  const documents = listMarkdownSources(root, {
    path,
    history,
    onFallback: (fallback) => {
      enumeration = fallback.enumeration;
      enumerationNotice = fallback.notice;
    },
  });
  let best = [];
  // A display limit of one must not hide a tie. Path, line and title length
  // order locators but cannot disambiguate an automatic read.
  const keep = read ? Math.max(2, limit) : limit;
  let totalMatches = 0;
  for (const file of documents) {
    const candidates = findInDocument(
      loadMarkdown(root, file),
      needle,
      terms,
      literal,
    );
    totalMatches += candidates.length;
    if (candidates.length)
      best = best.concat(candidates).sort(compareCandidates).slice(0, keep);
  }
  const linkCache = new Map();
  const results = best
    .slice(0, limit)
    .map((item) => describeCandidate(item, terms, linkCache));
  const header = `SEARCH: ${JSON.stringify(query)} | path=${path ?? '.'} | enumeration=${enumeration} | archive=${history ? 'included' : 'excluded'} | files=${documents.length} | matches=${totalMatches}`;
  const summary = {
    query,
    path: path ?? '.',
    history,
    enumeration,
    enumerationNotice,
    documents: documents.length,
    totalMatches,
    results,
    omittedByLimit: totalMatches - results.length,
  };
  const lines = [
    header,
    ...(enumerationNotice ? ['BOUNDARY: ' + enumerationNotice] : []),
  ];
  if (read && results.length) {
    if (best[0].rank === best[1]?.rank)
      lines.push('LOCATE: ambiguous top rank; select a heading explicitly.');
    else if (best[0].section.preamble && best[0].document.headings.length)
      lines.push(
        'LOCATE: preamble match; choose the document range explicitly.',
      );
    else {
      const hit = results[0];
      const prefix = [
        ...lines,
        `READ: ${hit.headingPath.join(' > ') || hit.heading} | check parent scope and linked exceptions`,
        '',
      ].join('\n');
      const remaining = maxBytes - Buffer.byteLength(prefix);
      if (remaining >= 512) {
        const opened = readDocument({
          root,
          file: hit.path,
          headingLine: best[0].section.preamble ? undefined : hit.line,
          expectSha256: hit.sha256,
          maxBytes: remaining,
        });
        return {
          ...summary,
          opened,
          text: prefix + opened.text,
          truncated: Boolean(opened.nextCursor),
        };
      }
      lines.push(
        'LOCATE: insufficient space for a version-bound read; increase --max-bytes.',
      );
    }
  }
  const footer = `END: matched ${totalMatches}; selected ${results.length}; omitted by limit ${totalMatches - results.length}; locator context remains partial`;
  const rendered = boundedLines(
    [
      ...lines,
      ...(compact && results.length
        ? [
            'CONTEXT: partial; read file with --expect-sha256 and --heading-line (omit for preamble); check parent scope and linked exceptions.',
          ]
        : []),
      ...results.flatMap(compact ? renderCompact : renderResult),
      ...(totalMatches
        ? []
        : [
            'NO MATCH: within the stated source boundary; this does not prove absence outside it',
          ]),
      footer,
    ],
    maxBytes,
    '\nTRUNCATED: candidate/context output omitted; narrow --path, increase --max-bytes or read the indicated source; results are not complete\n',
  );
  return { ...summary, ...rendered };
}

export function findDocMain(args = process.argv.slice(2)) {
  if (args.includes('--help')) {
    console.log(
      'docs:find <query> [--path=repository/file-or-directory] [--history] [--compact] [--literal] [--read] [--limit=5] [--max-bytes=8192]',
    );
    return;
  }
  const positional = args.filter((arg) => !arg.startsWith('--'));
  if (positional.length !== 1)
    throw new Error('Expected exactly one quoted query');
  const options = { query: positional[0] };
  const seen = new Set();
  for (const arg of args.filter((value) => value.startsWith('--'))) {
    const name = arg.split('=')[0];
    if (seen.has(name)) throw new Error('Duplicate option: ' + name);
    seen.add(name);
    if (arg === '--history') options.history = true;
    else if (arg === '--read') options.read = true;
    else if (arg === '--compact') options.compact = true;
    else if (arg === '--literal') options.literal = true;
    else if (arg.startsWith('--path=')) options.path = arg.slice(7);
    else if (arg.startsWith('--limit=')) options.limit = Number(arg.slice(8));
    else if (arg.startsWith('--max-bytes='))
      options.maxBytes = Number(arg.slice(12));
    else throw new Error('Unknown option: ' + arg);
  }
  try {
    const result = findDocuments(options);
    process.stdout.write(result.text);
    return result;
  } catch (error) {
    error.outputBudget = options.maxBytes;
    throw error;
  }
}

if (isDirectExecution(import.meta.url)) {
  try {
    findDocMain();
  } catch (error) {
    const requestedBudget = Number(
      process.argv
        .slice(2)
        .find((arg) => arg.startsWith('--max-bytes='))
        ?.slice(12),
    );
    process.stderr.write(
      formatDocumentError(error, error.outputBudget ?? requestedBudget),
    );
    process.exitCode = 1;
  }
}
