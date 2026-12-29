import { describe, expect, it } from 'vitest';
import { validateUsername } from './validation';

describe('validateUsername', () => {
  it('accepts simple names and trims spaces', () => {
    expect(validateUsername('  Aten_01 ')).toEqual({ ok: true, value: 'Aten_01' });
  });
  it('rejects short, long, and symbol-containing names', () => {
    expect(validateUsername('ab').ok).toBe(false);
    expect(validateUsername('a'.repeat(17)).ok).toBe(false);
    expect(validateUsername('ikan<script>').ok).toBe(false);
    expect(validateUsername('nama spasi').ok).toBe(false);
  });
});
