// Shared HTML and CSS value escaping helpers for UI renderers.

const HTML_ENTITIES = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;'
};

/** Escapes HTML special characters for safe interpolation into text or attributes. */
export function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, ch => HTML_ENTITIES[ch]);
}

/** Validates a CSS hex color; falls back to neutral slate if invalid. */
export function safeColor(color, fallback = '#5b6684') {
  const s = String(color ?? '').trim();
  return /^#[0-9a-f]{3,8}$/i.test(s) ? s : fallback;
}
