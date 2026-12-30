const API_BASE = '/api/compare';

async function handleResponse(res) {
  if (!res.ok) {
    let detail = `Request failed (${res.status})`;
    try {
      const data = await res.json();
      if (data?.detail) {
        detail = typeof data.detail === 'string' ? data.detail : JSON.stringify(data.detail);
      }
    } catch {
      // ignore
    }
    throw new Error(detail);
  }
  if (res.status === 204) return null;
  return res.json();
}

export const compareApi = {
  async getHealth() {
    const res = await fetch(`${API_BASE}/health`);
    return handleResponse(res);
  },
  async listConversations(search = '') {
    const params = search ? `?search=${encodeURIComponent(search)}` : '';
    const res = await fetch(`${API_BASE}/conversations${params}`);
    return handleResponse(res);
  },
  async createConversation(title = null) {
    const res = await fetch(`${API_BASE}/conversations`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(title ? { title } : {}),
    });
    return handleResponse(res);
  },
  async getConversation(conversationId) {
    const res = await fetch(`${API_BASE}/conversations/${conversationId}`);
    return handleResponse(res);
  },
  async updateConversation(conversationId, payload) {
    const res = await fetch(`${API_BASE}/conversations/${conversationId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    return handleResponse(res);
  },
  async deleteConversation(conversationId) {
    const res = await fetch(`${API_BASE}/conversations/${conversationId}`, {
      method: 'DELETE',
    });
    return handleResponse(res);
  },
  uploadDocument(conversationId, file, slot = null, onProgress = null) {
    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open('POST', `${API_BASE}/conversations/${conversationId}/documents`);
      if (onProgress) {
        xhr.upload.onprogress = (evt) => {
          if (evt.lengthComputable) {
            onProgress(Math.round((evt.loaded / evt.total) * 100));
          }
        };
      }
      xhr.onload = () => {
        if (xhr.status >= 200 && xhr.status < 300) {
          try {
            resolve(JSON.parse(xhr.responseText));
          } catch {
            reject(new Error('Invalid server response.'));
          }
        } else {
          let msg = `Upload failed (${xhr.status})`;
          try {
            const err = JSON.parse(xhr.responseText);
            if (err?.detail) msg = err.detail;
          } catch {
            // ignore
          }
          reject(new Error(msg));
        }
      };
      xhr.onerror = () => reject(new Error('Network error while uploading document.'));
      const formData = new FormData();
      formData.append('file', file);
      if (slot) formData.append('slot', slot);
      xhr.send(formData);
    });
  },
  async deleteDocument(conversationId, documentId) {
    const res = await fetch(`${API_BASE}/conversations/${conversationId}/documents/${documentId}`, {
      method: 'DELETE',
    });
    return handleResponse(res);
  },
  getPdfPageImageUrl(conversationId, documentId, pageNum, zoom = 1.5) {
    return `${API_BASE}/conversations/${conversationId}/documents/${documentId}/pages/${pageNum}?zoom=${zoom}`;
  },
  async compareDocuments(conversationId, mode = 'ALL_THREE', activePair = null) {
    const res = await fetch(`${API_BASE}/conversations/${conversationId}/compare`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mode, active_pair: activePair }),
    });
    return handleResponse(res);
  },
  async sendChat(conversationId, prompt, useExternalAi = true, compareMode = null) {
    const res = await fetch(`${API_BASE}/conversations/${conversationId}/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        prompt,
        use_external_ai: useExternalAi,
        compare_mode: compareMode,
      }),
    });
    return handleResponse(res);
  },
};
