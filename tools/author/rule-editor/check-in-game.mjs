import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// Read only the manuscript. Never run a supplied HTML file or mount its DOM.
export async function checkInGame(guide, game, file) {
  const json = readFileSync(file, 'utf8').match(
    /<script type="application\/json" id="data">([^<]+)<\/script>/,
  );
  assert(json, 'Expected an editor HTML file');
  const { games, saved, base } = JSON.parse(json[1]);
  const pages = (saved ?? base)[games.findIndex((g) => g.id === game)];
  assert(pages?.length, 'Missing chapters for ' + game);
  const sections = guide.locator('article section');
  assert.equal(await sections.count(), pages.length);
  assert.deepEqual(
    await guide.locator('.tm-index button').allTextContents(),
    pages.map((page) => page.label),
    game + ' chapter labels',
  );
  for (const [index, { title, caption, lead, body }] of pages.entries()) {
    const different = await sections.nth(index).evaluate(
      (section, draft) => {
        // The editor stores object IDs. Games render the badge or card artwork.
        function content(root) {
          const walk = (node) => {
            if (node.nodeType === 3) return node.textContent;
            const { ruleObject, guideImage, ruleBlock, powerId } = node.dataset;
            if (guideImage) return ['image', guideImage];
            if (ruleObject) return ['object', ruleObject, node.textContent];
            return [node.localName, ruleBlock, powerId, children(node)];
          };
          const children = (el) =>
            Array.from(el.childNodes)
              .filter((n) => n.nodeType === 1 || n.nodeType === 3)
              .map(walk);
          // The editor reattaches the zero-size portrait filter outside the text.
          root
            .querySelector('svg[aria-hidden="true"] > defs > #pk-guide-matte')
            ?.closest('svg')
            ?.remove();
          // A keyed React list can wrap a token in an unstyled span.
          for (const span of root.querySelectorAll(
            'span:has(> [data-rule-object])',
          ))
            if (!span.attributes.length) span.replaceWith(...span.childNodes);
          root.normalize();
          return JSON.stringify(children(root));
        }
        function expected(html) {
          const template = document.createElement('template');
          template.innerHTML = html || '';
          return content(template.content);
        }
        const copy = section.cloneNode(true);
        const heading = copy.querySelector('h3');
        heading.querySelector('[aria-hidden]')?.remove();
        if (heading.textContent !== draft.title) return 'title';
        const figure = copy.querySelector('.tm-figure');
        if (
          (figure?.querySelector('span')?.textContent ?? '') !== draft.caption
        )
          return 'caption';
        const intro = copy.querySelector('.tm-lead');
        if (
          content(intro ?? document.createDocumentFragment()) !==
          expected(draft.lead)
        )
          return 'lead';
        heading.remove();
        figure?.remove();
        intro?.remove();
        return content(copy) === expected(draft.body) ? null : 'body';
      },
      { title, caption, lead, body },
    );
    assert.equal(
      different,
      null,
      game + ' chapter ' + (index + 1) + ' ' + different,
    );
  }
}
