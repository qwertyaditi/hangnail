import { describe, expect, it } from 'vitest';
import { isUnknownPath } from './NotFound';

describe('isUnknownPath', () => {
  it('treats the root as known', () => {
    expect(isUnknownPath('/')).toBe(false);
    expect(isUnknownPath('')).toBe(false);
  });

  it('treats a trailing-slash root as known', () => {
    expect(isUnknownPath('///')).toBe(false);
  });

  it('treats the index document as known', () => {
    expect(isUnknownPath('/index.html')).toBe(false);
  });

  it('treats a deeper path as unknown', () => {
    expect(isUnknownPath('/rail')).toBe(true);
    expect(isUnknownPath('/some/where')).toBe(true);
  });
});
