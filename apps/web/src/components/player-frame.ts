/** A narrow window or a touch screen alone does not identify a phone. */
export function isPhonePlayer(device: {
  userAgent: string;
  userAgentData?: { mobile: boolean };
}): boolean {
  if (/iPad|Tablet/i.test(device.userAgent)) return false;
  return (
    /iPhone|iPod|Android.*Mobile/i.test(device.userAgent) ||
    device.userAgentData?.mobile === true
  );
}

// Embedded browsers may keep reporting the launch orientation. Use the
// layout viewport for rotation, except for a keyboard-only height change.
export function phoneIsLandscape(
  type: string | undefined,
  width: number,
  height: number,
  viewport?: { width: number; height: number; editing: boolean },
): boolean {
  if (viewport && viewport.width > 0 && viewport.height > 0) {
    if (viewport.width <= viewport.height) return false;
    if (!viewport.editing || viewport.width > Math.min(width, height))
      return true;
  }
  if (type?.startsWith('portrait')) return false;
  if (type?.startsWith('landscape')) return true;
  return width > height;
}
