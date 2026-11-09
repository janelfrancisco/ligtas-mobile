import assert from 'node:assert/strict';
import test from 'node:test';
import { createBalagtasWeatherService, normalizeWeather, weatherRequestUrl } from '../src/services/weather';

const payload = {
  current: {
    time: '2026-11-08T14:00:00Z', temperature_2m: 27, apparent_temperature: 30,
    relative_humidity_2m: 73, precipitation: 0, weather_code: 1, wind_speed_10m: 15,
  },
};

function memoryStorage() {
  const values = new Map<string, string>();
  return {
    values,
    getItem: async (key: string) => values.get(key) ?? null,
    setItem: async (key: string, value: string) => { values.set(key, value); },
  };
}

test('weather request is fixed to Balagtas and local Manila time', () => {
  const url = new URL(weatherRequestUrl());
  assert.equal(url.hostname, 'api.open-meteo.com');
  assert.equal(url.searchParams.get('latitude'), '14.8155');
  assert.equal(url.searchParams.get('longitude'), '120.9144');
  assert.equal(url.searchParams.get('timezone'), 'Asia/Manila');
});

test('weather normalizer reports only values supplied by the API', () => {
  const weather = normalizeWeather(payload, Date.parse('2026-11-08T14:01:00Z'));
  assert.equal(weather.condition, 'Mainly clear');
  assert.equal(weather.temperatureC, 27);
  assert.equal(weather.feelsLikeC, 30);
  assert.equal(weather.precipitationMm, 0);
  assert.throws(() => normalizeWeather({ current: { ...payload.current, temperature_2m: null } }, 1));
  assert.throws(() => normalizeWeather({ current: { ...payload.current, time: '2026-11-08T10:00:00Z' } }, Date.parse('2026-11-08T14:01:00Z')));
  assert.equal(normalizeWeather({ current: { ...payload.current, time: '2026-11-08T22:00' } }, Date.parse('2026-11-08T14:01:00Z')).temperatureC, 27);
});

test('weather refresh caches for fifteen minutes and marks offline fallback with its original time', async () => {
  const storage = memoryStorage();
  let now = Date.parse('2026-11-08T14:01:00Z');
  let calls = 0;
  let online = true;
  const fetcher = async () => {
    calls++;
    if (!online) throw new Error('offline');
    return new Response(JSON.stringify(payload), { status: 200, headers: { 'Content-Type': 'application/json' } });
  };
  const weather = createBalagtasWeatherService(storage, fetcher as typeof fetch, () => now);

  const first = await weather.refresh();
  assert.equal(first?.cached, false);
  assert.equal(first?.stale, false);
  now += 14 * 60 * 1000;
  const withinTtl = await weather.refresh();
  assert.equal(withinTtl?.cached, true);
  assert.equal(calls, 1);

  now += 2 * 60 * 1000;
  online = false;
  const offline = await weather.refresh();
  assert.equal(offline?.stale, true);
  assert.equal(offline?.fetchedAt, first?.fetchedAt);
  assert.equal(calls, 2);
});

test('weather does not invent a reading when both network and cache are unavailable', async () => {
  const weather = createBalagtasWeatherService(memoryStorage(), async () => { throw new Error('offline'); });
  assert.equal(await weather.refresh(), null);
});
