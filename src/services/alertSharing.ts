type ShareableAlert = {
  title: string;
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
    [alert.status && t('Status') + ': ' + t(alert.status), alert.issuedBy && t('Issued By') + ': ' + alert.issuedBy, alert.timestamp && t('Date & Time') + ': ' + alert.timestamp].filter(Boolean).join('\n'),
    alert.description,
    alert.affectedAreas.length ? t('Affected Areas') + ': ' + alert.affectedAreas.join(', ') : '',
    alert.recommendations.length ? t('Recommendations') + ':\n' + alert.recommendations.map(item => '\u2022 ' + item).join('\n') : '',
  ].filter(Boolean).join('\n\n');
}
