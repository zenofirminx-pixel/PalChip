const API_BASE = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '');
let csrfToken = '';

async function parseResponse(response) {
  const raw = await response.text();
  let data;
  try { data = raw ? JSON.parse(raw) : {}; }
  catch { data = { message: raw || `Réponse serveur invalide (HTTP ${response.status}).` }; }
  if (!response.ok || data.success === false) {
    const error = new Error(data.message || data.error || `Erreur serveur (HTTP ${response.status}).`);
    error.status = response.status;
    error.code = data.code;
    error.payload = data;
    throw error;
  }
  return data;
}

async function fetchCsrf() {
  const response = await fetch(`${API_BASE}/api/auth/csrf`, { method: 'GET', credentials: 'include', headers: { Accept: 'application/json' } });
  const data = await parseResponse(response);
  if (!data.csrfToken) throw new Error('Le serveur n’a pas fourni de jeton de sécurité CSRF.');
  csrfToken = data.csrfToken;
  return csrfToken;
}

export async function api(path, options = {}, retry = true) {
  const method = (options.method || 'GET').toUpperCase();
  const mutating = ['POST', 'PATCH', 'DELETE', 'PUT'].includes(method);
  if (mutating && !csrfToken) await fetchCsrf();
  const headers = { Accept: 'application/json', ...(options.body ? { 'Content-Type': 'application/json' } : {}), ...(options.headers || {}) };
  if (mutating && csrfToken) headers['X-CSRF-Token'] = csrfToken;
  let response;
  try {
    response = await fetch(`${API_BASE}${path}`, { ...options, method, headers, credentials: 'include' });
  } catch (error) {
    throw new Error(`Connexion au serveur Pal impossible. Vérifie ta connexion et la configuration CORS du backend. (${error.message})`);
  }
  if (response.status === 403 && retry && mutating) {
    let body = {};
    try { body = await response.clone().json(); } catch { /* ignore */ }
    if (body.code === 'CSRF_INVALID') {
      await fetchCsrf();
      return api(path, options, false);
    }
  }
  return parseResponse(response);
}

export const authApi = {
  me: () => api('/api/auth/me'),
  login: (email, password) => api('/api/auth/login', { method: 'POST', body: JSON.stringify({ email: email.trim(), password }) }),
  register: (form) => api('/api/auth/register', { method: 'POST', body: JSON.stringify({ firstName: form.firstName.trim(), lastName: form.lastName.trim(), birthDate: form.birthDate, gender: form.gender, email: form.email.trim(), password: form.password, ...(form.username.trim() ? { username: form.username.trim() } : {}) }) }),
  twoFactor: (code) => api('/api/auth/2fa/login', { method: 'POST', body: JSON.stringify({ code: code.trim() }) }),
  verify: (password) => api('/api/auth/verify-account', { method: 'POST', body: JSON.stringify({ password }) }),
  logout: () => api('/api/auth/logout', { method: 'POST', body: '{}' })
};

export const profileApi = {
  get: () => api('/api/profile'),
  update: (body) => api('/api/profile', { method: 'PATCH', body: JSON.stringify(body) }),
  avatar: (imageBase64) => api('/api/profile/avatar', { method: 'POST', body: JSON.stringify({ imageBase64 }) })
};

export const socialApi = {
  feed: (limit = 30) => api(`/api/social/feed?limit=${limit}`),
  stories: () => api('/api/social/stories'),
  createStory: (photoData, photoMimeType) => api('/api/social/stories', { method: 'POST', body: JSON.stringify({ photoData, photoMimeType }) }),
  deleteStory: (id) => api(`/api/social/stories/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  createPost: (text, photoData, photoMimeType) => api('/api/social/posts', { method: 'POST', body: JSON.stringify({ text, ...(photoData ? { photoData, photoMimeType } : {}) }) }),
  deletePost: (id) => api(`/api/social/posts/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  like: (id) => api(`/api/social/posts/${encodeURIComponent(id)}/like`, { method: 'POST', body: '{}' }),
  favorite: (id) => api(`/api/social/posts/${encodeURIComponent(id)}/favorite`, { method: 'POST', body: '{}' }),
  favorites: () => api('/api/social/favorites?limit=50'),
  comments: (id) => api(`/api/social/posts/${encodeURIComponent(id)}/comments`),
  addComment: (id, text) => api(`/api/social/posts/${encodeURIComponent(id)}/comments`, { method: 'POST', body: JSON.stringify({ text }) }),
  search: (query) => api(`/api/social/users/search?q=${encodeURIComponent(query.trim())}`),
  profile: (uid) => api(`/api/social/users/${encodeURIComponent(uid)}`),
  requestFriend: (uid) => api(`/api/social/friends/${encodeURIComponent(uid)}/request`, { method: 'POST', body: '{}' }),
  acceptFriend: (uid) => api(`/api/social/friends/${encodeURIComponent(uid)}/accept`, { method: 'POST', body: '{}' }),
  declineFriend: (uid) => api(`/api/social/friends/${encodeURIComponent(uid)}/decline`, { method: 'POST', body: '{}' }),
  conversations: () => api('/api/social/conversations'),
  messages: (uid) => api(`/api/social/messages/${encodeURIComponent(uid)}`),
  readMessages: (uid) => api(`/api/social/messages/${encodeURIComponent(uid)}/read`, { method: 'POST', body: '{}' }),
  sendMessage: (uid, text, imageData, imageMimeType) => api(`/api/social/messages/${encodeURIComponent(uid)}`, { method: 'POST', body: JSON.stringify({ text, ...(imageData ? { imageData, imageMimeType: imageMimeType || 'image/webp' } : {}) }) }),
  notifications: () => api('/api/social/notifications'),
  readNotification: (id) => api(`/api/social/notifications/${encodeURIComponent(id)}/read`, { method: 'PATCH', body: '{}' }),
  translate: (text, targetLanguage) => api('/api/translation/translate', { method: 'POST', body: JSON.stringify({ text, targetLanguage }) })
};

export const assistantApi = {
  history: () => api('/api/assistant/history'),
  send: (message, language = 'fr', history = []) => api('/api/assistant/chat', { method: 'POST', body: JSON.stringify({ message, history, language }) })
};

export const securityApi = {
  setup: (currentPassword) => api('/api/auth/2fa/setup', { method: 'POST', body: JSON.stringify({ currentPassword }) }),
  confirm: (code) => api('/api/auth/2fa/confirm', { method: 'POST', body: JSON.stringify({ code }) }),
  disable: (currentPassword, code) => api('/api/auth/2fa/disable', { method: 'POST', body: JSON.stringify({ currentPassword, code }) })
};

export function imageSource(value, mime = 'image/webp') {
  if (!value || value === 'null') return '';
  if (/^(https?:|data:image\/)/i.test(value)) return value;
  return `data:${mime};base64,${value.replace(/^data:[^,]+,/, '')}`;
}

export async function imageToBase64(file, maxSize = 1440, quality = 0.84) {
  if (!file) return null;
  const dataUrl = await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error('Impossible de lire cette image.'));
    reader.readAsDataURL(file);
  });
  const img = await new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('Format d’image non reconnu.'));
    image.src = dataUrl;
  });
  const scale = Math.min(1, maxSize / Math.max(img.width, img.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(img.width * scale));
  canvas.height = Math.max(1, Math.round(img.height * scale));
  canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
  const encoded = canvas.toDataURL('image/webp', quality);
  return { data: encoded.split(',')[1], mime: 'image/webp' };
}
