// @vitest-environment jsdom
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { CategoryRegistry, StaticRepository, type CategoryDefinition, type Entry } from '@core';
import { appCategories } from '@core/categories/index';
import { App } from './app/App';
import { createAppData } from './app/createAppData';

beforeEach(() => { window.location.hash = ''; });
afterEach(cleanup);

const home = () => screen.getByRole('region', { name: 'เลือกหมวดหมู่' });
const cardLinks = () => within(home()).getAllByRole('link');
const count = () => screen.getByText(/รายการ/, { selector: 'p' }).textContent;
const filters = () => screen.getByRole('complementary', { name: 'ตัวกรอง' });

describe('App shell & category registry', () => {
  it('home shows one card per registry category; clicking opens it; back returns home', async () => {
    const u = userEvent.setup();
    render(<App data={createAppData()} />);
    expect(cardLinks().map((t) => t.textContent)).toEqual(appCategories.map((c) => `${c.icon}${c.label}`));
    await u.click(cardLinks()[1]!);
    expect(screen.getByRole('heading', { level: 1 }).textContent).toContain(appCategories[1]!.label);
    expect(window.location.hash).toBe(`#/${appCategories[1]!.id}`);
    await u.click(screen.getByRole('button', { name: 'หมวดหมู่ทั้งหมด' }));
    expect(cardLinks()).toHaveLength(appCategories.length);
    expect(window.location.hash).toBe('#/');
  });

  it('header search filters categories by partial text; Enter opens a single match; no-match state', async () => {
    const u = userEvent.setup();
    render(<App data={createAppData()} />);
    const search = screen.getByRole('searchbox', { name: 'ค้นหาหมวดหมู่' });
    await u.type(search, 'หนัง');
    expect(cardLinks().map((a) => a.textContent)).toEqual(['🎬ดูหนังอะไรดี']);
    await u.clear(search); await u.type(search, 'xyz');
    expect(screen.getByText('ไม่พบหมวดหมู่ “xyz”')).toBeTruthy();
    await u.click(screen.getByRole('button', { name: 'ดูทั้งหมด' }));
    expect(cardLinks()).toHaveLength(appCategories.length);
    await u.type(search, 'แบด{Enter}');
    expect(window.location.hash).toBe('#/badminton');
    expect(screen.getByRole('heading', { level: 1 }).textContent).toContain('ไม้แบดมินตัน');
    await u.type(screen.getByRole('searchbox', { name: 'ค้นหาหมวดหมู่' }), 'สุ่ม'); // typing on a category page goes home
    expect(cardLinks().map((a) => a.textContent)).toEqual(['🎲สุ่มตัวเลข']);
  });

  it('a new category added only via registry is rendered (nav, filters, cards)', async () => {
    const u = userEvent.setup();
    const plant: CategoryDefinition = {
      id: 'plant', label: 'ต้นไม้', icon: '🌱', description: 'หมวดทดสอบ',
      fields: [
        { key: 'name', label: 'ชื่อ', type: 'string', required: true },
        { key: 'light', label: 'แสง', type: 'enum', options: ['low', 'high'], optionLabels: { low: 'แสงน้อย', high: 'แสงมาก' } },
      ],
      filters: [{ id: 'light', label: 'ความต้องการแสง', kind: 'multiselect', fields: ['light'] }],
      display: { titleField: 'name', cardFields: ['light'], detailFields: ['light'], compareFields: ['light'] },
    };
    const reg = new CategoryRegistry([plant]);
    const mk = (id: string, name: string, light: string): Entry => ({ id, categoryId: 'plant', status: 'published', fields: { name, light }, createdAt: '', updatedAt: '' });
    render(<App data={{ registry: reg, repository: new StaticRepository(reg, [mk('p1', 'ไทรใบสัก', 'high'), mk('p2', 'พลูด่าง', 'low')]) }} />);
    expect(cardLinks().map((a) => a.textContent)).toEqual(['🌱ต้นไม้']);
    await u.click(cardLinks()[0]!);
    expect(await screen.findByRole('article', { name: 'ไทรใบสัก' })).toBeTruthy();
    await u.click(within(filters()).getByRole('button', { name: 'แสงน้อย' }));
    expect(screen.queryByRole('article', { name: 'ไทรใบสัก' })).toBeNull();
    expect(count()).toContain('พบ 1 รายการ');
  });

  it('hides draft entries', async () => {
    window.location.hash = '#/food';
    const reg = new CategoryRegistry([appCategories[1]!]);
    const e = (id: string, status: Entry['status']): Entry => ({ id, categoryId: 'food', status, fields: { name: id }, createdAt: '', updatedAt: '' });
    render(<App data={{ registry: reg, repository: new StaticRepository(reg, [e('pub', 'published'), e('drf', 'draft')]) }} />);
    expect(await screen.findByRole('article', { name: 'pub' })).toBeTruthy();
    expect(screen.queryByRole('article', { name: 'drf' })).toBeNull();
  });
});

