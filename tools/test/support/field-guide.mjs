import assert from 'node:assert/strict';

export async function checkFieldGuide(guide, game) {
  const article = guide.locator('article');
  const images = article.locator('section img');
  await images.first().waitFor();
  const count = await images.evaluateAll(async (items) => {
    await Promise.all(items.map((image) => image.decode()));
    return items.length;
  });
  const pilot = game === 'modern-art' || game === 'pokemon-encounters';
  if (!pilot) {
    assert.equal(count, 2);
    assert.equal(
      await article.locator('section').count(),
      game === 'power-grid' ? 6 : 5,
    );
    const keys = await article
      .locator('[data-rule-object]')
      .evaluateAll((items) => items.map((item) => item.dataset.ruleObject));
    assert(
      new Set(keys).size >= 3 &&
        keys.every((key) => key.startsWith(game + ':')),
      game,
    );
    assert.equal(
      await article.locator('table').count(),
      { avalon: 2, manila: 1, ra: 1, 'power-grid': 3 }[game] ?? 0,
    );
  }

  const chapters = guide.locator('.tm-index button');
  assert.equal(await chapters.last().textContent(), 'Q&A');
  assert((await article.locator('section:last-of-type p strong').count()) >= 3);
  const headings = await article.locator('h3,h4').allTextContents();
  for (const heading of [...headings, ...(await chapters.allTextContents())]) {
    assert(
      !/[，。！？；：?!]/u.test(heading),
      'Use a phrase for the heading: ' + heading,
    );
  }
  assert(
    !((await guide.textContent()) ?? '').includes('\u00b7'),
    'Unexpected middle dot in the rulebook',
  );
  for (const tag of ['dfn', 'b', 'em', 'mark']) {
    const sample = article.locator(tag).first();
    assert(await sample.count(), game + ' missing inline style: ' + tag);
    assert(
      await sample.evaluate((el) => {
        const css = getComputedStyle(el);
        if (el.tagName === 'DFN')
          return (
            css.textDecorationStyle === 'dotted' &&
            css.textDecorationLine.includes('underline')
          );
        if (el.tagName === 'B') return css.backgroundImage.includes('gradient');
        return css.backgroundColor !== 'rgba(0, 0, 0, 0)';
      }),
      game + ' inline style: ' + tag,
    );
  }
  const sections = article.locator('section');
  assert.equal(await chapters.count(), await sections.count());
  assert((await article.locator('ol li').count()) >= 2);
  assert((await article.locator('section:not(:has(img))').count()) > 0);
  assert.equal(
    await article.locator('section:not(:has(img)) .tm-figure').count(),
    0,
  );
  for (const type of ['note', 'special'])
    assert(await article.locator('[data-rule-block=' + type + ']').count());
  const examples = await article
    .locator('.tm-figure img')
    .evaluateAll((items) =>
      items.map((image) => ({
        src: image.currentSrc,
        alt: image.alt,
        caption: image.closest('button')?.textContent.trim(),
      })),
    );
  assert.equal(
    new Set(examples.map((image) => image.src)).size,
    game === 'modern-art' ? 3 : 2,
  );
  assert(examples.every((image) => image.alt && image.caption));
  for (let i = 0; i < (await chapters.count()); i++) {
    await chapters.nth(i).click();
    const section = sections.nth(i);
    await section.waitFor({ state: 'visible' });
    assert.equal(await article.locator('section:visible').count(), 1);
    assert(
      await article.evaluate(
        (el) => el.scrollWidth <= el.clientWidth + 1 && el.scrollTop === 0,
      ),
    );
    if (game === 'pokemon-encounters' && i === 2) {
      const figures = section.locator('button[data-guide-image]');
      assert.deepEqual(
        (
          await figures.evaluateAll((els) =>
            els.map((el) => el.dataset.guideImage),
          )
        ).sort(),
        [
          'special-charizard',
          'special-ditto',
          'special-mew',
          'special-snorlax',
          'special-team-rocket',
          'special-zapdos',
        ],
      );
      for (const figure of await figures.all()) {
        const id = await figure.getAttribute('data-guide-image');
        assert.equal(
          await figure.locator('img').getAttribute('data-portrait'),
          id,
        );
        await figure.click();
        const zoom = guide.locator('.tm-enlarged[open]');
        await zoom.waitFor();
        assert.equal(
          await zoom.locator('img').getAttribute('data-portrait'),
          id,
        );
        await zoom.getByRole('button', { name: '关闭大图' }).click();
        await zoom.waitFor({ state: 'detached' });
        assert(await figure.evaluate((el) => document.activeElement === el));
      }
    }
    const photo = section.locator('.tm-figure');
    if (await photo.count()) {
      const obscured = await photo.evaluate(
        (button) =>
          button.querySelector('img').getBoundingClientRect().bottom >
          button.querySelector('svg').getBoundingClientRect().top + 1,
      );
      assert(!obscured, 'Enlarge control covers the example');
      await photo.click();
      const zoom = guide.locator('.tm-enlarged[open]');
      await zoom.waitFor();
      assert.equal(
        await zoom.locator('img').getAttribute('src'),
        await photo.locator('img').getAttribute('src'),
      );
      await zoom.getByRole('button', { name: '关闭大图' }).click();
      await zoom.waitFor({ state: 'detached' });
    }
  }
  const body = await article.textContent();
  if (game === 'modern-art') {
    assert(!body.includes('千元'));
    assert.equal(await article.locator('h4 .ma-kind svg').count(), 5);
    assert((await article.locator('.ma-cash .ma-notes').count()) > 0);
    assert(body.includes('双重拍卖补充说明'));
  } else if (pilot) assert(!body.includes('顺时针'));
  if (game === 'modern-art') {
    for (const name of [
      '公开拍卖',
      '顺序拍卖',
      '暗标拍卖',
      '一口价',
      '双重拍卖',
    ])
      assert(body.includes(name), name);
    assert(
      body.includes('Rafael 16') &&
        body.includes('Ramon') &&
        body.includes('40'),
    );
  } else if (pilot) {
    assert(body.includes('44 分') && body.includes('27 分'));
    assert(body.includes('皮卡丘面') && body.includes('喷火龙'));
  }
  await chapters.first().click();
}
