import { normalizePhone, validEmail, validatePassword } from './validation';

export type ResidentRegistrationInput = { name: string; phone: string; email?: string; password: string; barangayId?: string };
export type VerificationDelivery = { verificationRequired: boolean; verificationSent: boolean; verificationError?: string };

export function validateResidentRegistration(input: ResidentRegistrationInput) {
  const email = (input.email ?? '').trim().toLowerCase();
  if (email && !validEmail(email)) throw new Error('Enter a valid email address or leave it blank.');
  if (!input.name.trim() || !input.barangayId) throw new Error('Enter your name and select your barangay.');
  validatePassword(input.password);
  return { ...input, name: input.name.trim(), email, phone: normalizePhone(input.phone) };
}
