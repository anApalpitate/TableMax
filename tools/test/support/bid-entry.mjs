import assert from 'node:assert/strict';

// An invalid amount must never silently turn into a legal offer on blur.
// Compare revisions and submission counts as well as the disabled state.
export async function checkBidEntry(client, field, confirm) {
  const before = client.checkpoint();
  const initial = await field.inputValue();
  for (const value of ['', '1.5', '9999']) {
    await field.fill(value);
    await field.press('Enter');
    await field.blur();
    assert.equal(await field.inputValue(), value);
    assert.equal(await field.getAttribute('aria-invalid'), 'true');
    assert(await confirm.isDisabled());
    assert(
      await field.evaluate((el) => {
        const info = el.ownerDocument.getElementById(
          el.getAttribute('aria-describedby'),
        );
        if (!info || !/整数/.test(info.textContent)) return false;
        const b = info.getBoundingClientRect();
        return (
          b.width > 0 &&
          b.height > 0 &&
          b.top >= 0 &&
          b.bottom <= innerHeight + 1 &&
          b.left >= -1 &&
          b.right <= innerWidth + 1 &&
          info.scrollWidth <= info.clientWidth + 1
        );
      }),
      'Visible correction and allowed interval',
    );
    assert.deepEqual(client.checkpoint(), before);
  }
  await field.fill(initial);
  assert.deepEqual(client.checkpoint(), before);
}
