import { describe, expect, it } from 'vitest';
import { crc16, promptPayWithAmount, validThaiQr } from '../src/services/promptpay.js';
import { VIP_PAYMENT_QR } from '../src/services/vip.js';

describe('PromptPay Thai QR', () => {
  it('the configured VIP payload is a valid static Thai QR', () => {
    expect(validThaiQr(VIP_PAYMENT_QR)).toBe(true);
    expect(VIP_PAYMENT_QR).toContain('010211');
    expect(crc16('123456789')).toBe('29B1'); // CRC-16/CCITT-FALSE check value
  });
  it('adds the amount, switches to dynamic and keeps the PromptPay target', () => {
    const q = promptPayWithAmount(VIP_PAYMENT_QR, 39);
    expect(validThaiQr(q)).toBe(true);
    expect(q).toContain('010212');
    expect(q).toContain('540539.00');
    expect(q).toContain('29390016A000000677010111031500499904486592');
    expect(q.indexOf('5303764')).toBeLessThan(q.indexOf('540539.00'));
    expect(q.indexOf('540539.00')).toBeLessThan(q.indexOf('5802TH'));
    expect(promptPayWithAmount(q, 49)).toContain('540549.00');
  });
  it('rejects broken payloads and amounts', () => {
    expect(() => promptPayWithAmount('test', 39)).toThrow();
    expect(() => promptPayWithAmount(VIP_PAYMENT_QR, 0)).toThrow();
  });
});