describe('Catalog features (food sample data)', () => {
  beforeEach(() => { window.location.hash = '#/food'; });

  it('filters: OR within, AND across, count, empty state, reset', async () => {
    const u = userEvent.setup();
    render(<App data={createAppData()} />);
    await screen.findAllByRole('article');
    const total = screen.getAllByRole('article').length;
    expect(count()).toBe(`ทั้งหมด ${total} รายการ`);
    const f = filters();
    await u.click(within(f).getByRole('button', { name: 'ญี่ปุ่น' }));
    expect(count()).toBe('พบ 2 รายการที่ตรงเงื่อนไข');
    await u.click(within(f).getByRole('button', { name: 'เกาหลี' })); // OR within same filter
    expect(count()).toBe('พบ 3 รายการที่ตรงเงื่อนไข');
    await u.click(within(f).getByRole('button', { name: 'ไม่เผ็ด' })); // AND across filters
    expect(count()).toBe('พบ 1 รายการที่ตรงเงื่อนไข');
    expect(screen.getByRole('article', { name: 'ชุดซูชิรวม' })).toBeTruthy();
    await u.click(within(f).getByRole('button', { name: 'เฉพาะมังสวิรัติ' }));
    expect(screen.getByText('ไม่พบรายการที่ตรงเงื่อนไข')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'สุ่มเลือกให้ 1 อย่าง' })).toHaveProperty('disabled', true);
    await u.click(screen.getByRole('button', { name: 'รีเซ็ต' }));
    expect(screen.getAllByRole('article')).toHaveLength(total);
    expect(within(f).getByRole('button', { name: 'ญี่ปุ่น' }).getAttribute('aria-pressed')).toBe('false');
  });

  it('Pick One picks only from filtered results', async () => {
    const u = userEvent.setup();
    render(<App data={createAppData()} />);
    await screen.findAllByRole('article');
    await u.type(within(filters()).getByLabelText('ค้นหาเมนู'), 'ราเมง');
    for (let i = 0; i < 5; i++) {
      await u.click(screen.getByRole('button', { name: 'สุ่มเลือกให้ 1 อย่าง' }));
      const dlg = screen.getByRole('dialog', { name: 'สุ่มได้รายการนี้' });
      expect(within(dlg).getByTestId('picked-title').textContent).toBe('ราเมงทงคตสึ');
      await u.keyboard('{Escape}');
      expect(screen.queryByRole('dialog')).toBeNull();
    }
  });

  it('Compare: max 3, remove, table with "-", cleared on category change', async () => {
    const u = userEvent.setup();
    render(<App data={createAppData()} />);
    const cards = await screen.findAllByRole('article');
    const add = (c: HTMLElement) => u.click(within(c).getByRole('button', { name: /เทียบสเปก/ }));
    // ข้าวมันไก่ has diet; ผัดกะเพรา has no diet -> "-"
    await add(screen.getByRole('article', { name: 'ผัดกะเพราหมูสับไข่ดาว' }));
    await add(screen.getByRole('article', { name: 'ข้าวมันไก่' }));
    const third = cards.find((c) => !['ผัดกะเพราหมูสับไข่ดาว', 'ข้าวมันไก่'].includes(c.getAttribute('aria-label')!))!;
    await add(third);
    const bar = screen.getByRole('region', { name: 'รายการเปรียบเทียบ' });
    expect(within(bar).getByText('เทียบสเปก 3/3')).toBeTruthy();
    const fourth = cards.find((c) => c !== third && !['ผัดกะเพราหมูสับไข่ดาว', 'ข้าวมันไก่'].includes(c.getAttribute('aria-label')!))!;
    expect(within(fourth).getByRole('button', { name: /เทียบสเปก/ })).toHaveProperty('disabled', true);
    // toggling the same card removes it (no duplicates)
    await add(third);
    expect(within(bar).getByText('เทียบสเปก 2/3')).toBeTruthy();
    await u.click(within(bar).getByRole('button', { name: 'เปิดตารางเปรียบเทียบ' }));
    const table = within(screen.getByRole('dialog')).getByRole('table');
    expect(within(table).getAllByRole('columnheader')).toHaveLength(3);
    const dietRow = within(table).getByRole('rowheader', { name: 'ข้อจำกัดอาหาร' }).closest('tr')!;
    expect(within(dietRow).getAllByRole('cell').map((c) => c.textContent)).toEqual(['-', 'ไม่มีหมู']);
    await u.keyboard('{Escape}');
    await u.click(screen.getByRole('button', { name: 'หมวดหมู่ทั้งหมด' }));
    await u.click(cardLinks()[0]!);
    expect(screen.queryByRole('region', { name: 'รายการเปรียบเทียบ' })).toBeNull();
  });

  it('details modal shows detail fields', async () => {
    const u = userEvent.setup();
    render(<App data={createAppData()} />);
    const card = await screen.findByRole('article', { name: 'ส้มตำไทย' });
    await u.click(within(card).getByRole('button', { name: 'ดูรายละเอียด' }));
    expect(within(screen.getByRole('dialog', { name: 'ส้มตำไทย' })).getByText('เปรี้ยว หวาน เผ็ด สดชื่น')).toBeTruthy();
  });
});

