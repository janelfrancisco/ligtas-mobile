type ShareableAlert = {
  title: string;
  displayId?: string;
  issuedBy: string;
  timestamp: string;
  description: string;
  affectedAreas: string[];
  recommendations: string[];
  status: string;
};
export function alertShareMessage(alert: ShareableAlert, t: (value: string) => string = value => value) {
  return [
    'LigTAS', alert.title,
    [alert.displayId && t('Alert ID') + ': ' + alert.displayId, alert.status && t('Status') + ': ' + t(alert.status), alert.issuedBy && t('Issued By') + ': ' + alert.issuedBy, alert.timestamp && t('Date & Time') + ': ' + alert.timestamp].filter(Boolean).join('\n'),
    alert.description,
    alert.affectedAreas.length ? t('Affected Areas') + ': ' + alert.affectedAreas.join(', ') : '',
    alert.recommendations.length ? t('Recommendations') + ':\n' + alert.recommendations.map(item => '\u2022 ' + item).join('\n') : '',
  ].filter(Boolean).join('\n\n');
}

export async function openAlertShareSheet(
  alert: ShareableAlert,
  t: (value: string) => string,
  share: (content: { title: string; message: string }, options: { dialogTitle?: string; subject?: string }) => Promise<unknown>,
  android: boolean,
) {
  const title = alert.title.trim() || t('Official Alert');
  const message = alertShareMessage({ ...alert, title }, t);
  await share({ title, message }, android ? { dialogTitle: t('Share Alert') } : { subject: title });
}
