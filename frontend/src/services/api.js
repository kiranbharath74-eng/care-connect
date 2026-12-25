const API_BASE = import.meta.env.VITE_API_URL ? `${import.meta.env.VITE_API_URL}/api` : '/api';

export const ASSET_BASE = import.meta.env.VITE_API_URL || '';

export function resolveAssetUrl(path) {
  if (!path) return '/assets/default-avatar.svg';
  if (path.startsWith('http') || path.startsWith('data:')) return path;
  if (path.startsWith('/uploads')) return `${ASSET_BASE}${path}`;
  return path;
}

export function getStoredToken() {
  return localStorage.getItem('cc_token') || sessionStorage.getItem('cc_token');
}

export async function apiRequest(path, options = {}) {
  const token = getStoredToken();
  const isFormData = options.body instanceof FormData;

  const headers = {
    ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
    ...(options.headers || {}),
  };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  let response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      ...options,
      headers,
    });
  } catch (err) {
    const offlineMsg = !navigator.onLine
      ? 'You appear to be offline. Online actions require an active internet connection.'
      : 'Unable to reach CARE CONNECT server. Please verify the backend is running.';
    const error = new Error(offlineMsg);
    error.isNetworkError = true;
    throw error;
  }

  if (options.rawResponse) {
    if (!response.ok) {
      let msg = 'Request failed';
      try {
        const errData = await response.json();
        msg = errData.detail || msg;
      } catch { }
      throw new Error(msg);
    }
    return response;
  }

  let data = null;
  const contentType = response.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    data = await response.json();
  }

  if (!response.ok) {
    const detail =
      typeof data?.detail === 'string'
        ? data.detail
        : Array.isArray(data?.detail)
          ? data.detail
            .map((d) => {
              const field = Array.isArray(d.loc) ? d.loc[d.loc.length - 1] : null;
              return field && field !== 'body' ? `${field}: ${d.msg}` : d.msg;
            })
            .join(' | ')
          : response.status >= 500
            ? `Backend server unreachable or error (${response.status}). Make sure FastAPI backend is running on port 8000.`
            : `Request failed (${response.status})`;
    const error = new Error(detail);
    error.status = response.status;
    throw error;
  }

  return data;
}

export function uploadWithProgress(path, formData, onProgress) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', `${API_BASE}${path}`);
    const token = getStoredToken();
    if (token) {
      xhr.setRequestHeader('Authorization', `Bearer ${token}`);
    }
    xhr.upload.onprogress = (evt) => {
      if (evt.lengthComputable && onProgress) {
        onProgress(Math.round((evt.loaded / evt.total) * 100));
      }
    };
    xhr.onload = () => {
      try {
        const json = JSON.parse(xhr.responseText || '{}');
        if (xhr.status >= 200 && xhr.status < 300) {
          resolve(json);
        } else {
          reject(new Error(json.detail || `Upload failed (${xhr.status})`));
        }
      } catch {
        reject(new Error('Unexpected server response during upload.'));
      }
    };
    xhr.onerror = () => {
      reject(new Error('Network error while uploading document. Check your connection.'));
    };
    xhr.send(formData);
  });
}

export function buildWsUrl(token) {
  if (import.meta.env.VITE_API_URL) {
    const base = import.meta.env.VITE_API_URL.replace(/^http/, 'ws');
    return `${base}/api/messages/ws?token=${encodeURIComponent(token)}`;
  }
  const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${proto}//${window.location.host}/api/messages/ws?token=${encodeURIComponent(token)}`;
}

export function buildVideoWsUrl(appointmentCode, token) {
  if (import.meta.env.VITE_API_URL) {
    const base = import.meta.env.VITE_API_URL.replace(/^http/, 'ws');
    return `${base}/api/video/ws/${encodeURIComponent(appointmentCode)}?token=${encodeURIComponent(token)}`;
  }
  const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${proto}//${window.location.host}/api/video/ws/${encodeURIComponent(appointmentCode)}?token=${encodeURIComponent(token)}`;
}
