import assert from 'node:assert/strict';

export async function checkFieldGuide(guide, game) {
  const article = guide.locator('article');
  const images = article.locator('section img');
  await images.first().waitFor();
  const count = await images.evaluateAll(async (items) => {
    await Promise.all(items.map((image) => image.decode()));
    return items.length;
  });
  if (game !== 'modern-art' && game !== 'pokemon-encounters') {
    assert(count >= 3);
    return;
  }

  const chapters = guide.locator('.tm-index button');
  const sections = article.locator('section');
  assert.equal(await chapters.count(), await sections.count());
  assert((await article.locator('ol li').count()) >= 2);
  assert((await article.locator('section:not(:has(img))').count()) > 0);
  assert.equal(
    await article.locator('section:not(:has(img)) .tm-figure').count(),
    0,
  );
  const examples = await images.evaluateAll((items) =>
    items.map((image) => ({
      src: image.currentSrc,
      alt: image.alt,
      caption: image.closest('button')?.textContent.trim(),
    })),
  );
  assert.equal(new Set(examples.map((image) => image.src)).size, 3);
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
  } else {
    assert(body.includes('44 分') && body.includes('27 分'));
    assert(body.includes('皮卡丘面') && body.includes('喷火龙'));
  }
  await chapters.first().click();
}