describe('Number randomizer', () => {
  beforeEach(() => { window.location.hash = '#/random-number'; });
  const fill = async (u: ReturnType<typeof userEvent.setup>, min: string, max: string, n: string) => {
    for (const [label, v] of [['ค่าต่ำสุด (Min)', min], ['ค่าสูงสุด (Max)', max], ['จำนวนตัวเลข', n]] as const) {
      const el = screen.getByLabelText(label);
      await u.clear(el); await u.type(el, v);
    }
  };

  it('validates and generates; supports re-roll and clear', async () => {
    const u = userEvent.setup();
    render(<App data={createAppData()} />);
    await fill(u, '10', '1', '1');
    await u.click(screen.getByRole('button', { name: 'สุ่มตัวเลข' }));
    expect(screen.getByText('ค่าต่ำสุดต้องไม่มากกว่าค่าสูงสุด')).toBeTruthy();
    await fill(u, '1', '5', '6');
    expect(screen.getByText('แบบห้ามซ้ำ สุ่มได้สูงสุด 5 ตัวในช่วงนี้')).toBeTruthy();
    await fill(u, '1', '500', '101');
    expect(screen.getByText('สุ่มได้ไม่เกิน 100 ตัวต่อครั้ง')).toBeTruthy();
    await fill(u, '1', '5', '5');
    await u.click(screen.getByRole('button', { name: 'สุ่มตัวเลข' }));
    const list = screen.getByRole('list', { name: 'ตัวเลขที่สุ่มได้' });
    const nums = within(list).getAllByRole('listitem').map((li) => Number(li.textContent));
    expect([...nums].sort()).toEqual([1, 2, 3, 4, 5]);
    await u.click(screen.getByRole('button', { name: 'สุ่มอีกครั้ง' }));
    expect(within(screen.getByRole('list', { name: 'ตัวเลขที่สุ่มได้' })).getAllByRole('listitem')).toHaveLength(5);
    await u.click(screen.getByLabelText('ห้ามซ้ำ'));
    await fill(u, '1', '2', '50');
    await u.click(screen.getByRole('button', { name: 'สุ่มอีกครั้ง' }));
    expect(within(screen.getByRole('list', { name: 'ตัวเลขที่สุ่มได้' })).getAllByRole('listitem')).toHaveLength(50);
    await u.click(screen.getByRole('button', { name: 'ล้าง' }));
    expect(screen.getByText('ยังไม่มีผลลัพธ์')).toBeTruthy();
  });
});

describe('No hardcoded categories/data in UI', () => {
  it('web/src contains no category ids or entry names', () => {
    const walk = (d: string): string[] => readdirSync(d).flatMap((f) => {
      const p = join(d, f);
      return statSync(p).isDirectory() ? walk(p) : /\.(tsx?|css)$/.test(f) && !f.endsWith('.test.tsx') ? [p] : [];
    });
    const src = walk(join(import.meta.dirname)).map((p) => readFileSync(p, 'utf8')).join('\n');
    const data = createAppData();
    const forbidden = [...appCategories.map((c) => `'${c.id}'`), ...appCategories.filter((c) => c.kind !== 'tool').map((c) => c.label)];
    return data.repository.list().then((entries) => {
      for (const e of entries) forbidden.push(String(e.fields.name));
      const hits = forbidden.filter((w) => src.includes(w));
      // toolId mapping key is allowed (extension point), category ids/labels/data are not
      expect(hits).toEqual([]);
    });
  });
});

