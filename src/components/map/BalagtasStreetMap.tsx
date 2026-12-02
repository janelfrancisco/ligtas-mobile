import { useEffect, useMemo, useRef, useState } from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { WebView } from 'react-native-webview';
import { BALAGTAS_BOUNDARY } from '@/services/balagtasBoundary';
import { buildMobileMapDocument, mapScriptData, type StreetMapData } from '@/services/mobileMapDocument';
import { withFloodGroups } from '@/services/floodOverlap';

const baseUrl = 'https://ligtas-d7a4c.firebaseapp.com/';
export function BalagtasStreetMap({ data, selectedCenterId, selectedRoadId, recenterLocationRequest, evacuationCenterMap = false, evacuationCenterOnly = false, creditsPosition = 'bottomright', onCenter, onRoad }: {
  data: StreetMapData; selectedCenterId?: string; selectedRoadId?: string; recenterLocationRequest?: number; evacuationCenterMap?: boolean; evacuationCenterOnly?: boolean; onCenter: (id: string) => void; onRoad: (id: string) => void;
  creditsPosition?: 'topleft' | 'bottomright';
}) {
  const centerOnly = evacuationCenterMap || evacuationCenterOnly;
  const webview = useRef<WebView>(null);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [revision, setRevision] = useState(0);
  const source = useMemo(() => ({ html: buildMobileMapDocument(BALAGTAS_BOUNDARY, { evacuationCenterMap: centerOnly, creditsPosition }), baseUrl }), [centerOnly, creditsPosition]);
  const serialized = useMemo(() => mapScriptData(withFloodGroups(data)), [data]);
  useEffect(() => {
    if (ready) webview.current?.injectJavaScript('window.updateMap(' + serialized + ');true;');
  }, [ready, serialized]);
  useEffect(() => {
    if (!ready) return;
    const kind = selectedCenterId ? 'center' : 'road';
    const id = selectedCenterId || selectedRoadId;
    if (id) webview.current?.injectJavaScript('window.focusRecord(' + mapScriptData(kind) + ',' + mapScriptData(id) + ');true;');
    else webview.current?.injectJavaScript('window.clearSelection();true;');
  }, [ready, selectedCenterId, selectedRoadId]);
  useEffect(() => {
    if (ready && recenterLocationRequest) webview.current?.injectJavaScript('window.recenterOnMe();true;');
  }, [ready, recenterLocationRequest]);
  return <View style={StyleSheet.absoluteFill}>
    <WebView key={`${revision}-${centerOnly}`} ref={webview} source={source} style={styles.map} originWhitelist={['https://*']} javaScriptEnabled domStorageEnabled applicationNameForUserAgent="LigTAS/1.0" setSupportMultipleWindows={false}
      onShouldStartLoadWithRequest={request => {
        if (request.url === source.baseUrl || request.url === 'about:blank' || request.url.startsWith('data:text/html')) return true;
        if (['https://www.openstreetmap.org/', 'https://openfreemap.org/', 'https://openmaptiles.org/'].some(url => request.url.startsWith(url))) void Linking.openURL(request.url).catch(() => undefined);
        return false;
      }}
      onMessage={event => {
        try {
          const message = JSON.parse(event.nativeEvent.data);
          if (message.type === 'ready') { setReady(true); setFailed(false); }
          if (message.type === 'center' && data.centers.some(center => center.id === message.id)) onCenter(message.id);
          if (message.type === 'road' && data.roads.some(road => road.id === message.id)) onRoad(message.id);
        } catch { /* Ignore malformed browser messages. */ }
      }}
      onError={() => { setReady(false); setFailed(true); }}
      onRenderProcessGone={() => { setReady(false); setFailed(true); }}
    />
    {failed ? <View style={styles.error}><Text>Unable to load the street map.</Text><Pressable accessibilityRole="button" style={styles.retry} onPress={() => { setReady(false); setFailed(false); setRevision(value => value + 1); }}><Text>Retry map</Text></Pressable></View> : null}
  </View>;
}
const styles = StyleSheet.create({ map: { flex: 1, backgroundColor: '#edf2f5' }, error: { position: 'absolute', top: 90, left: 12, right: 12, padding: 12, backgroundColor: 'white', borderRadius: 8, gap: 8 }, retry: { padding: 12, backgroundColor: '#eff6ff', borderRadius: 8, alignItems: 'center' } });
