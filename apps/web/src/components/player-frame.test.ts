import { describe, expect, it } from 'vitest';
import { isPhonePlayer, phoneIsLandscape } from './player-frame';

describe('device and orientation detection', () => {
  it('confirms phones without classifying tablets or touch desktops as phones', () => {
    expect(isPhonePlayer({ userAgent: 'iPhone Mobile Safari' })).toBe(true);
    expect(isPhonePlayer({ userAgent: 'Android 14 Mobile Chrome' })).toBe(true);
    expect(isPhonePlayer({ userAgent: 'Android 14 Chrome' })).toBe(false);
    expect(isPhonePlayer({ userAgent: 'iPad Mobile Safari' })).toBe(false);
    expect(isPhonePlayer({ userAgent: 'Windows NT 10.0' })).toBe(false);
    expect(isPhonePlayer({ userAgent: 'Macintosh Safari' })).toBe(false);
    expect(isPhonePlayer({ userAgent: 'unknown' })).toBe(false);
  });
  it('recovers from stale webview orientation without mistaking the keyboard for rotation', () => {
    const landscape = { width: 844, height: 390, editing: false };
    expect(phoneIsLandscape('portrait-primary', 390, 844, landscape)).toBe(
      true,
    );
    expect(
      phoneIsLandscape('landscape-primary', 844, 390, {
        width: 390,
        height: 844,
        editing: false,
      }),
    ).toBe(false);
    expect(
      phoneIsLandscape('portrait-primary', 390, 844, {
        width: 390,
        height: 280,
        editing: true,
      }),
    ).toBe(false);
    expect(
      phoneIsLandscape('portrait-primary', 390, 844, {
        ...landscape,
        editing: true,
      }),
    ).toBe(true);
  });
  it('uses physical orientation independently of keyboard-reduced visible height', () => {
    expect(phoneIsLandscape('portrait-primary', 390, 280)).toBe(false);
    expect(phoneIsLandscape('landscape-primary', 844, 390)).toBe(true);
    expect(phoneIsLandscape('landscape-secondary', 844, 390)).toBe(true);
    expect(phoneIsLandscape(undefined, 390, 844)).toBe(false);
    expect(phoneIsLandscape(undefined, 844, 390)).toBe(true);
  });
});
