import { affectedReportPath } from '@/services/approvedRoadIssues';
import { useEffect, useRef } from 'react';
import { BALAGTAS_BOUNDARY } from '@/services/balagtasBoundary';
import { buildMobileMapDocument } from '@/services/mobileMapDocument';
import { hasReportPoint, type ReportLocation, type Point } from '@/services/reportLocations';
const html = buildMobileMapDocument(BALAGTAS_BOUNDARY, { reportPicker: true }).replace('<head>', '<head><script>window.ReactNativeWebView={postMessage:function(data){window.parent.postMessage({ligtasReportMap:data},"*");}};</script>');
export function ReportLocationMap({ value, endpoint = 'A', onEndpoint, onPoint, onError }: { value: ReportLocation; endpoint?: 'A' | 'B'; onEndpoint?: (point: Point, pin: 'A' | 'B') => void; onPoint: (point: Point) => void; onError: (message: string) => void }) {
 const frame = useRef<HTMLIFrameElement>(null); const latest = useRef(value);
 useEffect(() => { latest.current = { ...value, activeEndpoint: endpoint, path: value.endPoint && hasReportPoint(value) ? affectedReportPath(value, value.endPoint) : [] } as ReportLocation; frame.current?.contentWindow?.postMessage({ type: 'report-set-point', point: hasReportPoint(value) ? { ...value, activeEndpoint: endpoint, path: value.endPoint && hasReportPoint(value) ? affectedReportPath(value, value.endPoint) : [] } : null }, '*'); }, [value, endpoint]);
 useEffect(() => {
  const listener = (event: MessageEvent) => {
   if (event.source !== frame.current?.contentWindow || !event.data?.ligtasReportMap) return;
   try { const message = JSON.parse(event.data.ligtasReportMap);
    if (message.type === 'ready') frame.current?.contentWindow?.postMessage({ type: 'report-set-point', point: hasReportPoint(latest.current) ? latest.current : null }, '*');
    if (message.type === 'report-point' && hasReportPoint({ address: '', ...message.point })) {
      if (onEndpoint && (message.endpoint === 'A' || message.endpoint === 'B')) onEndpoint(message.point, message.endpoint); else onPoint(message.point);
    }
    if (message.type === 'location-outside') onError('Choose a location inside Balagtas, Bulacan.');
   } catch { /* Ignore malformed messages. */ }
  };window.addEventListener('message', listener);return () => window.removeEventListener('message', listener);
 }, [onPoint, onError, onEndpoint]);
 return <iframe ref={frame} srcDoc={html} title="Choose report location on map" style={{ width: '100%', height: 240, border: 0 }} />;
}
