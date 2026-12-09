// @vitest-environment jsdom
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { CategoryRegistry, InMemoryFeedbackSender, InMemoryVipService, StaticRepository, type CategoryDefinition, type Entry } from '@core';
import { appCategories } from '@core/categories/index';
import { App } from './app/App';
import { createAppData } from './app/createAppData';

/** Seed entries (data/*.json) — expected counts derive from data, not hardcoded numbers. */
const seed = (cat: string) => (JSON.parse(readFileSync(`data/${cat}.json`, 'utf8')) as { entries: Entry[] }).entries.filter((e) => e.status === 'published');
const japanese = () => seed('food').filter((e) => e.fields.cuisine === 'japanese').length;
const go = (url: string) => history.replaceState(null, '', url);
beforeEach(() => { go('/'); localStorage.clear(); });
afterEach(cleanup);

const region = (name: string) => screen.getByRole('region', { name });
const cardLinks = (name = 'เลือกหมวดหมู่') => within(region(name)).getAllByRole('link');
/** Card title as shown: icon + name (cards also carry a description and a tool count). */
const cardName = (a: HTMLElement) => [...a.querySelectorAll('[data-part="name"]')].map((x) => x.textContent).join('');
const count = () => screen.getByText(/รายการ/, { selector: 'p' }).textContent;
const filters = () => screen.getByRole('complementary', { name: 'ตัวกรอง' });
const roots = appCategories.filter((c) => !c.parent).sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
const label = (c: CategoryDefinition) => `${c.icon}${c.label}`;

describe('Navigation: home → section → category (path routes)', () => {
  it('home shows top-level cards; section landing shows its children; back goes up one level', async () => {
    const u = userEvent.setup();
    render(<App data={createAppData()} />);
    expect(cardLinks().map(cardName)).toEqual(roots.map(label));
    await u.click(within(region('เลือกหมวดหมู่')).getByRole('link', { name: /เครื่องคำนวณ/ }));
    expect(location.pathname).toBe('/calculators');
    const kids = appCategories.filter((c) => c.parent === 'calculators').sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
    expect(cardLinks('เครื่องคำนวณ').map(cardName)).toEqual(kids.map(label));
    expect(document.title).toBe('เครื่องคำนวณ | AumMondex');
    await u.click(cardLinks('เครื่องคำนวณ')[0]!);
    expect(location.pathname).toBe(`/${kids[0]!.id}`);
    await u.click(within(screen.getByRole('navigation', { name: 'breadcrumb' })).getByRole('link', { name: 'เครื่องคำนวณ' })); // back to parent section
    expect(location.pathname).toBe('/calculators');
    await u.click(within(screen.getByRole('navigation', { name: 'breadcrumb' })).getByRole('link', { name: 'หน้าแรก' }));
    expect(location.pathname).toBe('/');
  });

  it('legacy #/ links redirect to path routes; unknown paths show not-found with a way home', async () => {
    go('/#/food');
    render(<App data={createAppData()} />);
    expect(location.pathname).toBe('/food');
    expect(await screen.findAllByRole('article')).not.toHaveLength(0);
    cleanup(); go('/nope');
    render(<App data={createAppData()} />);
    expect(screen.getAllByText('ไม่พบหน้านี้').length).toBeGreaterThan(0);
    expect(document.title).toContain('ไม่พบหน้านี้');
    await userEvent.setup().click(screen.getByRole('button', { name: 'กลับหน้าแรก' }));
    expect(location.pathname).toBe('/');
    expect(cardLinks()).toHaveLength(roots.length);
  });

  it('search covers every level, partial match; Enter opens a single match', async () => {
    const u = userEvent.setup();
    render(<App data={createAppData()} />);
    const search = screen.getByRole('searchbox', { name: 'ค้นหาเครื่องมือ' });
    await u.type(search, 'ชาเลนจ์');
    expect(cardLinks().map(cardName)).toEqual(['🏁ชาเลนจ์']);
    await u.clear(search); await u.type(search, 'xyz');
    expect(screen.getByText('ไม่พบหมวดหมู่ “xyz”')).toBeTruthy();
    await u.clear(search); await u.type(search, 'สุ่มตัว{Enter}');
    expect(location.pathname).toBe('/random-number');
  });

  it('a new category added only via the registry is rendered', async () => {
    const u = userEvent.setup();
    const plant: CategoryDefinition = {
      id: 'plant', label: 'ต้นไม้', icon: '🌱',
      fields: [{ key: 'name', label: 'ชื่อ', type: 'string', required: true }, { key: 'light', label: 'แสง', type: 'enum', options: ['low', 'high'], optionLabels: { low: 'แสงน้อย', high: 'แสงมาก' } }],
      filters: [{ id: 'light', label: 'ความต้องการแสง', kind: 'multiselect', fields: ['light'] }],
      display: { titleField: 'name', cardFields: ['light'], detailFields: ['light'], compareFields: [] },
    };
    const reg = new CategoryRegistry([plant]);
    const mk = (id: string, name: string, light: string): Entry => ({ id, categoryId: 'plant', status: 'published', fields: { name, light }, createdAt: '', updatedAt: '' });
    render(<App data={{ registry: reg, repository: new StaticRepository(reg, [mk('p1', 'ไทรใบสัก', 'high'), mk('p2', 'พลูด่าง', 'low')]) }} />);
    await u.click(cardLinks()[0]!);
    expect(await screen.findByRole('article', { name: 'ไทรใบสัก' })).toBeTruthy();
    await u.click(within(filters()).getByRole('button', { name: 'แสงน้อย' }));
    expect(count()).toContain('พบ 1 รายการ');
    expect(screen.queryByRole('button', { name: /เทียบสเปก/ })).toBeNull(); // no compareFields → no compare UI
  });

  it('hides draft entries', async () => {
    go('/food');
    const reg = new CategoryRegistry(appCategories.filter((c) => c.id === 'random' || c.id === 'food'));
    const e = (id: string, status: Entry['status']): Entry => ({ id, categoryId: 'food', status, fields: { name: id }, createdAt: '', updatedAt: '' });
    render(<App data={{ registry: reg, repository: new StaticRepository(reg, [e('pub', 'published'), e('drf', 'draft')]) }} />);
    expect(await screen.findByRole('article', { name: 'pub' })).toBeTruthy();
    expect(screen.queryByRole('article', { name: 'drf' })).toBeNull();
  });
});

