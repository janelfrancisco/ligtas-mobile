import { useEffect, useRef } from 'react';
import { BALAGTAS_BOUNDARY } from '@/services/balagtasBoundary';
import { buildMobileMapDocument } from '@/services/mobileMapDocument';
import { hasReportPoint, type ReportLocation, type Point } from '@/services/reportLocations';
const html = buildMobileMapDocument(BALAGTAS_BOUNDARY, { reportPicker: true }).replace('<head>', '<head><script>window.ReactNativeWebView={postMessage:function(data){window.parent.postMessage({ligtasReportMap:data},"*");}};</script>');
export function ReportLocationMap({ value, onPoint, onError }: { value: ReportLocation; onPoint: (point: Point) => void; onError: (message: string) => void }) {
 const frame = useRef<HTMLIFrameElement>(null); const latest = useRef(value);
 useEffect(() => { latest.current = value; frame.current?.contentWindow?.postMessage({ type: 'report-set-point', point: hasReportPoint(value) ? value : null }, '*'); }, [value]);
 useEffect(() => {
  const listener = (event: MessageEvent) => {
   if (event.source !== frame.current?.contentWindow || !event.data?.ligtasReportMap) return;
   try { const message = JSON.parse(event.data.ligtasReportMap);
    if (message.type === 'ready') frame.current?.contentWindow?.postMessage({ type: 'report-set-point', point: hasReportPoint(latest.current) ? latest.current : null }, '*');
    if (message.type === 'report-point' && hasReportPoint({ address: '', ...message.point })) onPoint(message.point);
    if (message.type === 'location-outside') onError('Choose a location inside Balagtas, Bulacan.');
   } catch { /* Ignore malformed messages. */ }
  };window.addEventListener('message', listener);return () => window.removeEventListener('message', listener);
 }, [onPoint, onError]);
 return <iframe ref={frame} srcDoc={html} title="Choose report location on map" style={{ width: '100%', height: 240, border: 0 }} />;
}