describe('Mobile filter bottom sheet', () => {
  beforeEach(() => {
    window.location.hash = '#/food';
    window.matchMedia = ((q: string) => ({ matches: q.includes('max-width'), media: q, addEventListener() {}, removeEventListener() {} })) as unknown as typeof window.matchMedia;
  });
  afterEach(() => { delete (window as { matchMedia?: unknown }).matchMedia; });

  it('edits a draft, previews the count, applies on confirm, discards on close', async () => {
    const u = userEvent.setup();
    render(<App data={createAppData()} />);
    const total = (await screen.findAllByRole('article')).length;
    expect(screen.queryByRole('complementary', { name: 'ตัวกรอง' })).toBeNull();
    await u.click(screen.getByRole('button', { name: 'ตัวกรอง' }));
    let sheet = screen.getByRole('dialog', { name: 'ตัวกรอง' });
    await u.click(within(sheet).getByRole('button', { name: 'ญี่ปุ่น' }));
    expect(within(sheet).getByRole('button', { name: /ใช้ตัวกรอง · 2 รายการ/ })).toBeTruthy();
    expect(screen.getAllByRole('article')).toHaveLength(total); // not applied yet
    await u.keyboard('{Escape}'); // discard draft
    expect(screen.getAllByRole('article')).toHaveLength(total);
    await u.click(screen.getByRole('button', { name: 'ตัวกรอง' }));
    sheet = screen.getByRole('dialog', { name: 'ตัวกรอง' });
    expect(within(sheet).getByRole('button', { name: 'ญี่ปุ่น' }).getAttribute('aria-pressed')).toBe('false');
    await u.click(within(sheet).getByRole('button', { name: 'ญี่ปุ่น' }));
    await u.click(within(sheet).getByRole('button', { name: /ใช้ตัวกรอง/ }));
    expect(screen.getAllByRole('article')).toHaveLength(2);
    expect(screen.getByRole('button', { name: 'ตัวกรอง (1)' })).toBeTruthy();
    await u.click(screen.getByRole('button', { name: 'ตัวกรอง (1)' }));
    sheet = screen.getByRole('dialog', { name: 'ตัวกรอง' });
    await u.click(within(sheet).getByRole('button', { name: 'เฉพาะมังสวิรัติ' }));
    expect(within(sheet).getByRole('button', { name: 'ไม่พบรายการ' })).toHaveProperty('disabled', true);
  });

  it('range slider filters by price (badminton)', async () => {
    window.location.hash = '#/badminton';
    const u = userEvent.setup();
    render(<App data={createAppData()} />);
    await screen.findAllByRole('article');
    await u.click(screen.getByRole('button', { name: 'ตัวกรอง' }));
    const sheet = screen.getByRole('dialog', { name: 'ตัวกรอง' });
    const max = within(sheet).getByRole('slider', { name: 'ราคา (บาท) สูงสุด' }) as HTMLInputElement;
    const { fireEvent } = await import('@testing-library/react');
    fireEvent.change(max, { target: { value: '1000' } });
    expect(within(sheet).getByText('790 – 1,000')).toBeTruthy();
    await u.click(within(sheet).getByRole('button', { name: /ใช้ตัวกรอง · 2 รายการ/ }));
    expect(screen.getAllByRole('article')).toHaveLength(2);
  });
});

describe('Theme picker', () => {
  it('applies a color theme instantly and remembers it', async () => {
    localStorage.clear();
    const u = userEvent.setup();
    render(<App data={createAppData()} />);
    await u.click(screen.getByRole('button', { name: 'สีธีม' }));
    const dlg = screen.getByRole('dialog', { name: 'เลือกสีธีม' });
    expect(within(dlg).getAllByRole('radio')).toHaveLength(10);
    await u.click(within(dlg).getByRole('radio', { name: 'ม่วง' }));
    expect(document.documentElement.dataset.theme).toBe('violet');
    expect(document.documentElement.style.getPropertyValue('--color-primary')).toBe('#7c3aed');
    expect(within(dlg).getByRole('radio', { name: 'ม่วง' }).getAttribute('aria-checked')).toBe('true');
    expect(localStorage.getItem('aummondex.theme')).toBe('violet');
    cleanup();
    render(<App data={createAppData()} />);
    expect(document.documentElement.dataset.theme).toBe('violet');
    localStorage.clear();
  });
});
