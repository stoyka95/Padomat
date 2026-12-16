import { describe, expect, it } from 'vitest';
import { MemoryNameStore, PadomatEngine } from '@padomat/core';
import { createApp, createDefaultHooks } from '@padomat/server';

const engine = new PadomatEngine({ store: new MemoryNameStore() });
const app = createApp({ engine });

describe('Legacy /api compatibility (TECH.md 4.3)', () => {
  const cases: Array<[string, string]> = [
    ['pad=5&jmeno=Petr Svoboda', 'pane Svobodo'],
    ['pad=5&jmeno=Jana Nováková', 'paní Nováková'],
    ['pad=5&jmeno=Tomáš Dvořák', 'pane Dvořáku'],
    ['pad=0&jmeno=Jana Nováková', 'f'],
    ['pad=5&jmeno=Tomáš Dvořák&osloveni-muze=Milý', 'Milý Dvořáku'],
    ['pad=5&jmeno=Jana Nováková&osloveni-zeny=Vážená paní', 'Vážená paní Nováková'],
    ['pad=5&jmeno=Tomáš Dvořák&pouzit-krestni=ano', 'pane Tomáši Dvořáku'],
    ['pad=5&jmeno=Tomáš Dvořák&pouzit-krestni=ano&pouzit-prijmeni=ne', 'pane Tomáši'],
    ['pad=5&jmeno=Tomáš Dvořák&pouzit-osloveni=s-titulem', 'Dvořáku'],
    ['pad=5&jmeno=Ing. Pavel Beneš&pouzit-osloveni=s-titulem', 'pane inženýre'],
    ['pad=5&jmeno=Ing. Pavel Beneš&pouzit-titul=ano', 'pane inženýre Beneši'],
    ['pad=5&jmeno=Ing. Pavel Beneš&pouzit-titul=ne', 'pane Beneši'],
    ['pad=5&jmeno=Ing. Pavel Beneš&pouzit-titul=zkratka', 'pane Ing. Beneši'],
    ['pad=5&jmeno=Tomáš Dvořák&privlastnovaci-rod=muzsky-n', 'Dvořákův'],
    ['pad=5&jmeno=Tomáš Dvořák&privlastnovaci-rod=zensky-mn', 'Dvořákovy'],
    ['pad=5&jmeno=Beta Trade, s.r.o.', 'vážení'],
    ['pad=5&jmeno=Beta Trade, s.r.o.&osloveni-firmy=Vážení partneři', 'Vážení partneři'],
    ['pad=5&jmeno=Jana Nováková|Tomáš Dvořák', 'paní Nováková|pane Dvořáku'],
  ];

  it.each(cases)('GET /api?%s -> %s', async (query, expected) => {
    const res = await app.request(`/api?${query}`);
    expect(res.status).toBe(200);
    expect(await res.text()).toBe(expected);
  });

  it('supports format=json on legacy endpoint', async () => {
    const res = await app.request('/api?pad=5&format=json&jmeno=Jana%20Nov%C3%A1kov%C3%A1|Tom%C3%A1%C5%A1%20Dvo%C5%99%C3%A1k');
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual([
      { dotaz: 'Jana Nováková', odpoved: 'paní Nováková' },
      { dotaz: 'Tomáš Dvořák', odpoved: 'pane Dvořáku' },
    ]);
  });

  it('returns legacy error codes 1, 4, 5, 6, 7, 8', async () => {
    const protectedApp = createApp({
      engine,
      hooks: createDefaultHooks({ authMode: 'static-key', staticKey: 'secret-123' }),
    });

    // 1: invalid/missing key
    expect(await (await protectedApp.request('/api?pad=5&jmeno=Tomáš Dvořák')).text()).toBe('1');
    expect(await (await protectedApp.request('/api?klic=secret-123&pad=5&jmeno=Tomáš Dvořák')).text()).toBe('pane Dvořáku');

    // 4: invalid pad
    expect(await (await app.request('/api?pad=9&jmeno=Tomáš Dvořák')).text()).toBe('4');

    // 5: empty jmeno
    expect(await (await app.request('/api?pad=5&jmeno=')).text()).toBe('5');

    // 6: missing required param
    expect(await (await app.request('/api?pad=5')).text()).toBe('6');

    // 7: not a name (email / digits)
    expect(await (await app.request('/api?pad=5&jmeno=info@example.com')).text()).toBe('7');

    // 8: company outside 5th case
    expect(await (await app.request('/api?pad=2&jmeno=Beta Trade, s.r.o.')).text()).toBe('8');
  });
});

