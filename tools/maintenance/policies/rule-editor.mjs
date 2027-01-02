import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { hash, safe } from '../task-outputs.mjs';

// Only pristine, self-contained build.mjs outputs. User exports get a fresh
// id, game and chapter, and must never qualify as disposable build copies.
function editorData(html) {
  assert(html.includes("default-src 'none'; img-src data:; font-src data:;"));
  const match = html.match(
    /<script type="application\/json" id="data">([^<]+)<\/script>/,
  );
  assert(match, 'Missing offline rule editor data');
  const data = JSON.parse(match[1]);
  const { base, id, saved, photos, objects, pictures, games, ...unknown } =
    data;
  assert.deepEqual(unknown, {});
  assert.equal(id, 'editor2-' + hash(JSON.stringify(base)).slice(0, 12));
  if (games === undefined) {
    assert(base.length === 2 && base.every((book) => book.length === 4));
  } else {
    assert.deepEqual(
      games.map((game) => game.id),
      [
        'pokemon-encounters',
        'modern-art',
        'rummikub',
        'uno',
        'avalon',
        'manila',
        'ra',
        'power-grid',
      ],
    );
    assert.equal(base.length, games.length);
    const shape = base.map((book) => book.length).join(',');
    assert(
      ['4,4,4,4,4,4,4,5', '4,5,5,5,5,5,5,6'].includes(shape),
      'Unexpected editor chapter counts',
    );
  }
  if (saved) {
    assert.deepEqual(
      saved.map((book) =>
        book.map((page) => {
          const copy = { ...page };
          delete copy.notes;
          return copy;
        }),
      ),
      base,
      'Edited chapter in test output',
    );
  }
  return {
    games,
    photos,
    objects,
    pictures,
    notes: saved?.map((book) => book.map((page) => page.notes)),
  };
}

export function verifiedEditorCopies(root, task, entries, pins) {
  const result = new Set();
  for (const entry of entries) {
    const proof = entry.details?.verifiedRuleEditor;
    if (!proof || entry.kind !== 'scratch') continue;
    const folder = task.output + '/delivery/';
    assert(
      proof.path.startsWith(folder) &&
        /^[\w-]+\.html$/.test(proof.path.slice(folder.length)),
    );
    const bytes = readFileSync(safe(root, proof.path));
    assert.equal(hash(bytes), proof.sha256, 'Verified editor changed');
    const final = editorData(bytes.toString());
    for (const file of entry.files) {
      const prefix = task.work + '/scratch/';
      assert(
        file.path.startsWith(prefix) &&
          /^[\w-]+\.html$/.test(file.path.slice(prefix.length)),
      );
      assert(!pins.has(file.path));
      assert(
        entries.some(
          (other) =>
            other.kind === 'scratch' &&
            !other.details?.verifiedRuleEditor &&
            other.files.some(
              (f) => f.path === file.path && f.sha256 === file.sha256,
            ),
        ),
        'Unregistered editor copy',
      );
      const draft = editorData(readFileSync(safe(root, file.path), 'utf8'));
      if (draft.notes)
        assert.deepEqual(draft.notes, final.notes, 'Review notes differ');
      for (const key of ['games', 'photos', 'objects', 'pictures'])
        assert.deepEqual(draft[key], final[key], 'Different editor assets');
      result.add(file.path);
    }
  }
  return result;
}
