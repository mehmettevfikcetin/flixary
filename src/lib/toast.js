const listeners = new Set();
let nextId = 0;

/** type: success, error, info. action: { label, run } */
export const showToast = (message, type = 'success', action = null) => {
  nextId += 1;
  const toast = { id: nextId, message, type, action };
  listeners.forEach((listener) => listener(toast));
};

export const onToast = (listener) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};
