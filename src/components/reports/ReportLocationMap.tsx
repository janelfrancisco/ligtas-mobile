import { useEffect, useRef, useState } from 'react';
import { Linking, StyleSheet } from 'react-native';
import { WebView } from 'react-native-webview';
import { BALAGTAS_BOUNDARY } from '@/services/balagtasBoundary';
import { buildMobileMapDocument, mapScriptData } from '@/services/mobileMapDocument';
import { hasReportPoint, type ReportLocation, type Point } from '@/services/reportLocations';
const source = { html: buildMobileMapDocument(BALAGTAS_BOUNDARY, { reportPicker: true }), baseUrl: 'https://ligtas-d7a4c.firebaseapp.com/' };
export type ReportMapProps = { value: ReportLocation; onPoint: (point: Point) => void; onError: (message: string) => void };
export function ReportLocationMap({ value, onPoint, onError }: ReportMapProps) {
  const map = useRef<WebView>(null); const [ready, setReady] = useState(false);
  useEffect(() => { if (ready) map.current?.injectJavaScript('window.setReportPoint(' + mapScriptData(hasReportPoint(value) ? { latitude: value.latitude, longitude: value.longitude } : null) + ');true;'); }, [ready, value]);
  return <WebView ref={map} source={source} style={styles.map} originWhitelist={['https://*']} javaScriptEnabled domStorageEnabled nestedScrollEnabled setSupportMultipleWindows={false}
    onShouldStartLoadWithRequest={request => {
      if (request.url === source.baseUrl || request.url === 'about:blank' || request.url.startsWith('data:text/html')) return true;
      if (['https://www.openstreetmap.org/', 'https://openfreemap.org/', 'https://openmaptiles.org/'].some(url => request.url.startsWith(url))) void Linking.openURL(request.url).catch(() => undefined);
      return false;
    }}
    onMessage={event => { try { const message = JSON.parse(event.nativeEvent.data);
      if (message.type === 'ready') setReady(true);
      if (message.type === 'report-point' && hasReportPoint({ address: '', ...message.point })) onPoint(message.point);
      if (message.type === 'location-outside') onError('Choose a location inside Balagtas, Bulacan.');
    } catch { /* Ignore invalid bridge data. */ } }}
    onError={() => onError('Map unavailable. Select a search result, or reopen the form to retry the map.')} />;
}
const styles = StyleSheet.create({ map: { height: 240, backgroundColor: '#edf2f5' } });
