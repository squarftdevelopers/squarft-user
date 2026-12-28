// A legacy session ends at selection, even if Details fails.
export function createPlacesSession() {
  let token;
  let lastInput = 0;
  return {
    prediction() {
      const now = Date.now();
      if (!token || now - lastInput > 120000) {
        token = globalThis.crypto?.randomUUID?.() ??
          [now.toString(36), Math.random().toString(36).slice(2), Math.random().toString(36).slice(2)].join('-');
      }
      lastInput = now;
      return token;
    },
    end() {
      const previous = token;
      token = undefined;
      return previous;
    },
  };
}
