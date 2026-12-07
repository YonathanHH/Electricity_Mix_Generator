/** Small shared helpers for the UI layer. */

const ENTITIES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

/** Escape a value for safe interpolation into HTML. */
export function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (char) => ENTITIES[char]);
}

const numberFormat = new Intl.NumberFormat('en-US', { maximumFractionDigits: 1 });

/** 1234.5 -> "1,234.5" */
export function formatNumber(value) {
  return numberFormat.format(Number(value) || 0);
}

/** 42.345 -> "42.3%" */
export function formatPct(value) {
  return `${(Number(value) || 0).toFixed(1)}%`;
}

/** Trigger a client-side file download. */
export function downloadFile(filename, contents, type = 'application/json') {
  const blob = new Blob([contents], { type });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
