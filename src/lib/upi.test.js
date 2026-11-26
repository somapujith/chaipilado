import { describe, it, expect } from 'vitest';
import { validateVpa, buildUpiUri, normalizeAmount, formatINR, maskVpa } from './upi.js';

describe('validateVpa', () => {
  it('accepts common UPI IDs', () => {
    for (const v of ['asha@okaxis', 'rahul.k-99@ybl', '9876543210@paytm', 'a_b@oksbi']) {
      expect(validateVpa(v).valid, v).toBe(true);
    }
  });
  it('rejects bad IDs', () => {
    for (const v of ['', 'nohandle', 'a@', '@ybl', 'a b@ybl', 'a@@ybl', 'x@1bank', 'a@b']) {
      expect(validateVpa(v).valid, v).toBe(false);
    }
  });
  it('flags unknown PSP handles as unrecognised but valid', () => {
    const r = validateVpa('me@newbank');
    expect(r.valid).toBe(true);
    expect(r.known).toBe(false);
  });
});

describe('buildUpiUri', () => {
  it('builds a spec-shaped URI with %20 for spaces', () => {
    const u = buildUpiUri({ pa: 'asha@okaxis', pn: 'Asha Rao', am: 30, tn: 'A chai for you' });
    expect(u).toBe('upi://pay?pa=asha%40okaxis&pn=Asha%20Rao&am=30&cu=INR&tn=A%20chai%20for%20you');
  });
  it('omits amount when not given and throws for bad VPA', () => {
    expect(buildUpiUri({ pa: 'a1@ybl' })).toBe('upi://pay?pa=a1%40ybl&cu=INR');
    expect(() => buildUpiUri({ pa: 'bad' })).toThrow();
  });
});

describe('amounts', () => {
  it('normalises', () => {
    expect(normalizeAmount(30)).toBe('30');
    expect(normalizeAmount('30.50')).toBe('30.50');
    expect(normalizeAmount('30.00')).toBe('30');
    expect(normalizeAmount('')).toBe('');
    expect(() => normalizeAmount(0)).toThrow(RangeError);
    expect(() => normalizeAmount(100001)).toThrow(RangeError);
  });
  it('formats INR', () => {
    expect(formatINR(1234567)).toBe('₹12,34,567');
    expect(maskVpa('asha@okaxis')).toBe('as••@okaxis');
  });
});
