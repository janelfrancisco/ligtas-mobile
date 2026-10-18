import { normalizePhone } from './validation';
export type PhoneResidentInput = { name: string; phone: string; barangayId: string };
export function phoneE164(value: string) { return '+63' + normalizePhone(value); }
export function validatePhoneResident(input: PhoneResidentInput) {
  if (!input.name.trim() || !input.barangayId.trim()) throw new Error('Enter your name and select your barangay.');
  return { name: input.name.trim(), phone: phoneE164(input.phone), barangayId: input.barangayId };
}
export function validateSmsCode(code: string) {
  if (!/^\d{6}$/.test(code.trim())) throw new Error('Enter the 6-digit code from your SMS.');
  return code.trim();
}
export function phoneAuthError(error: unknown) {
  const code = String((error as { code?: string })?.code || '');
  if (code === 'auth/invalid-verification-code') return 'Incorrect SMS code. Check the latest message and try again.';
  if (['auth/code-expired', 'auth/session-expired', 'auth/invalid-verification-id'].includes(code)) return 'This SMS code has expired. Request a new code.';
  if (code === 'auth/invalid-phone-number') return 'Enter a valid Philippine mobile number.';
  if (code === 'auth/too-many-requests') return 'Too many SMS attempts. Please wait before requesting another code.';
  if (['auth/quota-exceeded', 'auth/billing-not-enabled', 'auth/operation-not-allowed'].includes(code)) return 'SMS sign-in is unavailable. Use email or contact your administrator.';
  if (['auth/app-not-authorized', 'auth/invalid-app-credential', 'auth/missing-client-identifier', 'auth/captcha-check-failed'].includes(code)) return 'Unable to verify this app. Please use the latest installed LigTAS app or sign in with email.';
  if (code === 'auth/network-request-failed') return 'Cannot connect. Check your internet connection.';
  return error instanceof Error ? error.message : 'Unable to verify your phone number.';
}

export async function finishPhoneResident<Account extends { phoneNumber: string | null }, Profile extends { role: string }, Response>(
  account: Account, expectedPhone: string, registration: PhoneResidentInput | undefined,
  operations: { load: () => Promise<Profile | null>; create: (input: ReturnType<typeof validatePhoneResident>) => Promise<void>; response: () => Promise<Response> },
): Promise<Response> {
  if (account.phoneNumber !== phoneE164(expectedPhone)) throw new Error('The verified phone number does not match. Request a new code.');
  const profile = await operations.load();
  if (profile) {
    if (!['RESIDENT', 'resident'].includes(profile.role)) throw new Error('Choose Official to use this account.');
    // Signing in must never overwrite an existing name, barangay, or role.
  } else {
    if (!registration) throw new Error('This number has no resident profile yet. Choose Create Account to finish registration.');
    const input = validatePhoneResident(registration);
    if (input.phone !== account.phoneNumber) throw new Error('The registration phone number does not match.');
    await operations.create(input);
  }
  return operations.response();
}
