// In-memory token store (Redis removed for now)
const store = new Map();

function isExpired(entry) {
  return entry.expiresAt !== null && Date.now() > entry.expiresAt;
}

async function get(key) {
  const entry = store.get(key);
  if (!entry) return null;
  if (isExpired(entry)) {
    store.delete(key);
    return null;
  }
  return entry.value;
}

async function set(key, value, mode, ttlSeconds) {
  let expiresAt = null;
  if (mode === 'EX' && typeof ttlSeconds === 'number') {
    expiresAt = Date.now() + ttlSeconds * 1000;
  }
  store.set(key, { value, expiresAt });
  return 'OK';
}

async function del(key) {
  store.delete(key);
  return 1;
}

module.exports = {
  get,
  set,
  del,
};