describe('Ideas & Activities', () => {
  beforeEach(() => go('/ideas-daily'));

  it('filters by budget/duration/people (AND across, OR within) and Pick One only from results', async () => {
    const u = userEvent.setup();
    render(<App data={createAppData()} />);
    await screen.findAllByRole('article');
    const f = filters();
    await u.click(within(f).getByRole('button', { name: 'ฟรี' }));
    await u.click(within(f).getByRole('button', { name: 'ต่ำกว่า 15 นาที' }));
    const names = screen.getAllByRole('article').map((a) => a.getAttribute('aria-label'));
    const want = seed('ideas-daily').filter((e) => e.fields.budget === 'free' && e.fields.duration === 'lt15').map((e) => String(e.fields.name));
    expect(want.length).toBeGreaterThan(0);
    expect([...names].sort()).toEqual([...want].sort());
    await u.click(within(f).getByRole('button', { name: '15–30 นาที' })); // OR within duration
    expect(screen.getAllByRole('article').length).toBeGreaterThan(1);
    for (let i = 0; i < 5; i++) {
      await u.click(screen.getByRole('button', { name: 'สุ่มเลือกให้ 1 อย่าง' }));
      const dlg = screen.getByRole('dialog', { name: 'สุ่มได้รายการนี้' });
      const t = within(dlg).getByTestId('picked-title').textContent;
      expect(screen.getAllByRole('article').map((a) => a.getAttribute('aria-label'))).toContain(t);
      expect(within(dlg).getByText('วิธีเริ่มต้น')).toBeTruthy(); // result shows full details
      await u.keyboard('{Escape}');
    }
  });

  it('favorites persist and can filter the list; no pick history is stored', async () => {
    const u = userEvent.setup();
    render(<App data={createAppData()} />);
    const first = (await screen.findAllByRole('article'))[0]!;
    const name = first.getAttribute('aria-label')!;
    await u.click(within(first).getByRole('button', { name: `บันทึก ${name} เป็นรายการโปรด` }));
    expect(JSON.parse(localStorage.getItem('aummondex.favorites')!)).toEqual([{ categoryId: 'ideas-daily', entryId: expect.any(String) }]);
    await u.click(screen.getByRole('button', { name: 'รายการโปรด (1)' }));
    expect(screen.getAllByRole('article').map((a) => a.getAttribute('aria-label'))).toEqual([name]);
    await u.click(screen.getByRole('button', { name: 'สุ่มเลือกให้ 1 อย่าง' }));
    await u.keyboard('{Escape}');
    expect(screen.queryByRole('button', { name: 'ประวัติ' })).toBeNull();
    expect(localStorage.getItem('aummondex.history')).toBeNull();
    cleanup(); go('/ideas-daily');
    render(<App data={createAppData()} />);
    expect(await screen.findByRole('button', { name: 'รายการโปรด (1)' })).toBeTruthy();
    // home page lists favorites across categories and links to the entry
    cleanup(); go('/');
    render(<App data={createAppData()} />);
    const strip = await screen.findByRole('region', { name: 'รายการโปรดของคุณ' });
    await u.click(within(strip).getByRole('link', { name: new RegExp(name) }));
    expect(window.location.pathname + window.location.search).toMatch(/^\/ideas-daily\?item=/);
    expect(await screen.findByRole('dialog')).toBeTruthy();
  });

  it('home shows no favorites section when none are saved', async () => {
    go('/');
    render(<App data={createAppData()} />);
    await screen.findAllByRole('link');
    expect(screen.queryByRole('region', { name: 'รายการโปรดของคุณ' })).toBeNull();
  });

  it('details are deep-linkable (?item=) and shareable (copy fallback)', async () => {
    const u = userEvent.setup();
    let copied = '';
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: async (t: string) => { copied = t; } }, configurable: true });
    go('/ideas-daily?item=idea-s-potluck');
    render(<App data={createAppData()} />);
    const dlg = await screen.findByRole('dialog', { name: 'ปาร์ตี้พอตลัค' });
    await u.click(within(dlg).getByRole('button', { name: 'แชร์' }));
    expect(copied).toBe(`${location.origin}/ideas-daily?item=idea-s-potluck`);
    expect(await screen.findByText('คัดลอกลิงก์แล้ว')).toBeTruthy();
    await u.keyboard('{Escape}');
    expect(location.search).toBe('');
  });
});

describe('Food (existing random menu still works)', () => {
  beforeEach(() => go('/food'));

  it('filters, compare max 3 with "-" for missing', async () => {
    const u = userEvent.setup();
    render(<App data={createAppData()} />);
    await screen.findAllByRole('article');
    await u.click(within(filters()).getByRole('button', { name: 'ญี่ปุ่น' }));
    expect(count()).toBe(`พบ ${japanese()} รายการที่ตรงเงื่อนไข`);
    await u.click(screen.getByRole('button', { name: 'รีเซ็ต' }));
    const add = (n: string) => u.click(within(screen.getByRole('article', { name: n })).getByRole('button', { name: /เทียบสเปก/ }));
    await add('ผัดกะเพราหมูสับไข่ดาว'); await add('ข้าวมันไก่');
    await u.click(screen.getByRole('button', { name: 'เปิดตารางเปรียบเทียบ' }));
    const row = within(screen.getByRole('table')).getByRole('rowheader', { name: 'ข้อจำกัดอาหาร' }).closest('tr')!;
    expect(within(row).getAllByRole('cell').map((c) => c.textContent)).toEqual(['-', 'ไม่มีหมู']);
  });
});

describe('Mobile filter bottom sheet', () => {
  beforeEach(() => {
    go('/food');
    window.matchMedia = ((q: string) => ({ matches: q.includes('max-width'), media: q, addEventListener() {}, removeEventListener() {} })) as unknown as typeof window.matchMedia;
  });
  afterEach(() => { delete (window as { matchMedia?: unknown }).matchMedia; });

  it('edits a draft, previews the count, applies on confirm', async () => {
    const u = userEvent.setup();
    render(<App data={createAppData()} />);
    const total = (await screen.findAllByRole('article')).length;
    await u.click(screen.getByRole('button', { name: 'ตัวกรอง' }));
    const sheet = screen.getByRole('dialog', { name: 'ตัวกรอง' });
    await u.click(within(sheet).getByRole('button', { name: 'ญี่ปุ่น' }));
    expect(screen.getAllByRole('article')).toHaveLength(total);
    await u.click(within(sheet).getByRole('button', { name: new RegExp(`ใช้ตัวกรอง · ${japanese()} รายการ`) }));
    expect(screen.getAllByRole('article')).toHaveLength(japanese());
    expect(screen.getByRole('button', { name: 'ตัวกรอง (1)' })).toBeTruthy();
    void fireEvent;
  });
});

