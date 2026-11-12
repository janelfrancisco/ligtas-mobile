export function roadCauseValue(cause: string, other = '') {
  if (!cause.trim()) throw new Error('Select the cause of the road update.');
  if (/^others?$/i.test(cause.trim())) {
    if (!other.trim()) throw new Error('Specify the other cause.');
    if (other.trim().length > 200) throw new Error('Use at most 200 characters for the other cause.');
    return `Other: ${other.trim()}`;
  }
  if (/^others?\s*:\s*$/i.test(cause) || cause.length > 300) throw new Error('Specify the other cause (up to 200 characters).');
  return cause.trim();
}
