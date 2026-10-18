import { normalizePhone, validEmail, validatePassword } from './validation';

export type ResidentRegistrationInput = { name: string; phone: string; email: string; password: string; barangayId?: string };
export type VerificationDelivery = { verificationSent: boolean; verificationError?: string };

export function validateResidentRegistration(input: ResidentRegistrationInput) {
  const email = input.email.trim().toLowerCase();
  if (!validEmail(email)) throw new Error('Enter an email address you can access.');
  if (!input.name.trim() || !input.barangayId) throw new Error('Enter your name and select your barangay.');
  validatePassword(input.password);
  return { ...input, name: input.name.trim(), email, phone: normalizePhone(input.phone) };
}

// A delivery failure must not make a successfully created account look like a failed signup.
export async function completeResidentRegistration<Account, Response>(input: ResidentRegistrationInput, operations: {
  create: (input: ReturnType<typeof validateResidentRegistration>) => Promise<Account>;
  saveProfile: (account: Account, input: ReturnType<typeof validateResidentRegistration>) => Promise<void>;
  removeNewAccount: (account: Account) => Promise<void>;
  sendVerification: (account: Account) => Promise<void>;
  response: (account: Account) => Promise<Response>;
  errorMessage: (error: unknown) => string;
}): Promise<Response & VerificationDelivery> {
  const normalized = validateResidentRegistration(input);
  const account = await operations.create(normalized);
  try {
    await operations.saveProfile(account, normalized);
  } catch (error) {
    try { await operations.removeNewAccount(account); }
    catch { throw new Error('Account setup was interrupted. Contact support before registering this email again.'); }
    throw error;
  }
  let delivery: VerificationDelivery;
  try { await operations.sendVerification(account); delivery = { verificationSent: true }; }
  catch (error) { delivery = { verificationSent: false, verificationError: operations.errorMessage(error) }; }
  return { ...await operations.response(account), ...delivery };
}
