import { describe, expect, it } from 'vitest';
import { parseSfftPacket } from '@/engine/SdrppBridgeClient';

describe('studio_bridge SFFT binary packet parser', () => {
  it('parses a valid SFFT little-endian frame accurately', () => {
    const bins = [ -105.5, -92.25, -45.0, -98.75 ];
    const buf = new ArrayBuffer(32 + bins.length * 4);
    const view = new DataView(buf);

    view.setUint8(0, 'S'.charCodeAt(0));
    view.setUint8(1, 'F'.charCodeAt(0));
    view.setUint8(2, 'F'.charCodeAt(0));
    view.setUint8(3, 'T'.charCodeAt(0));
    view.setUint32(4, bins.length, true);
    view.setFloat64(8, 145_800_000, true);
    view.setFloat64(16, 2_048_000, true);
    view.setFloat32(24, -120, true);
    view.setFloat32(28, 0, true);
    bins.forEach((v, i) => view.setFloat32(32 + i * 4, v, true));

    const parsed = parseSfftPacket(buf);
    expect(parsed).not.toBeNull();
    expect(parsed?.centerFreqHz).toBe(145_800_000);
    expect(parsed?.sampleRateHz).toBe(2_048_000);
    expect(parsed?.minDb).toBe(-120);
    expect(parsed?.maxDb).toBe(0);
    expect(Array.from(parsed?.bins ?? [])).toEqual(bins);
  });

  it('rejects invalid or truncated SFFT packets', () => {
    expect(parseSfftPacket(new ArrayBuffer(12))).toBeNull();

    const badMagic = new ArrayBuffer(40);
    expect(parseSfftPacket(badMagic)).toBeNull();
  });
});
