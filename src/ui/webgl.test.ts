import { describe, expect, it } from 'vitest';
import { hasWebGLContext, type WebGLProbeCanvas } from './webgl';

/** Build a fake canvas whose getContext returns `value` for any context id. */
function fakeCanvas(value: unknown): WebGLProbeCanvas {
  return { getContext: () => value };
}

describe('hasWebGLContext', () => {
  it('is true when a webgl context is returned', () => {
    expect(hasWebGLContext(() => fakeCanvas({}))).toBe(true);
  });

  it('is false when getContext returns null for every id', () => {
    expect(hasWebGLContext(() => fakeCanvas(null))).toBe(false);
  });

  it('is false when the factory returns null (no canvas)', () => {
    expect(hasWebGLContext(() => null)).toBe(false);
  });

  it('is false when the factory throws (WebGL blocked)', () => {
    expect(
      hasWebGLContext(() => {
        throw new Error('blocked');
      }),
    ).toBe(false);
  });

  it('is false when getContext throws', () => {
    expect(
      hasWebGLContext(() => ({
        getContext: () => {
          throw new Error('blocked');
        },
      })),
    ).toBe(false);
  });

  it('falls back from webgl2 to webgl to experimental-webgl', () => {
    const canvas: WebGLProbeCanvas = {
      getContext: (id) => (id === 'experimental-webgl' ? {} : null),
    };
    expect(hasWebGLContext(() => canvas)).toBe(true);
  });
});
