import { describe, expect, it } from 'vitest';
import { parseReceipt } from '../src/services/receiptParse.js';

describe('parseReceipt', () => {
  it('reads name, qty and price; skips totals/vat/cash lines', () => {
    const text = `ร้านส้มตำป้าแดง\nโต๊ะ 5\nส้มตำไทย 2 120.00\n1 x ไก่ย่าง 150\nข้าวเหนียว x3 30.00\nCoke 1,250.50\nรวม 400.00\nVAT 7% 28.00\nเงินสด 500\nทอน 72`;
    expect(parseReceipt(text)).toEqual([
      { name: 'ส้มตำไทย', qty: 2, price: 120 },
      { name: 'ไก่ย่าง', qty: 1, price: 150 },
      { name: 'ข้าวเหนียว', qty: 3, price: 30 },
      { name: 'Coke', qty: 1, price: 1250.5 },
    ]);
  });
  it('ignores noise lines without a name or price', () => {
    expect(parseReceipt('12345\n----\n@@ 30\nน้ำเปล่า')).toEqual([]);
  });
});
