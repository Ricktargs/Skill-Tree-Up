import { describe, expect, it } from 'vitest';
import { isUnsafeUrl } from './html.js';

describe('endereços que rodam código', () => {
  it('recusa, mesmo disfarçado', () => {
    ['javascript:alert(1)', ' JavaScript:alert(1)', 'java\nscript:x', 'java\tscript:x', '\u0001javascript:x', 'java\u200bscript:x', '\ufeffjavascript:x', 'vbscript:x', 'data:text/html,<script>', 'data:,x'].forEach((u) => expect(isUnsafeUrl(u), JSON.stringify(u)).toBe(true));
  });
  it('deixa os normais', () => {
    ['https://a.com/javascript:x', 'mailto:a@b.c', '#x', '', null, 'obsidian://open', 'orbe-lsimg:abc', 'data:image/png;base64,AA', 'blob:http://x/1'].forEach((u) => expect(isUnsafeUrl(u), String(u)).toBe(false));
  });
});
