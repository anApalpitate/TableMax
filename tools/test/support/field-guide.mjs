import assert from 'node:assert/strict';

export async function checkFieldGuide(guide, game) {
  const images = guide.locator('article section img');
  await images.first().waitFor();
  const count = await images.evaluateAll(async (items) => {
    await Promise.all(items.map((image) => image.decode()));
    return items.length;
  });
  if (game !== 'modern-art' && game !== 'pokemon-encounters') {
    assert(count >= 3);
    return;
  }

  // A worked example or a decision tree is accessible text, not a bitmap.
  const article = guide.locator('article');
  assert((await article.locator('ol li').count()) >= 2);
  assert((await article.locator('section:not(:has(img))').count()) > 0);
  assert.equal(
    await article.locator('section:not(:has(img)) .tm-figure').count(),
    0,
  );
  assert((await article.locator('aside').count()) > 0);
  assert(await article.evaluate((el) => el.scrollWidth <= el.clientWidth + 1));
  if (game === 'modern-art') {
    const titles = await guide.locator('.tm-index button').allTextContents();
    for (const name of [
      '公开拍卖',
      '顺序拍卖',
      '暗标拍卖',
      '一口价',
      '双重拍卖',
    ])
      assert(titles.includes(name), name);
    assert((await article.locator('dl dd').count()) >= 3);
  } else {
    const example = article.locator('aside table').first();
    assert.equal(await example.locator('tr').count(), 2);
    assert.equal(await example.locator('td').count(), 6);
  }
}
