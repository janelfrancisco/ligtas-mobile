import Svg, { Circle, G, Path } from 'react-native-svg';

/** Local artwork follows the existing weather icon mapping; no image downloads. */
export function WeatherArtwork({ icon, fog = false }: { icon?: string; fog?: boolean }) {
  const sunny = icon === 'sunny-outline';
  const partial = icon === 'partly-sunny-outline';
  const rain = icon === 'rainy-outline';
  const storm = icon === 'thunderstorm-outline';
  const snow = icon === 'snow-outline';
  return <Svg width={68} height={68} viewBox="0 0 80 80" accessible={false}>
    {(sunny || partial) ? <G>
      <Circle cx={sunny ? 40 : 29} cy={sunny ? 39 : 28} r={sunny ? 18 : 14} fill="#FFD45C" />
      <Path d={sunny ? 'M40 10v6m0 46v6M11 39h6m46 0h6M19 18l5 5m32 32 5 5M19 60l5-5m32-32 5-5' : 'M29 7v4M8 28h4M14 13l3 3M45 12l-3 3'} stroke="#FFD45C" strokeWidth={4} strokeLinecap="round" />
    </G> : null}
    {!sunny ? <G>
      <Path d="M21 54C9 54 8 36 20 33c0-18 27-24 34-6 18-2 23 27 5 27Z" fill="#F3F8FF" />
      <Path d="M21 54h38c8 0 13-6 13-13-4 5-8 7-15 7H19c-3 0-6-1-8-3 1 5 5 9 10 9Z" fill="#C9DDF3" />
    </G> : null}
    {fog ? <Path d="M16 62h48M23 70h34" stroke="#DCEBFA" strokeWidth={3} strokeLinecap="round" /> : null}
    {rain ? <Path d="m25 61-4 9m21-9-4 9m21-9-4 9" stroke="#79CFFF" strokeWidth={4} strokeLinecap="round" /> : null}
    {storm ? <Path d="m42 50-11 15h9l-4 13 17-19H42l5-9Z" fill="#FFD45C" /> : null}
    {snow ? <G stroke="#BDE8FF" strokeWidth={2} strokeLinecap="round">
      <Path d="M25 61v12m-5-9 10 6m-10 0 10-6M54 61v12m-5-9 10 6m-10 0 10-6" />
    </G> : null}
  </Svg>;
}
