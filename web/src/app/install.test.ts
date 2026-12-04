import { describe, expect, it } from 'vitest';
import { externalUrl, inAppBrowser } from './install';

const IG_IOS = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 330.0.0';
const FB_AND = 'Mozilla/5.0 (Linux; Android 14; SM-S918B) AppleWebKit/537.36 Chrome/126.0 Mobile Safari/537.36 [FB_IAB/FB4A;FBAV/470.0;]';
const LINE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari Line/14.9.0';
const SAFARI = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 Version/17.5 Mobile/15E148 Safari/604.1';

describe('in-app browser', () => {
  it('detects social apps but not real browsers', () => {
    expect(inAppBrowser(IG_IOS)).toBe('Instagram');
    expect(inAppBrowser(FB_AND)).toBe('Facebook');
    expect(inAppBrowser(LINE)).toBe('LINE');
    expect(inAppBrowser(SAFARI)).toBeNull();
  });
  it('builds the hop to the real browser per platform', () => {
    const href = 'https://aum-mon-dex.vercel.app/calc-vat?x=1';
    expect(externalUrl(href, LINE)).toEqual({ url: 'https://aum-mon-dex.vercel.app/calc-vat?x=1&openExternalBrowser=1', manual: false });
    const a = externalUrl(href, FB_AND);
    expect(a.manual).toBe(false);
    expect(a.url).toMatch(/^intent:\/\/aum-mon-dex\.vercel\.app\/calc-vat\?x=1#Intent;scheme=https;package=com\.android\.chrome;S\.browser_fallback_url=https%3A/);
    expect(externalUrl(href, IG_IOS)).toEqual({ url: 'x-safari-https://aum-mon-dex.vercel.app/calc-vat?x=1', manual: true });
  });
});
