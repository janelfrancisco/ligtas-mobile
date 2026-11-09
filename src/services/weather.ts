import AsyncStorage from '@react-native-async-storage/async-storage';

const WEATHER_CACHE_KEY = 'ligtas:weather:balagtas:v1';
const WEATHER_CACHE_TTL_MS = 15 * 60 * 1000;
const BALAGTAS = { latitude: 14.8155, longitude: 120.9144 } as const;

export type BalagtasWeather = {
  temperatureC: number;
  feelsLikeC: number;
  humidityPercent: number;
  precipitationMm: number;
  windSpeedKmh: number;
  condition: string;
  icon: string;
  weatherCode: number;
  observedAt: string;
  fetchedAt: number;
  cached: boolean;
  stale: boolean;
};

type WeatherCache = Omit<BalagtasWeather, 'cached' | 'stale'>;
type KeyValueStorage = Pick<typeof AsyncStorage, 'getItem' | 'setItem'>;

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function observationTime(value: string) {
  // Open-Meteo emits wall-clock values for the requested timezone without an
  // offset. Interpret those as Manila time so the device timezone is irrelevant.
  const normalized = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(value) ? value : `${value}+08:00`;
  return Date.parse(normalized);
}

export function describeWeather(code: number): Pick<BalagtasWeather, 'condition' | 'icon'> {
  if (code === 0) return { condition: 'Clear sky', icon: 'sunny-outline' };
  if (code === 1) return { condition: 'Mainly clear', icon: 'partly-sunny-outline' };
  if (code === 2) return { condition: 'Partly cloudy', icon: 'partly-sunny-outline' };
  if (code === 3) return { condition: 'Overcast', icon: 'cloudy-outline' };
  if (code === 45 || code === 48) return { condition: 'Fog', icon: 'cloudy-outline' };
  if (code >= 51 && code <= 57) return { condition: 'Drizzle', icon: 'rainy-outline' };
  if (code >= 61 && code <= 67) return { condition: 'Rain', icon: 'rainy-outline' };
  if (code >= 71 && code <= 77) return { condition: 'Snow', icon: 'snow-outline' };
  if (code >= 80 && code <= 82) return { condition: 'Rain showers', icon: 'rainy-outline' };
  if (code === 85 || code === 86) return { condition: 'Snow showers', icon: 'snow-outline' };
  if (code >= 95 && code <= 99) return { condition: 'Thunderstorm', icon: 'thunderstorm-outline' };
  return { condition: 'Current conditions', icon: 'cloud-outline' };
}

export function weatherRequestUrl() {
  const query = new URLSearchParams({
    latitude: String(BALAGTAS.latitude),
    longitude: String(BALAGTAS.longitude),
    current: 'temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,weather_code,wind_speed_10m',
    timezone: 'Asia/Manila',
  });
  return `https://api.open-meteo.com/v1/forecast?${query.toString()}`;
}

export function normalizeWeather(payload: unknown, fetchedAt: number): WeatherCache {
  const current = (payload as { current?: Record<string, unknown> } | null)?.current;
  if (!current || !isFiniteNumber(current.temperature_2m) || !isFiniteNumber(current.apparent_temperature) ||
    !isFiniteNumber(current.relative_humidity_2m) || !isFiniteNumber(current.precipitation) ||
    !isFiniteNumber(current.weather_code) || !Number.isInteger(current.weather_code) ||
    !isFiniteNumber(current.wind_speed_10m) || typeof current.time !== 'string' ||
    !Number.isFinite(observationTime(current.time))) {
    throw new Error('Weather response was incomplete.');
  }
  if (current.temperature_2m < -60 || current.temperature_2m > 65 || current.apparent_temperature < -80 ||
    current.apparent_temperature > 80 || current.relative_humidity_2m < 0 || current.relative_humidity_2m > 100 ||
    current.precipitation < 0 || current.wind_speed_10m < 0 || current.weather_code < 0 || current.weather_code > 99) {
    throw new Error('Weather response values were outside the expected range.');
  }
  const age = fetchedAt - observationTime(current.time);
  if (age > 2 * 60 * 60 * 1000 || age < -15 * 60 * 1000) {
    throw new Error('Weather response was not current.');
  }
  const described = describeWeather(current.weather_code);
  return {
    temperatureC: current.temperature_2m,
    feelsLikeC: current.apparent_temperature,
    humidityPercent: current.relative_humidity_2m,
    precipitationMm: current.precipitation,
    windSpeedKmh: current.wind_speed_10m,
    weatherCode: current.weather_code,
    condition: described.condition,
    icon: described.icon,
    observedAt: current.time,
    fetchedAt,
  };
}

function validCache(value: unknown): value is WeatherCache {
  if (!value || typeof value !== 'object') return false;
  const record = value as Partial<WeatherCache>;
  return [record.temperatureC, record.feelsLikeC, record.humidityPercent, record.precipitationMm,
    record.windSpeedKmh, record.weatherCode, record.fetchedAt].every(isFiniteNumber) &&
    typeof record.condition === 'string' && typeof record.icon === 'string' &&
    typeof record.observedAt === 'string' && Number.isFinite(observationTime(record.observedAt));
}

export function createBalagtasWeatherService(
  storage: KeyValueStorage = AsyncStorage,
  fetcher: typeof fetch = fetch,
  clock: () => number = Date.now,
) {
  let inFlight: Promise<BalagtasWeather | null> | null = null;

  async function readCachedWeather(): Promise<BalagtasWeather | null> {
    try {
      const raw = await storage.getItem(WEATHER_CACHE_KEY);
      if (!raw) return null;
      const value: unknown = JSON.parse(raw);
      return validCache(value) ? { ...value, cached: true, stale: false } : null;
    } catch {
      return null;
    }
  }

  async function refresh(force = false): Promise<BalagtasWeather | null> {
    const cached = await readCachedWeather();
    const now = clock();
    if (!force && cached && now - cached.fetchedAt < WEATHER_CACHE_TTL_MS) return cached;
    if (inFlight) return inFlight;

    inFlight = (async () => {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 8000);
      try {
        const response = await fetcher(weatherRequestUrl(), {
          signal: controller.signal,
          headers: { Accept: 'application/json' },
        });
        if (!response.ok) throw new Error('Weather service is unavailable.');
        const fresh = normalizeWeather(await response.json(), clock());
        await storage.setItem(WEATHER_CACHE_KEY, JSON.stringify(fresh));
        return { ...fresh, cached: false, stale: false };
      } catch {
        return cached ? { ...cached, cached: true, stale: true } : null;
      } finally {
        clearTimeout(timeout);
        inFlight = null;
      }
    })();
    return inFlight;
  }

  return { readCachedWeather, refresh };
}

const balagtasWeather = createBalagtasWeatherService();
export const readCachedBalagtasWeather = balagtasWeather.readCachedWeather;
export const refreshBalagtasWeather = balagtasWeather.refresh;