describe('Number randomizer', () => {
  beforeEach(() => { go('/random-number'); });
  const fill = async (u: ReturnType<typeof userEvent.setup>, min: string, max: string, n: string) => {
    for (const [label, v] of [['ค่าต่ำสุด (Min)', min], ['ค่าสูงสุด (Max)', max], ['จำนวนตัวเลข', n]] as const) {
      const el = await screen.findByLabelText(label);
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

describe('Theme picker', () => {
  it('applies a free color theme instantly and remembers it; VIP colors are locked', async () => {
    localStorage.clear();
    const u = userEvent.setup();
    render(<App data={createAppData()} />);
    await u.click(screen.getByRole('button', { name: 'ตั้งค่า' }));
    const dlg = screen.getByRole('dialog', { name: 'ตั้งค่า' });
    expect(within(within(dlg).getByRole('radiogroup', { name: 'สีธีม' })).getAllByRole('radio')).toHaveLength(11); // 6 colors + 5 background themes
    await u.click(within(dlg).getByRole('radio', { name: 'ดำ' }));
    expect(document.documentElement.dataset.theme).toBe('slate');
    expect(document.documentElement.style.getPropertyValue('--color-primary')).toBe('#334155');
    expect(within(dlg).getByRole('radio', { name: 'ดำ' }).getAttribute('aria-checked')).toBe('true');
    expect(localStorage.getItem('aummondex.theme')).toBe('slate');
    // VIP color without VIP: not applied, explains how to unlock
    await u.click(within(dlg).getByRole('radio', { name: 'ม่วง (VIP)' }));
    expect(document.documentElement.dataset.theme).toBe('slate');
    expect(within(dlg).getByText(/สีนี้สำหรับสมาชิก VIP/)).toBeTruthy();
    cleanup();
    render(<App data={createAppData()} />);
    expect(document.documentElement.dataset.theme).toBe('slate');
    localStorage.clear();
  });

  it('/vip shows only the sign-in form; "สมัคร VIP" opens perks, QR and the slip form', async () => {
    localStorage.clear();
    window.history.pushState(null, '', '/vip');
    const u = userEvent.setup();
    render(<App data={createAppData()} />);
    expect(await screen.findByRole('button', { name: 'ส่งลิงก์เข้าสู่ระบบ' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'ส่งสลิป' })).toBeNull();
    await u.click(screen.getByRole('button', { name: 'สมัคร VIP' }));
    expect(screen.getByText('สิทธิประโยชน์ VIP')).toBeTruthy();
    expect(await screen.findByRole('img', { name: 'QR Code สำหรับชำระเงิน' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'ส่งสลิป' })).toBeTruthy();
    await u.click(screen.getByRole('button', { name: /เข้าสู่ระบบ/ }));
    expect(screen.getByRole('button', { name: 'ส่งลิงก์เข้าสู่ระบบ' })).toBeTruthy();
  });

  it('VIP unlocks every color and the custom color; signing in elsewhere locks again', async () => {
    localStorage.clear();
    window.history.pushState(null, '', '/vip');
    const data = createAppData();
    const vip = data.vip as InMemoryVipService;
    vip.members.set('v@x.co', new Date(Date.now() + 86400000).toISOString());
    await vip.sendLink('v@x.co', '/vip'); vip.openLink();
    const u = userEvent.setup();
    render(<App data={data} />);
    expect(await screen.findByText(/เป็น VIP ถึง/)).toBeTruthy();
    await u.click(screen.getByRole('button', { name: 'ตั้งค่า' }));
    const dlg = screen.getByRole('dialog', { name: 'ตั้งค่า' });
    await u.click(within(dlg).getByRole('radio', { name: 'ม่วง' }));
    expect(document.documentElement.dataset.theme).toBe('violet');
    expect((within(dlg).getByLabelText('เลือกสีเอง (VIP)') as HTMLInputElement).disabled).toBe(false);
    vip.signInElsewhere();
    await waitFor(() => expect(document.documentElement.dataset.theme).toBe('blue'));
    expect(await screen.findByText(/อีเมลนี้เข้าสู่ระบบบนเครื่องอื่นแล้ว/)).toBeTruthy();
    window.history.pushState(null, '', '/');
    localStorage.clear();
  });

  it('VIP pack: settings list VIP items; dice skin and coin design apply; free users see the VIP hints', async () => {
    localStorage.clear();
    window.history.pushState(null, '', '/vip');
    const data = createAppData();
    const vip = data.vip as InMemoryVipService;
    vip.packData = JSON.parse(readFileSync('supabase/vip-assets/packs/v1.json', 'utf8'));
    vip.members.set('v@x.co', new Date(Date.now() + 86400000).toISOString());
    await vip.sendLink('v@x.co', '/vip'); vip.openLink();
    const u = userEvent.setup();
    render(<App data={data} />);
    expect(await screen.findByText(/เป็น VIP ถึง/)).toBeTruthy();
    await u.click(screen.getByRole('button', { name: 'ตั้งค่า' }));
    const dlg = screen.getByRole('dialog', { name: 'ตั้งค่า' });
    const dice = await within(dlg).findByRole('radiogroup', { name: 'สกินลูกเต๋า' });
    await u.click(within(dice).getByRole('radio', { name: /ทองคำ/ }));
    await u.click(within(within(dlg).getByRole('radiogroup', { name: 'ลายเหรียญ' })).getByRole('radio', { name: /แมว/ }));
    await u.click(within(within(dlg).getByRole('radiogroup', { name: 'สีธีม' })).getByRole('radio', { name: /พาสเทล/ }));
    expect(document.documentElement.dataset.bg).toBe('pastel');
    expect(document.documentElement.dataset.theme).toBe('bg:pastel'); // buttons follow the background theme
    await u.click(within(within(dlg).getByRole('radiogroup', { name: 'สีธีม' })).getByRole('radio', { name: 'เขียว' }));
    expect(document.documentElement.dataset.bg).toBeUndefined(); // a plain color clears the background theme
    await u.click(within(within(dlg).getByRole('radiogroup', { name: 'สีธีม' })).getByRole('radio', { name: /พาสเทล/ }));
    expect(within(within(dlg).getByRole('radiogroup', { name: 'แนวเพลงพื้นหลัง' })).getAllByRole('radio').length).toBeGreaterThan(4);
    await u.click(within(dlg).getByRole('button', { name: 'เสร็จสิ้น' }));
    cleanup();
    localStorage.setItem('aummondex.vip.auth', 'session'); // what the Supabase client persists for a signed-in device

    window.history.pushState(null, '', '/random-dice');
    render(<App data={data} />);
    await u.click(await screen.findByRole('button', { name: 'ทอยลูกเต๋า' }));
    expect((await screen.findByRole('list', { name: 'ผลการทอย' })).getAttribute('style')).toMatch(/--die-bg: #fbbf24/);
    cleanup();
    window.history.pushState(null, '', '/random-coin');
    render(<App data={data} />);
    await u.click(await screen.findByRole('button', { name: 'โยนเหรียญ' }));
    expect((await screen.findByRole('list', { name: 'ผลการโยน' })).textContent).toMatch(/🐱 หัว|🐾 ก้อย/);
    cleanup();

    vip.signInElsewhere();
    window.history.pushState(null, '', '/');
    localStorage.removeItem('aummondex.vip.cache');
    localStorage.removeItem('aummondex.vip.auth');
    render(<App data={createAppData()} />);
    expect(document.documentElement.dataset.bg).toBeUndefined();
    await u.click(screen.getByRole('button', { name: 'ตั้งค่า' }));
    expect(screen.getByRole('radio', { name: 'ธีมพาสเทล (VIP)' })).toBeTruthy();
    localStorage.clear();
  });

  it('a saved VIP color falls back to blue when VIP is not active', () => {
    localStorage.clear();
    localStorage.setItem('aummondex.theme', 'violet');
    render(<App data={createAppData()} />);
    expect(document.documentElement.dataset.theme).toBe('blue');
    expect(localStorage.getItem('aummondex.theme')).toBe('violet');
    localStorage.clear();
  });

  it('switches light/dark mode and remembers it ("auto" follows the device)', async () => {
    localStorage.clear();
    const u = userEvent.setup();
    render(<App data={createAppData()} />);
    await u.click(screen.getByRole('button', { name: 'ตั้งค่า' }));
    const modes = within(screen.getByRole('dialog', { name: 'ตั้งค่า' })).getByRole('radiogroup', { name: 'โหมดสี' });
    expect(within(modes).getByRole('radio', { name: /ตามเครื่อง/ }).getAttribute('aria-checked')).toBe('true');
    expect(document.documentElement.dataset.mode).toBeUndefined();
    await u.click(within(modes).getByRole('radio', { name: /มืด/ }));
    expect(document.documentElement.dataset.mode).toBe('dark');
    expect(localStorage.getItem('aummondex.mode')).toBe('dark');
    await u.click(within(modes).getByRole('radio', { name: /สว่าง/ }));
    expect(document.documentElement.dataset.mode).toBe('light');
    await u.click(within(modes).getByRole('radio', { name: /ตามเครื่อง/ }));
    expect(document.documentElement.dataset.mode).toBeUndefined();
    localStorage.clear();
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
    const forbidden = [...appCategories.map((c) => `'${c.id}'`), ...appCategories.filter((c) => c.kind !== 'tool' && c.label.length > 4).map((c) => c.label)]; // very short labels ("สุ่ม") are ordinary words
    return data.repository.list().then((entries) => {
      for (const e of entries) forbidden.push(String(e.fields.name));
      const hits = forbidden.filter((w) => src.includes(w));
      // toolId mapping key is allowed (extension point), category ids/labels/data are not
      expect(hits).toEqual([]);
    });
  });
});

describe('Calculators', () => {
  it('section → group → tool navigation (generated from specs)', async () => {
    const u = userEvent.setup();
    go('/calculators');
    render(<App data={createAppData()} />);
    expect(cardLinks('เครื่องคำนวณ').map(cardName)).toEqual(['💰การเงิน', '📊ค่าเฉลี่ย / อัตราส่วน', '⛽ค่าน้ำมันเดินทาง', '🎂คำนวณอายุ', '⚖️เทียบราคาต่อหน่วย', '📅นับวัน / วันครบกำหนด', '%เปอร์เซ็นต์ ส่วนลด VAT', '📐แปลงหน่วย', '🕒ระยะเวลาและค่า OT', '🧮หารบิล']);
    await u.click(within(region('เครื่องคำนวณ')).getByRole('link', { name: /การเงิน/ }));
    expect(cardLinks('การเงิน')).toHaveLength(6);
    await u.click(within(region('การเงิน')).getByRole('link', { name: /ค่างวดผ่อนชำระ/ }));
    expect(location.pathname).toBe('/calc-loan');
    expect(await screen.findByText(/ไม่ใช่คำแนะนำการลงทุนหรือสินเชื่อ/)).toBeTruthy(); // disclaimer
  });

  it('generic calculator: live result, validation, clear, formula', async () => {
    const u = userEvent.setup();
    go('/calc-vat');
    render(<App data={createAppData()} />);
    const amount = await screen.findByLabelText('ราคา (บาท)');
    await u.type(amount, '100');
    expect(within(screen.getByRole('region', { name: 'ผลลัพธ์' })).getByText('107.00 บาท')).toBeTruthy();
    await u.selectOptions(screen.getByLabelText('ราคาที่กรอก'), 'inclusive');
    await u.clear(amount); await u.type(amount, '107');
    expect(within(screen.getByRole('region', { name: 'ผลลัพธ์' })).getByText('100.00 บาท')).toBeTruthy();
    await u.clear(amount); await u.type(amount, '12a');
    expect(screen.getByRole('alert').textContent).toBe('ต้องเป็นตัวเลข');
    await u.click(screen.getByRole('button', { name: 'ล้างข้อมูล' }));
    expect((screen.getByLabelText('ราคา (บาท)') as HTMLInputElement).value).toBe('');
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.getByText('สูตรและข้อจำกัด')).toBeTruthy();
  });

});

describe('Health & Fitness', () => {
  it('BMI with disclaimer', async () => {
    const u = userEvent.setup();
    go('/health-bmi');
    render(<App data={createAppData()} />);
    await u.type(await screen.findByLabelText('ส่วนสูง (ซม.)'), '170');
    await u.type(screen.getByLabelText('น้ำหนัก (กก.)'), '65');
    expect(within(screen.getByRole('region', { name: 'ผลลัพธ์' })).getByText('22.5')).toBeTruthy();
    expect(screen.getByText(/ไม่ใช่การวินิจฉัยโรค/)).toBeTruthy();
  });
});

describe('Error states', () => {
  it('load error shows retry that reloads', async () => {
    let calls = 0;
    const data = createAppData();
    const repository = { ...data.repository, list: async (...a: Parameters<typeof data.repository.list>) => { calls++; if (calls === 1) throw new Error('network down'); return data.repository.list(...a); } } as typeof data.repository;
    go('/food');
    render(<App data={{ registry: data.registry, repository }} />);
    expect(await screen.findByText('โหลดข้อมูลไม่สำเร็จ')).toBeTruthy();
    await userEvent.setup().click(screen.getByRole('button', { name: 'ลองใหม่' }));
    expect(await screen.findAllByRole('article')).not.toHaveLength(0);
    expect(screen.queryByText('network down')).toBeNull(); // raw error text is never shown
  });

  it('offline + category never opened online: Thai offline message (no raw TypeError); reloads itself when back online', async () => {
    let calls = 0;
    const data = createAppData();
    const repository = { ...data.repository, list: async (...a: Parameters<typeof data.repository.list>) => { calls++; if (calls === 1) throw new TypeError('Failed to fetch'); return data.repository.list(...a); } } as typeof data.repository;
    const online = Object.getOwnPropertyDescriptor(Navigator.prototype, 'onLine');
    Object.defineProperty(navigator, 'onLine', { configurable: true, get: () => false });
    try {
      go('/food');
      render(<App data={{ registry: data.registry, repository }} />);
      expect(await screen.findByText('ออฟไลน์อยู่')).toBeTruthy();
      expect(screen.getByText(/ยังไม่เคยเปิดตอนออนไลน์/)).toBeTruthy();
      expect(screen.queryByText(/TypeError|Failed to fetch/)).toBeNull();
      Object.defineProperty(navigator, 'onLine', { configurable: true, get: () => true });
      act(() => { window.dispatchEvent(new Event('online')); });
      expect(await screen.findAllByRole('article')).not.toHaveLength(0);
      expect(calls).toBe(2);
    } finally {
      delete (navigator as { onLine?: boolean }).onLine;
      if (online) Object.defineProperty(Navigator.prototype, 'onLine', online);
    }
  });
});


describe('Random tools, time zone, quick links', () => {
  it('dice: roll shows N values with sum; clear resets', async () => {
    go('/random-dice');
    const u = userEvent.setup();
    render(<App data={createAppData()} />);
    await u.click(await screen.findByRole('button', { name: 'ทอยลูกเต๋า' }));
    const vals = within(screen.getByRole('list', { name: 'ผลการทอย' })).getAllByRole('listitem').map((li) => Number(li.textContent));
    expect(vals).toHaveLength(1); // default: 1 die
    expect(vals.every((v) => v >= 1 && v <= 6)).toBe(true);
    expect(screen.getByText(new RegExp(`รวม ${vals[0]!}$`))).toBeTruthy();
    await u.click(screen.getByRole('button', { name: 'ล้าง' }));
    expect(screen.getByText('ยังไม่ได้ทอย')).toBeTruthy();
  });

  it('coin: flip shows หัว/ก้อย', async () => {
    go('/random-coin');
    const u = userEvent.setup();
    render(<App data={createAppData()} />);
    await u.click(await screen.findByRole('button', { name: 'โยนเหรียญ' }));
    expect(['หัว', 'ก้อย']).toContain(within(screen.getByRole('list', { name: 'ผลการโยน' })).getByRole('listitem').getAttribute('aria-label'));
  });

  it('list picker: validates, picks, splits teams', async () => {
    go('/random-list');
    const u = userEvent.setup();
    render(<App data={createAppData()} />);
    const pick = async () => u.click((await screen.findAllByRole('button', { name: 'สุ่ม' })).at(-1)!); // the first is the section back button
    await screen.findByRole('textbox');
    await pick();
    expect(screen.getByText(/อย่างน้อย 2 รายการ/)).toBeTruthy();
    await u.type(screen.getByRole('textbox'), 'a{Enter}b{Enter}c{Enter}d{Enter}e');
    await pick();
    expect(['a', 'b', 'c', 'd', 'e']).toContain(within(screen.getByRole('list', { name: 'ผลการสุ่ม' })).getByRole('listitem').textContent);
    await u.click(screen.getByRole('button', { name: 'แบ่งทีม' }));
    await pick();
    const sizes = [1, 2].map((i) => within(screen.getByRole('region', { name: `ทีม ${i}` })).getAllByRole('listitem').length);
    expect(sizes.sort()).toEqual([2, 3]);
    expect(localStorage.length).toBe(0);
  });

  it('time zone converter lists cities with offsets', async () => {
    go('/time-zone');
    render(<App data={createAppData()} />);
    const rows = within(await screen.findByRole('list', { name: 'ผลการแปลงเขตเวลา' })).getAllByRole('listitem');
    expect(rows.length).toBeGreaterThanOrEqual(16);
    expect(rows.some((r) => r.textContent!.includes('UTC+9'))).toBe(true);
  });

  it('home shows featured quick links from the registry', async () => {
    const u = userEvent.setup();
    render(<App data={createAppData()} />);
    const featured = appCategories.filter((c) => c.featured).sort((a, b) => a.featured! - b.featured!);
    const links = within(within(await screen.findByRole('region', { name: 'เครื่องมือยอดนิยม' })).getByRole('list')).getAllByRole('link');
    expect(links.map(cardName)).toEqual(featured.map(label));
    await u.click(links[0]!);
    expect(location.pathname).toBe(`/${featured[0]!.id}`);
  });
});

describe('Wheel', () => {
  it('needs 2 options, spins to a listed winner, can remove it', async () => {
    go('/random-wheel');
    const u = userEvent.setup();
    render(<App data={createAppData()} />);
    const spin = await screen.findByRole('button', { name: 'หมุนวงล้อ' });
    expect(spin).toHaveProperty('disabled', true);
    await u.type(screen.getByRole('textbox'), 'a{Enter}b{Enter}c');
    expect(screen.getByRole('img', { name: 'วงล้อ 3 ตัวเลือก' })).toBeTruthy();
    await u.click(screen.getByRole('checkbox'));
    await u.click(spin);
    fireEvent.transitionEnd(screen.getByRole('img', { name: /วงล้อ/ }));
    const w = (await screen.findByText(/^🎉 /)).textContent!.slice(3);
    expect(['a', 'b', 'c']).toContain(w);
    await u.click(screen.getByRole('button', { name: `ตัด “${w}” ออก` }));
    expect(screen.getByRole('img', { name: 'วงล้อ 2 ตัวเลือก' })).toBeTruthy();
    expect(localStorage.length).toBe(0);
  });
});

describe('Text tools', () => {
  it('password: generates per options, nothing stored', async () => {
    go('/text-password');
    const u = userEvent.setup();
    render(<App data={createAppData()} />);
    await u.click(await screen.findByRole('button', { name: 'สร้างรหัสผ่าน' }));
    expect(screen.getByRole('status', { name: 'รหัสผ่านที่สร้าง' }).textContent).toHaveLength(16);
    for (const n of ['ตัวพิมพ์เล็ก (a–z)', 'ตัวพิมพ์ใหญ่ (A–Z)', 'ตัวเลข (0–9)', 'สัญลักษณ์ (!@#…)']) await u.click(screen.getByRole('checkbox', { name: n }));
    expect(screen.getByRole('button', { name: 'สร้างใหม่' })).toHaveProperty('disabled', true);
    expect(localStorage.length).toBe(0);
  });

  it('QR renders for Thai text and shows a length error', async () => {
    go('/text-qr');
    const u = userEvent.setup();
    render(<App data={createAppData()} />);
    await u.type(await screen.findByRole('textbox'), 'สวัสดี');
    expect(screen.getByRole('img', { name: /QR Code ขนาด \d+×\d+/ })).toBeTruthy();
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'x'.repeat(1300) } });
    expect(screen.getByText(/ยาวเกินไป/)).toBeTruthy();
  });

  it('text counter counts live', async () => {
    go('/text-count');
    const u = userEvent.setup();
    render(<App data={createAppData()} />);
    await u.type(await screen.findByRole('textbox'), 'one two three');
    const stat = (k: string) => screen.getByText(k, { selector: 'dt' }).nextElementSibling!.textContent;
    expect(stat('คำ')).toBe('3');
    expect(stat('ตัวอักษร')).toBe('13');
  });
});

describe('Install to home screen', () => {
  const realUA = navigator.userAgent;
  const setUA = (v: string) => Object.defineProperty(navigator, 'userAgent', { value: v, configurable: true });
  afterEach(() => setUA(realUA));

  it('is hidden on desktop browsers without an install prompt', async () => {
    render(<App data={createAppData()} />);
    await screen.findAllByRole('link');
    expect(screen.queryByRole('region', { name: 'ติดตั้งไว้ที่หน้าจอ' })).toBeNull();
  });

  it('iPhone: shows a step-by-step "Add to Home Screen" guide', async () => {
    setUA('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1');
    const u = userEvent.setup();
    render(<App data={createAppData()} />);
    await u.click(within(await screen.findByRole('region', { name: 'ติดตั้งไว้ที่หน้าจอ' })).getByRole('button', { name: 'ติดตั้ง' }));
    expect(within(screen.getByRole('dialog', { name: 'เพิ่มไว้ที่หน้าจอโฮม' })).getByText('เพิ่มไปยังหน้าจอโฮม')).toBeTruthy();
  });

  it('Chrome/Android: uses the browser install prompt', async () => {
    const { startInstallCapture } = await import('./app/install');
    startInstallCapture();
    const u = userEvent.setup();
    render(<App data={createAppData()} />);
    let prompted = false;
    const ev = Object.assign(new Event('beforeinstallprompt', { cancelable: true }), {
      prompt: async () => { prompted = true; }, userChoice: Promise.resolve({ outcome: 'accepted' as const }),
    });
    window.dispatchEvent(ev);
    await u.click(within(await screen.findByRole('region', { name: 'ติดตั้งไว้ที่หน้าจอ' })).getByRole('button', { name: 'ติดตั้ง' }));
    expect(prompted).toBe(true);
    expect(ev.defaultPrevented).toBe(true);
    expect(await screen.findByText('ติดตั้งแล้ว — เปิดได้จากหน้าจอโฮม')).toBeTruthy();
  });
});

describe('Installed app: pull to refresh + update notice', () => {
  it('pull-to-refresh shows progress and resets when released early (standalone only)', async () => {
    const { PullToRefresh } = await import('./app/AppRefresh');
    const touch = (type: string, y: number) => {
      const e = new Event(type) as Event & { touches: { clientX: number; clientY: number }[] };
      e.touches = type === 'touchend' ? [] : [{ clientX: 100, clientY: y }];
      window.dispatchEvent(e);
    };
    render(<PullToRefresh enabled />);
    touch('touchstart', 100);
    touch('touchmove', 180); // 80px finger → 40px pull: below threshold
    expect((await screen.findByRole('status')).textContent).toMatch('ดึงลงเพื่อรีเฟรช');
    touch('touchmove', 260); // 80px pull: past threshold
    expect(await screen.findByText('ปล่อยเพื่อรีเฟรช')).toBeTruthy();
    touch('touchmove', 150);
    touch('touchend', 0);
    await waitFor(() => expect(screen.queryByRole('status')).toBeNull());
    cleanup();
    render(<PullToRefresh enabled={false} />);
    touch('touchstart', 100); touch('touchmove', 300);
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('shows "new version" with an update button when a new service worker takes over', async () => {
    const { UPDATE_EVENT } = await import('./app/AppRefresh');
    render(<App data={createAppData()} />);
    await screen.findAllByRole('link');
    expect(screen.queryByText(/มีเวอร์ชันใหม่/)).toBeNull();
    window.dispatchEvent(new Event(UPDATE_EVENT));
    expect(await screen.findByText(/มีเวอร์ชันใหม่/)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'อัปเดต' })).toBeTruthy();
  });
});

describe('Star any tool', () => {
  it('free users see a locked star that links to VIP', async () => {
    localStorage.clear(); go('/calc-vat');
    render(<App data={createAppData()} />);
    const lock = await screen.findByRole('link', { name: /ติดดาว เปอร์เซ็นต์ ส่วนลด VAT.*\(VIP\)/ });
    expect(lock.getAttribute('href')).toBe('/vip?join=1');
    expect(screen.queryByRole('button', { name: /ติดดาว เปอร์เซ็นต์ ส่วนลด VAT/ })).toBeNull();
  });

  it('a promotion opens only its perks to everyone and can hide the payment QR', async () => {
    localStorage.clear(); go('/calc-vat');
    const data = createAppData();
    (data.vip as InMemoryVipService).promo = { perks: ['favorites'], until: new Date(Date.now() + 86400000).toISOString(), hidePayment: true };
    const { unmount } = render(<App data={data} />);
    expect(await screen.findByRole('button', { name: /ติดดาว เปอร์เซ็นต์ ส่วนลด VAT/ })).toBeTruthy();
    unmount(); go('/vip?join=1');
    render(<App data={data} />);
    expect(await screen.findByText(/โปรโมชั่น: ทุกคนใช้ได้ฟรี/)).toBeTruthy();
    expect(screen.queryByRole('img', { name: /QR Code/ })).toBeNull();
  });

  it('/vip during a promotion: offer only, no email, sign-in or footer', async () => {
    localStorage.clear(); go('/vip');
    const data = createAppData();
    (data.vip as InMemoryVipService).promo = { perks: ['colors'], until: new Date(Date.now() + 86400000).toISOString(), hidePayment: true };
    render(<App data={data} />);
    expect(await screen.findByText(/ใช้ได้เลย ไม่ต้องสมัคร/)).toBeTruthy();
    expect(screen.queryByLabelText(/อีเมล/)).toBeNull();
    expect(screen.queryByRole('button', { name: 'สมัคร VIP' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'สมาชิก VIP เข้าสู่ระบบ' })).toBeNull();
    expect(screen.queryByText(/ดูแลโดย/)).toBeNull();
  });

  it('VIP claims a promotion gift once and the expiry moves forward', async () => {
    localStorage.clear(); go('/vip');
    const data = createAppData();
    const vip = data.vip as InMemoryVipService;
    const until = new Date(Date.now() + 10 * 86400000);
    vip.members.set('v@x.co', until.toISOString());
    await vip.sendLink('v@x.co', '/vip'); vip.openLink();
    localStorage.setItem('aummondex.vip.auth', 'session');
    vip.giftList = [{ id: 1, name: 'ปีใหม่', days: 7, until: new Date(Date.now() + 86400000).toISOString() }];
    render(<App data={data} />);
    await userEvent.click(await screen.findByRole('button', { name: 'รับของขวัญ +7 วัน' }));
    expect(await screen.findByText(/รับแล้ว!/)).toBeTruthy();
    expect(Date.parse(vip.members.get('v@x.co')!) - until.getTime()).toBe(7 * 86400000);
    expect(screen.queryByRole('button', { name: /รับของขวัญ/ })).toBeNull();
  });

  it('VIP stars a tool and shows it under "รายการโปรดของคุณ" on the home page; unstar removes it', async () => {
    localStorage.clear(); go('/calc-vat');
    const data = createAppData();
    const vip = data.vip as InMemoryVipService;
    vip.members.set('v@x.co', new Date(Date.now() + 86400000).toISOString());
    await vip.sendLink('v@x.co', '/vip'); vip.openLink();
    localStorage.setItem('aummondex.vip.auth', 'session');
    const u = userEvent.setup();
    render(<App data={data} />);
    const star = await screen.findByRole('button', { name: /ติดดาว เปอร์เซ็นต์ ส่วนลด VAT/ });
    expect(star.getAttribute('aria-pressed')).toBe('false');
    await u.click(star);
    expect(screen.getByRole('button', { name: /เอา เปอร์เซ็นต์ ส่วนลด VAT ออกจากรายการโปรด/ }).getAttribute('aria-pressed')).toBe('true');
    expect(JSON.parse(localStorage.getItem('aummondex.favtools')!)).toEqual(['calc-percent']);
    cleanup(); go('/');
    render(<App data={data} />);
    const strip = await screen.findByRole('region', { name: 'รายการโปรดของคุณ' });
    await u.click(within(strip).getByRole('link', { name: /เปอร์เซ็นต์ ส่วนลด VAT/ }));
    expect(location.pathname).toBe('/calc-percent');
    await u.click(await screen.findByRole('button', { name: /ออกจากรายการโปรด/ }));
    cleanup(); go('/');
    render(<App data={data} />);
    await screen.findAllByRole('link');
    expect(screen.queryByRole('region', { name: 'รายการโปรดของคุณ' })).toBeNull();
    localStorage.clear();
  });
});

describe('Bill split (itemized)', () => {
  it('adds people first, then items shared by chosen people; totals add up', async () => {
    go('/calc-split');
    const u = userEvent.setup();
    render(<App data={createAppData()} />);
    const name = await screen.findByRole('textbox', { name: 'ชื่อ' });
    
    for (const n of ['เอ', 'บี', 'ซี']) { await u.type(name, n); await u.keyboard('{Enter}'); }
    expect(within(screen.getByRole('list', { name: 'รายชื่อ' })).getAllByRole('listitem')).toHaveLength(3);
    await u.click(screen.getByRole('button', { name: 'เพิ่มรายการ' }));
    await u.type(screen.getByRole('textbox', { name: 'ชื่อรายการที่ 1' }), 'ส้มตำ');
    await u.type(screen.getByRole('textbox', { name: 'ราคารายการที่ 1' }), '90');
    expect(within(screen.getByRole('group', { name: 'ใครหารรายการที่ 1' })).getByRole('button', { name: 'เอ' }).getAttribute('aria-pressed')).toBe('false');
    await u.click(within(screen.getByRole('group', { name: 'ใครหารรายการที่ 1' })).getByRole('button', { name: 'ทุกคน' }));
    await u.click(screen.getByRole('button', { name: 'เพิ่มรายการ' }));
    await u.type(screen.getByRole('textbox', { name: 'ราคารายการที่ 2' }), '80');
    const who2 = screen.getByRole('group', { name: 'ใครหารรายการที่ 2' });
    await u.click(within(who2).getByRole('button', { name: 'ซี' }));
    const result = screen.getByRole('region', { name: /แต่ละคนจ่าย/ });
    const amount = (n: string) => within(result).getByText(n).parentElement!.textContent;
    expect(amount('เอ')).toMatch('30.00 บาท');
    expect(amount('ซี')).toMatch('110.00 บาท');
    expect(within(result).getByText('รวมทั้งบิล').nextElementSibling!.textContent).toBe('170.00 บาท');
    await u.click(screen.getByRole('button', { name: 'ลบ บี' }));
    expect(within(result).queryByText('บี')).toBeNull();
    expect(localStorage.length).toBe(0);
  });

  it('optional service charge and VAT are added per person (existing formula), shown in the summary', async () => {
    go('/calc-split');
    const u = userEvent.setup();
    render(<App data={createAppData()} />);
    const name = await screen.findByRole('textbox', { name: 'ชื่อ' });
    for (const n of ['เอ', 'บี']) { await u.type(name, n); await u.keyboard('{Enter}'); }
    await u.click(screen.getByRole('button', { name: 'เพิ่มรายการ' }));
    await u.type(screen.getByRole('textbox', { name: 'ราคารายการที่ 1' }), '1000');
    await u.click(within(screen.getByRole('group', { name: 'ใครหารรายการที่ 1' })).getByRole('button', { name: 'ทุกคน' }));
    const result = screen.getByRole('region', { name: /แต่ละคนจ่าย/ });
    const grand = () => within(result).getByText('รวมทั้งบิล').nextElementSibling!.textContent;
    expect(grand()).toBe('1,000.00 บาท');
    await u.type(screen.getByRole('textbox', { name: 'ค่าบริการ (%)' }), '10');
    await u.type(screen.getByRole('textbox', { name: 'VAT (%)' }), '7');
    // 1000 × 1.10 × 1.07 = 1177 → 588.50 each
    expect(grand()).toBe('1,177.00 บาท');
    expect(within(result).getByText('เอ').parentElement!.textContent).toMatch('588.50 บาท');
    expect(within(result).getByText('ค่าบริการ 10%').nextElementSibling!.textContent).toBe('100.00 บาท');
    expect(within(result).getByText('VAT 7%').nextElementSibling!.textContent).toBe('77.00 บาท');
    await u.clear(screen.getByRole('textbox', { name: 'VAT (%)' }));
    await u.type(screen.getByRole('textbox', { name: 'VAT (%)' }), '150');
    expect(screen.getByText('ใส่ 0–100')).toBeTruthy();
    expect(within(result).getByRole('alert').textContent).toMatch('ค่าบริการ/VAT ต้องอยู่ระหว่าง 0–100%');
  });

  it('equal-split mode keeps the generic calculator', async () => {
    go('/calc-split');
    const u = userEvent.setup();
    render(<App data={createAppData()} />);
    await u.click(await screen.findByRole('tab', { name: /หารเท่ากัน/ }));
    expect(await screen.findByLabelText(/ยอดรวม/)).toBeTruthy();
  });
});

describe('Settings: sound', () => {
  it('toggles button sounds and background music; remembered per device', async () => {
    localStorage.clear();
    const u = userEvent.setup();
    render(<App data={createAppData()} />);
    await u.click(screen.getByRole('button', { name: 'ตั้งค่า' }));
    const dlg = screen.getByRole('dialog', { name: 'ตั้งค่า' });
    const click = within(dlg).getByRole('switch', { name: /เสียงกดปุ่ม/ }), music = within(dlg).getByRole('switch', { name: /เพลงพื้นหลัง/ });
    expect(click.getAttribute('aria-checked')).toBe('true');   // on by default
    expect(music.getAttribute('aria-checked')).toBe('false');  // off by default
    await u.click(click); await u.click(music);
    expect(click.getAttribute('aria-checked')).toBe('false');
    expect(music.getAttribute('aria-checked')).toBe('true');
    expect(localStorage.getItem('aummondex.sound.click')).toBe('0');
    expect(localStorage.getItem('aummondex.sound.ambient')).toBe('1');
    await u.click(music);
    expect(localStorage.getItem('aummondex.sound.ambient')).toBe('0');
    localStorage.clear();
  });
});

describe('Feedback (header icon)', () => {
  it('sends a suggestion with the current page and shows how many are left today', async () => {
    go('/calc-vat');
    const u = userEvent.setup();
    const data = createAppData();
    render(<App data={data} />);
    await u.click(screen.getByRole('button', { name: 'ส่งความคิดเห็น' }));
    const dialog = screen.getByRole('dialog', { name: 'ส่งความคิดเห็น' });
    await u.click(within(dialog).getByRole('radio', { name: /ขอเครื่องมือใหม่/ }));
    await u.click(screen.getByRole('button', { name: 'ส่งให้ทีมงาน' }));
    expect(within(dialog).getByRole('alert').textContent).toMatch(/อย่างน้อย/); // empty message is rejected locally
    await u.type(within(dialog).getByLabelText('รายละเอียด'), 'อยากได้เครื่องมือแปลงสกุลเงิน');
    await u.click(screen.getByRole('button', { name: 'ส่งให้ทีมงาน' }));
    expect(await screen.findByText('ได้รับแล้ว ขอบคุณมาก!')).toBeTruthy();
    expect(screen.getByText(/ส่งได้อีก 9 ครั้ง/)).toBeTruthy();
    expect((data.feedback as unknown as { items: unknown[] }).items).toEqual([
      { kind: 'new_tool', message: 'อยากได้เครื่องมือแปลงสกุลเงิน', contact: '', page: '/calc-percent' },
    ]);
  });

  it('explains the daily limit when the server refuses', async () => {
    const u = userEvent.setup();
    const data = { ...createAppData(), feedback: new InMemoryFeedbackSender(0) };
    render(<App data={data} />);
    await u.click(screen.getByRole('button', { name: 'ส่งความคิดเห็น' }));
    await u.type(screen.getByLabelText('รายละเอียด'), 'ข้อความทดสอบ');
    await u.click(screen.getByRole('button', { name: 'ส่งให้ทีมงาน' }));
    expect(await screen.findByText(/วันนี้ส่งครบ 10 ครั้งแล้ว/)).toBeTruthy();
  });
});

describe('In-app browser banner', () => {
  it('shows only inside social apps, copies the link, can be dismissed', async () => {
    const real = navigator.userAgent;
    const set = (v: string) => Object.defineProperty(navigator, 'userAgent', { value: v, configurable: true });
    const { unmount } = render(<App data={createAppData()} />);
    expect(screen.queryByRole('region', { name: 'แนะนำให้เปิดในเบราว์เซอร์' })).toBeNull();
    unmount();
    set('Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) Mobile/15E148 Instagram 330.0');
    sessionStorage.clear();
    try {
      const u = userEvent.setup();
      render(<App data={createAppData()} />);
      const bar = screen.getByRole('region', { name: 'แนะนำให้เปิดในเบราว์เซอร์' });
      expect(bar.textContent).toMatch(/เปิดใน Safari เพื่อแชร์และติดตั้งได้เต็มที่/);
      await u.click(within(bar).getByRole('button', { name: 'คัดลอกลิงก์' }));
      expect(await navigator.clipboard.readText()).toBe(location.href);
      expect(screen.getByText(/ใน Safari แล้วกดติดตั้งอีกครั้ง/)).toBeTruthy(); // install card explains the hop
      await u.click(within(bar).getByRole('button', { name: 'ปิดแถบแนะนำ' }));
      expect(screen.queryByRole('region', { name: 'แนะนำให้เปิดในเบราว์เซอร์' })).toBeNull();
    } finally { set(real); }
  });
});

describe('Score counter', () => {
  it('adds players and bumps scores with +/−', async () => {
    go('/random-score');
    const u = userEvent.setup();
    render(<App data={createAppData()} />);
    const name = await screen.findByRole('textbox', { name: 'ชื่อผู้เล่น' });
    for (const n of ['เอ', 'บี']) { await u.type(name, n); await u.keyboard('{Enter}'); }
    await u.click(screen.getByRole('button', { name: 'เพิ่มคะแนน เอ' }));
    await u.click(screen.getByRole('button', { name: 'เพิ่มคะแนน เอ' }));
    await u.click(screen.getByRole('button', { name: 'ลบคะแนน บี' }));
    expect(screen.getByLabelText('คะแนน เอ').textContent).toBe('2');
    expect(screen.getByLabelText('คะแนน บี').textContent).toBe('-1');
    await u.click(screen.getByRole('button', { name: '5' }));
    await u.click(screen.getByRole('button', { name: 'เพิ่มคะแนน บี' }));
    expect(screen.getByLabelText('คะแนน บี').textContent).toBe('4');
    await u.type(screen.getByRole('textbox', { name: 'กดทีละ (กรอกเอง)' }), '20');
    await u.click(screen.getByRole('button', { name: 'เพิ่มคะแนน บี' }));
    expect(screen.getByLabelText('คะแนน บี').textContent).toBe('24');
    await u.click(screen.getByRole('button', { name: 'รีเซ็ตคะแนน' }));
    await u.click(screen.getByRole('button', { name: 'ยกเลิก' })); // confirmation guards accidental reset
    expect(screen.getByLabelText('คะแนน บี').textContent).toBe('24');
    await u.click(screen.getByRole('button', { name: 'รีเซ็ตคะแนน' }));
    await u.click(screen.getByRole('button', { name: 'รีเซ็ต' }));
    expect(screen.getByLabelText('คะแนน เอ').textContent).toBe('0');
    expect(screen.getByLabelText('คะแนน บี').textContent).toBe('0');
  });
});

describe('UI/UX refinement', () => {
  it('settings: grouped sections and reset to default', async () => {
    const u = userEvent.setup();
    render(<App data={createAppData()} />);
    await u.click(screen.getByRole('button', { name: 'ตั้งค่า' }));
    const dlg = screen.getByRole('dialog', { name: 'ตั้งค่า' });
    for (const n of ['การแสดงผล', 'หน้าตาเครื่องมือ', 'ทั่วไป', 'VIP']) expect(within(dlg).getByRole('region', { name: n })).toBeTruthy();
    await u.click(within(dlg).getByRole('radio', { name: /มืด/ }));
    expect(document.documentElement.dataset.mode).toBe('dark');
    await u.click(within(dlg).getByRole('button', { name: 'ค่าเริ่มต้น' }));
    expect(document.documentElement.dataset.mode).toBeUndefined();
  });

  it('search finds tools by their category name and shows where they live', async () => {
    const u = userEvent.setup();
    render(<App data={createAppData()} />);
    await u.type(screen.getByRole('searchbox', { name: 'ค้นหาเครื่องมือ' }), 'เครื่องคำนวณ');
    const kids = appCategories.filter((c) => c.parent === 'calculators');
    expect(cardLinks().length).toBeGreaterThanOrEqual(kids.length);
    expect(screen.getByText(/^พบ \d+ รายการ$/)).toBeTruthy();
  });

  it('tool pages show a breadcrumb back to home', async () => {
    const u = userEvent.setup();
    render(<App data={createAppData()} />);
    await u.click(within(region('เลือกหมวดหมู่')).getByRole('link', { name: /เครื่องคำนวณ/ }));
    await u.click(cardLinks('เครื่องคำนวณ')[0]!);
    const nav = screen.getByRole('navigation', { name: 'breadcrumb' });
    expect(within(nav).getAllByRole('link').map((a) => a.textContent)).toEqual(['หน้าแรก', 'เครื่องคำนวณ']);
  });
});

describe('App shell navigation', () => {
  const mainNav = () => screen.getByRole('navigation', { name: 'เมนูหลัก' });
  it('bottom nav: 4 tabs, SPA navigation and active state (tools live under หมวดหมู่)', async () => {
    const u = userEvent.setup(); localStorage.clear(); go('/');
    render(<App data={createAppData()} />);
    const tabs = within(mainNav()).getAllByRole('link');
    expect(tabs.map((a) => a.textContent)).toEqual(['หน้าแรก', 'หมวดหมู่', 'รายการโปรด', 'เพิ่มเติม']);
    expect(within(mainNav()).getByRole('link', { name: 'หน้าแรก' }).getAttribute('aria-current')).toBe('page');
    await u.click(within(mainNav()).getByRole('link', { name: 'หมวดหมู่' }));
    expect(location.pathname).toBe('/categories');
    expect(await screen.findByRole('heading', { level: 1, name: 'หมวดหมู่ทั้งหมด' })).toBeTruthy();
    await u.click(screen.getAllByRole('link', { name: /เครื่องคำนวณ/ })[0]!);
    expect(location.pathname).toBe('/calculators');
    expect(within(mainNav()).getByRole('link', { name: 'หมวดหมู่' }).getAttribute('aria-current')).toBe('page');
    await u.click(within(mainNav()).getByRole('link', { name: 'เพิ่มเติม' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'เพิ่มเติม' })).toBeTruthy();
    expect(within(screen.getByRole('region', { name: 'เพิ่มเติม' })).getByRole('link', { name: /นโยบายความเป็นส่วนตัว/ })).toBeTruthy();
  });

  it('favorites tab respects the VIP perk (locked for non-VIP, never unlocked)', async () => {
    localStorage.clear(); go('/favorites');
    render(<App data={createAppData()} />);
    expect(await screen.findByText('รายการโปรดสำหรับสมาชิก VIP')).toBeTruthy();
  });

  it('favorites tab lists starred tools for VIP (promo) with an empty state', async () => {
    localStorage.clear(); go('/favorites');
    const data = createAppData();
    (data.vip as InMemoryVipService).promo = { perks: ['favorites'], until: new Date(Date.now() + 86400000).toISOString(), hidePayment: true };
    render(<App data={data} />);
    expect(await screen.findByText('ยังไม่มีรายการโปรด')).toBeTruthy();
  });

  it('app page paths never collide with registry ids', () => {
    for (const p of ['categories', 'favorites', 'more', 'settings', 'privacy', 'terms', 'vip']) expect(appCategories.some((c) => c.id === p)).toBe(false);
  });

  it('typing hides the bottom nav (data-typing on <html>)', async () => {
    const u = userEvent.setup(); go('/');
    render(<App data={createAppData()} />);
    await u.click(screen.getByRole('searchbox', { name: 'ค้นหาเครื่องมือ' }));
    expect(document.documentElement.dataset.typing).toBe('');
    await u.click(document.body);
    await new Promise((r) => setTimeout(r, 0));
    expect(document.documentElement.dataset.typing).toBeUndefined();
  });
});

describe('Mobile app header (< 768px)', () => {
  beforeEach(() => {
    window.matchMedia = ((q: string) => ({ matches: q.includes('max-width: 767px'), media: q, addEventListener() {}, removeEventListener() {} })) as unknown as typeof window.matchMedia;
  });
  afterEach(() => { delete (window as { matchMedia?: unknown }).matchMedia; });

  it('home: search lives in the page (not the sticky header); category grid; ดูทั้งหมด → /categories', async () => {
    const u = userEvent.setup(); go('/');
    render(<App data={createAppData()} />);
    const header = screen.getAllByRole('banner')[0]!;
    expect(within(header).queryByRole('searchbox')).toBeNull();
    expect(within(screen.getByRole('main')).getByRole('searchbox', { name: 'ค้นหาเครื่องมือ' })).toBeTruthy();
    await u.click(screen.getByRole('link', { name: 'ดูทั้งหมด ›' }));
    expect(location.pathname).toBe('/categories');
  });

  it('inner pages: ← goes up one level, 🔍 returns home and focuses search', async () => {
    const u = userEvent.setup(); go('/calc-split');
    render(<App data={createAppData()} />);
    const header = screen.getAllByRole('banner')[0]!;
    expect(within(header).getByText('หารบิล')).toBeTruthy();
    await u.click(within(header).getByRole('button', { name: 'ย้อนกลับ' }));
    expect(location.pathname).toBe('/calculators');
    await u.click(within(screen.getAllByRole('banner')[0]!).getByRole('button', { name: /ค้นหาเครื่องมือ/ }));
    expect(location.pathname).toBe('/');
    await new Promise((r) => setTimeout(r, 0));
    expect(document.activeElement).toBe(screen.getByRole('searchbox', { name: 'ค้นหาเครื่องมือ' }));
  });
});

describe('Mobile tool page (< 768px)', () => {
  beforeEach(() => {
    window.matchMedia = ((q: string) => ({ matches: q.includes('max-width: 767px'), media: q, addEventListener() {}, removeEventListener() {} })) as unknown as typeof window.matchMedia;
  });
  afterEach(() => { delete (window as { matchMedia?: unknown }).matchMedia; });

  it('☆ moves to the top bar (one star only), still VIP-gated', async () => {
    localStorage.clear(); go('/calc-split');
    render(<App data={createAppData()} />);
    const stars = await screen.findAllByRole('link', { name: /ติดดาว หารบิล \(VIP\)/ });
    expect(stars).toHaveLength(1);
    expect(screen.getAllByRole('banner')[0]!.contains(stars[0]!)).toBe(true);
  });
});

describe('Settings page', () => {
  it('/settings shows the full panel; changes apply instantly; VIP options stay locked', async () => {
    const u = userEvent.setup(); localStorage.clear(); go('/settings');
    render(<App data={createAppData()} />);
    expect(await screen.findByRole('heading', { level: 1, name: 'ตั้งค่า' })).toBeTruthy();
    const main = screen.getByRole('main');
    await u.click(within(main).getByRole('radio', { name: /มืด/ }));
    expect(document.documentElement.dataset.mode).toBe('dark');
    await u.click(within(main).getByRole('radio', { name: 'ม่วง (VIP)' }));
    expect(document.documentElement.dataset.theme ?? 'blue').toBe('blue');
    expect(within(main).getByText(/ยังไม่ได้เป็น VIP/)).toBeTruthy();
    await u.click(within(main).getByRole('button', { name: 'ค่าเริ่มต้น' }));
    expect(document.documentElement.dataset.mode).toBeUndefined();
  });

  it('mobile: header ⚙ and More → ตั้งค่า go to /settings', async () => {
    window.matchMedia = ((q: string) => ({ matches: q.includes('max-width: 767px'), media: q, addEventListener() {}, removeEventListener() {} })) as unknown as typeof window.matchMedia;
    try {
      const u = userEvent.setup(); go('/');
      render(<App data={createAppData()} />);
      await u.click(screen.getByRole('button', { name: 'ตั้งค่า' }));
      expect(location.pathname).toBe('/settings');
      go('/more'); cleanup(); render(<App data={createAppData()} />);
      await u.click(await screen.findByRole('link', { name: /ตั้งค่า/ }));
      expect(location.pathname).toBe('/settings');
    } finally { delete (window as { matchMedia?: unknown }).matchMedia; }
  });
});

describe('404 SEO', () => {
  it('the app 404 page is noindex; other pages are indexable', async () => {
    const u = userEvent.setup(); go('/no-such-page');
    render(<App data={createAppData()} />);
    await screen.findByText('ไม่พบหน้านี้', { selector: 'p' });
    expect(document.querySelector('meta[name="robots"]')?.getAttribute('content')).toBe('noindex');
    await u.click(screen.getByRole('button', { name: 'กลับหน้าแรก' }));
    expect(document.querySelector('meta[name="robots"]')).toBeNull();
  });
});
