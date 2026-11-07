import AsyncStorage from '@react-native-async-storage/async-storage';

const WEATHER_CACHE_KEY = 'ligtas:weather:balagtas:v1';
const WEATHER_CACHE_TTL_MS = 15 * 60 * 1000;
const BALAGTAS = { latitude: 14.8155, longitude: 120.9144 };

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
};

type WeatherCache = Omit<BalagtasWeather, 'cached'>;

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function describeWeather(code: number): Pick<BalagtasWeather, 'condition' | 'icon'> {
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

async function readCache(): Promise<WeatherCache | null> {
  try {
    const raw = await AsyncStorage.getItem(WEATHER_CACHE_KEY);
    if (!raw) return null;
    const value = JSON.parse(raw) as Partial<WeatherCache>;
    if (
      !isFiniteNumber(value.temperatureC) || !isFiniteNumber(value.feelsLikeC) ||
      !isFiniteNumber(value.humidityPercent) || !isFiniteNumber(value.precipitationMm) ||
      !isFiniteNumber(value.windSpeedKmh) || !isFiniteNumber(value.weatherCode) ||
      typeof value.observedAt !== 'string' || !isFiniteNumber(value.fetchedAt)
    ) return null;
    return value as WeatherCache;
  } catch {
    return null;
  }
}

export async function readCachedBalagtasWeather(): Promise<BalagtasWeather | null> {
  const cache = await readCache();
  return cache ? { ...cache, cached: true } : null;
}

export async function refreshBalagtasWeather(force = false): Promise<BalagtasWeather | null> {
  const cache = await readCache();
  if (!force && cache && Date.now() - cache.fetchedAt < WEATHER_CACHE_TTL_MS) {
    return { ...cache, cached: true };
  }

  const query = new URLSearchParams({
    latitude: String(BALAGTAS.latitude),
    longitude: String(BALAGTAS.longitude),
    current: 'temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,weather_code,wind_speed_10m',
    timezone: 'Asia/Manila',
  });

  try {
    const response = await fetch(`https://api.open-meteo.com/v1/forecast?${query.toString()}`);
    if (!response.ok) throw new Error(`Weather service returned ${response.status}`);
    const payload = await response.json() as {
      current?: Record<string, unknown>;
    };
    const current = payload.current;
    if (!current || !isFiniteNumber(current.temperature_2m) || !isFiniteNumber(current.apparent_temperature) ||
      !isFiniteNumber(current.relative_humidity_2m) || !isFiniteNumber(current.precipitation) ||
      !isFiniteNumber(current.weather_code) || !isFiniteNumber(current.wind_speed_10m) ||
      typeof current.time !== 'string') {
      throw new Error('Weather response was incomplete');
    }

    const description = describeWeather(current.weather_code);
    const fresh: WeatherCache = {
      temperatureC: current.temperature_2m,
      feelsLikeC: current.apparent_temperature,
      humidityPercent: current.relative_humidity_2m,
      precipitationMm: current.precipitation,
      windSpeedKmh: current.wind_speed_10m,
      weatherCode: current.weather_code,
      condition: description.condition,
      icon: description.icon,
      observedAt: current.time,
      fetchedAt: Date.now(),
    };
    await AsyncStorage.setItem(WEATHER_CACHE_KEY, JSON.stringify(fresh));
    return { ...fresh, cached: false };
  } catch {
    return cache ? { ...cache, cached: true } : null;
  }
}
