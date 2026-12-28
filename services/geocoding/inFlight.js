// Share only concurrent work. Failures and empty results remain retryable.
export function singleFlight() {
  const pending = new Map();
  return (key, run) => {
    if (!pending.has(key)) {
      const task = Promise.resolve().then(run).finally(() => pending.delete(key));
      pending.set(key, task);
    }
    return pending.get(key);
  };
}
