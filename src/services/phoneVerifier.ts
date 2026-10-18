export async function requestNativePhoneCode(_phone: string, _resend = false): Promise<{ verificationId: string; autoCode?: string }> {
  throw new Error('SMS sign-in is available in the installed LigTAS app. You can use email on this device.');
}
