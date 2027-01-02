// node tools/author/rule-editor/build.mjs <new-output.html>
import { build } from 'vite';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { createHash } from 'node:crypto';

const here = dirname(fileURLToPath(import.meta.url));
const web = resolve(here, '../../../apps/web');
const { renderToStaticMarkup } = createRequire(resolve(web, 'package.json'))(
  'react-dom/server',
);
const read = (name) => readFileSync(resolve(here, name), 'utf8');
async function bundle(name, format) {
  const { output } = await build({
    configFile: false,
    publicDir: false,
    logLevel: 'error',
    resolve: {
      alias: {
        react: resolve(web, 'node_modules/react'),
        'react-dom': resolve(web, 'node_modules/react-dom'),
      },
    },
    build: {
      write: false,
      cssCodeSplit: false,
      assetsInlineLimit: Number.MAX_SAFE_INTEGER,
      rolldownOptions: {
        preserveEntrySignatures: 'strict',
        input: resolve(here, name + '.jsx'),
        output: { format, name: 'RulePreview' },
      },
    },
  });
  const pieces = output.filter((x) => x.type === 'chunk');
  if (
    pieces.length !== 1 ||
    output.some((x) => x.type === 'asset' && !x.fileName.endsWith('.css'))
  )
    throw Error('Editor must be self-contained');
  return {
    code: pieces[0].code,
    css: output.find((x) => x.fileName.endsWith('.css'))?.source,
  };
}

const target = process.argv[2];
if (!target?.endsWith('.html')) throw Error('Specify a new HTML output path');
const catalog = await bundle('catalog', 'es');
const { guides, entities, games } = await import(
  'data:text/javascript;base64,' + Buffer.from(catalog.code).toString('base64')
);
const preview = await bundle('preview', 'iife');
const render = (node) =>
  renderToStaticMarkup(node).replace(/<link rel="preload"[^>]*>/g, '');
const objects = Object.fromEntries(
  entities.map(([key, label, element]) => [
    key,
    { label, html: render(element) },
  ]),
);
const photos = {},
  pictures = {};
const base = guides.map((pages, g) =>
  pages.map((p, i) => {
    const key = g + '-' + i;
    if (p.figure) photos[key] = p.figure;
    for (const [id, pic] of Object.entries(p.pictures ?? {}))
      pictures[id] = { title: pic.title, content: render(pic.content) };
    return {
      label: p.label,
      title: p.title,
      lead: render(p.lead),
      caption: p.figure?.caption ?? '',
      body: render(p.body),
    };
  }),
);
const id =
  'editor2-' +
  createHash('sha256').update(JSON.stringify(base)).digest('hex').slice(0, 12);
// Optional review notes belong only to this standalone draft, never to game data.
function importChapterNotes(file) {
  const saved = structuredClone(base);
  const raw = readFileSync(file, 'utf8');
  // Never evaluate imported HTML or replace approved game text and artwork.
  if (/\.html?$/i.test(file)) {
    const payload = raw.match(
      /<script type="application\/json" id="data">([^<]+)<\/script>/,
    );
    if (!payload) throw Error('Missing editor data');
    const source = JSON.parse(payload[1]);
    source.saved.forEach((chapters, i) => {
      const game = games.findIndex((g) => g.id === source.games[i].id);
      if (game < 0 || chapters.length > saved[game].length)
        throw Error('Unknown game or chapter');
      chapters.forEach((page, j) => {
        if (!page.notes?.length) return;
        saved[game][j].notes = page.notes.map((n) => {
          if (typeof n.id !== 'string' || typeof n.text !== 'string')
            throw Error('Invalid note');
          const note = { id: n.id, text: n.text, done: !!n.done };
          if (n.quote) {
            if (
              !['title', 'lead', 'caption', 'body'].includes(n.field) ||
              !['quote', 'left', 'right'].every((k) => typeof n[k] === 'string')
            )
              throw Error('Invalid reference');
            Object.assign(note, {
              field: n.field,
              quote: n.quote,
              left: n.left,
              right: n.right,
              start: n.start,
            });
          }
          return note;
        });
      });
    });
    return saved;
  }
  let game = -1,
    chapter = -1;
  for (const chunk of raw.replaceAll('\r\n', '\n').split(/^(?=#{1,3} )/m)) {
    if (chunk.startsWith('# ')) {
      const title = chunk.split('\n')[0].slice(2).trim();
      game = games.findIndex((entry) => entry.name === title);
      chapter = -1;
    } else if (chunk.startsWith('## ')) chapter++;
    else if (chunk.startsWith('### 批注')) {
      const page = saved[game]?.[chapter];
      if (!page) throw Error('Unrecognized chapter for review notes');
      for (const match of chunk.matchAll(
        /^\*\*([0-9]+)\s+(已解决|待处理)\s+章节备注\*\*\s*\n((?:>[^\n]*(?:\n|$))+)/gm,
      )) {
        (page.notes ??= []).push({
          id: 'review-' + game + '-' + chapter + '-' + match[1],
          text: match[3].trim().replace(/^> ?/gm, ''),
          done: match[2] === '已解决',
        });
      }
    }
  }
  return saved;
}
const saved = process.argv[3] ? importChapterNotes(process.argv[3]) : undefined;
const json = JSON.stringify({
  id,
  base,
  games,
  photos,
  objects,
  pictures,
  saved,
}).replaceAll('<', '\\u003c');
const script = (s) => s.replace(/<\/script/gi, '<\\/script');
const html = read('template.html')
  .replace('/*READER*/', () => preview.css)
  .replace('/*EDITOR*/', () => read('editor.css'))
  .replace('/*PREVIEW*/', () => script(preview.code))
  .replace('/*LOGIC*/', () => script(read('editor.js')))
  .replace('EDITOR_DATA', () => json);
mkdirSync(dirname(resolve(target)), { recursive: true });
writeFileSync(target, html, { flag: 'wx' });
console.log(target, Buffer.byteLength(html), 'bytes');
