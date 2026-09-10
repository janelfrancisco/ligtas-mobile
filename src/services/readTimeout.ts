export async function readWithTimeout<T>(read: Promise<T>, milliseconds = 15000): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([read, new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new Error('Connection timed out. Check your connection and try again.')), milliseconds);
    })]);
  } finally { clearTimeout(timer); }
}
