/** WebP VP8X flags: bit 1 denotes an animated image.
 * Detection uses only the RIFF header; callers can request a short range.
 */
export function isAnimatedWebp(data: ArrayBuffer | Uint8Array): boolean {
  const bytes = data instanceof Uint8Array ? data : new Uint8Array(data);
  const ascii = (index: number, value: string): boolean => {
    for (let i = 0; i < value.length; i++) {
      if (bytes[index + i] !== value.charCodeAt(i)) return false;
    }
    return true;
  };
  return bytes.length>=21 &&
    ascii(0,'RIFF') && ascii(8,'WEBP') && ascii(12,'VP8X') &&
    (bytes[20] & 0x02)!==0;
}
