export function log(level: 'info' | 'warn' | 'error', context: string, data: unknown): void {
  const entry = {
    level,
    context,
    timestamp: new Date().toISOString(),
    ...(typeof data === 'object' && data !== null ? data : { message: data }),
  };
  if (level === 'error') {
    console.error(JSON.stringify(entry));
  } else {
    console.log(JSON.stringify(entry));
  }
}
