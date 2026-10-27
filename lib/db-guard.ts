/** Reject SQL that could cross the Factory/Nerve database boundary. */
export function assertFactoryOnly(sql: string): void {
  if (/\bnerve_/i.test(sql)) {
    throw new Error('Factory SQL cannot reference Nerve tables or objects.');
  }
}