describe('API v1 (/v1/decline, /healthz & / playground)', () => {
  it('serves local playground HTML on GET /', async () => {
    const res = await app.request('/');
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toContain('text/html');
    const html = await res.text();
    expect(html).toContain('pádomat');
    expect(html).toContain('01 / HŘIŠTĚ');
  });

  it('returns healthz status', async () => {
    const res = await app.request('/healthz');
    expect(res.status).toBe(200);
    const body = (await res.json()) as { status: string };
    expect(body.status).toBe('ok');
  });

  it('declines batch via POST /v1/decline', async () => {
    const res = await app.request('/v1/decline', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        names: [
          { name: 'Ing. Pavel Beneš', gender: null },
          { name: 'Jana Nováková', gender: 'f' },
        ],
        case: 5,
      }),
    });
    expect(res.status).toBe(200);
    const body = (await res.json()) as {
      results: Array<{ input: string; output: string; gender: string; type: string }>;
    };
    expect(body.results).toHaveLength(2);
    expect(body.results[0]?.output).toBe('pane inženýre');
    expect(body.results[1]?.output).toBe('paní Nováková');
  });

  it('enforces 401 on static-key auth and 400 on invalid payload', async () => {
    const protectedApp = createApp({
      engine,
      hooks: createDefaultHooks({ authMode: 'static-key', staticKey: 'secret-123' }),
    });

    const unauth = await protectedApp.request('/v1/decline', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ names: [{ name: 'Tomáš Dvořák' }], case: 5 }),
    });
    expect(unauth.status).toBe(401);

    const bad = await app.request('/v1/decline', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ names: [], case: 99 }),
    });
    expect(bad.status).toBe(400);
  });

  it('supports explicit gender override in legacy /api (pohlavi) and POST /v1/decline', async () => {
    // Legacy numeric and alias gender values
    expect(await (await app.request('/api?pad=5&jmeno=Alex Novák&pohlavi=2')).text()).toBe('pane Nováku');
    expect(await (await app.request('/api?pad=5&jmeno=Alex Novák&pohlavi=1')).text()).toBe('paní Novák');
    expect(await (await app.request('/api?pad=5&jmeno=Alex Novák&pohlavi=m')).text()).toBe('pane Nováku');
    expect(await (await app.request('/api?pad=5&jmeno=Alex Novák&pohlavi=f')).text()).toBe('paní Novák');

    // v1 top-level gender override
    const v1Top = await app.request('/v1/decline', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        names: [{ name: 'Alex Novák' }],
        case: 5,
        gender: 'm',
      }),
    });
    expect(v1Top.status).toBe(200);
    const body = (await v1Top.json()) as { results: Array<{ output: string; gender: string }> };
    expect(body.results[0]?.gender).toBe('m');
    expect(body.results[0]?.output).toBe('pane Nováku');
  });

  it('handles all pouzit-titul modes consistently even with pouzit-krestni=ano and post-name titles', async () => {
    // bez-jmena (standalone) keeps standalone title even when pouzit-krestni=ano
    expect(
      await (await app.request('/api?pad=5&jmeno=Ing. Pavel Beneš&pouzit-krestni=ano&pouzit-titul=bez-jmena')).text(),
    ).toBe('pane inženýre');
    expect(
      await (await app.request('/api?pad=5&jmeno=Ing. Pavel Beneš&pouzit-krestni=ano&pouzit-titul=ano')).text(),
    ).toBe('pane inženýre Pavle Beneši');
    expect(
      await (await app.request('/api?pad=5&jmeno=Ing. Pavel Beneš&pouzit-krestni=ano&pouzit-titul=zkratka')).text(),
    ).toBe('pane Ing. Pavle Beneši');
    expect(
      await (await app.request('/api?pad=5&jmeno=Ing. Pavel Beneš&pouzit-krestni=ano&pouzit-titul=ne')).text(),
    ).toBe('pane Pavle Beneši');
    // Post-name title abbreviation stays after the surname
    expect(
      await (await app.request('/api?pad=5&jmeno=Pavel Beneš, MBA&pouzit-titul=zkratka')).text(),
    ).toBe('pane Beneši, MBA');
  });
});
