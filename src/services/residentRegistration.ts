import { normalizePhone, validEmail, validatePassword } from './validation';

export type ResidentRegistrationInput = { name: string; phone: string; email?: string; password: string; barangayId?: string };
export type VerificationDelivery = { verificationRequired: boolean; verificationSent: boolean; verificationError?: string };
export type RegistrationField = 'name' | 'barangayId' | 'phone' | 'email' | 'password' | 'confirmPassword';
export type RegistrationErrors = Partial<Record<RegistrationField, string>>;

export const registrationPhoneInput = (value: string) => value.replace(/\D/g, '').slice(0, 12);
export const registrationNameInput = (value: string) => value.replace(/[^\p{L}\p{M} .’'-]/gu, '').slice(0, 120);

export function registrationErrors(input: ResidentRegistrationInput, confirmPassword?: string): RegistrationErrors {
  const errors: RegistrationErrors = {};
  if (!input.name.trim() || input.name.trim().length < 2 || input.name.trim().length > 120
    || !/^[\p{L}\p{M}][\p{L}\p{M} .’'-]*$/u.test(input.name.trim())) {
    errors.name = 'Enter your full name using letters, spaces, apostrophes, periods or hyphens (2–120 characters).';
  }
  if (!input.barangayId) errors.barangayId = 'Select your barangay.';
  try { normalizePhone(input.phone); } catch { errors.phone = 'Enter a valid Philippine mobile number (e.g. 9123456789).'; }
  if (!validEmail((input.email ?? '').trim())) errors.email = 'Enter a valid email address.';
  if (input.password.length < 8 || input.password.length > 128) errors.password = 'Use 8–128 characters for your password.';
  if (confirmPassword !== undefined && (!confirmPassword || confirmPassword !== input.password)) errors.confirmPassword = 'Passwords do not match.';
  return errors;
}

export function registrationServerErrors(error: unknown): RegistrationErrors {
  const code = String((error as { code?: unknown })?.code ?? '').toLowerCase();
  const message = error instanceof Error ? error.message : String(error);
  const text = `${code} ${message}`.toLowerCase();
  if (/phone|mobile|number.*(?:registered|in use)/.test(text) && /invalid|valid|already|registered|use|exist|format|number/.test(text)) return { phone: message };
  if (/email/.test(text) && /invalid|valid|already|registered|use|exist|format/.test(text)) return { email: message };
  if (/password/.test(text) && /weak|short|strong|requirement|characters|long/.test(text)) return { password: message };
  if (/barangay/.test(text) && /select|invalid|required|assigned/.test(text)) return { barangayId: message };
  return {};
}

export function validateResidentRegistration(input: ResidentRegistrationInput) {
  const email = (input.email ?? '').trim().toLowerCase();
  if (!validEmail(email)) throw new Error('Enter a valid email address.');
  if (!input.name.trim() || !input.barangayId) throw new Error('Enter your name and select your barangay.');
  validatePassword(input.password);
  const errors = registrationErrors(input);
  const firstError = Object.values(errors)[0];
  if (firstError) throw new Error(firstError);
  return { ...input, name: input.name.trim(), email, phone: normalizePhone(input.phone) };
}
