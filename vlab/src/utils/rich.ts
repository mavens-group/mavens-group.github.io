// "V_H" with a subscript and "x^2" with a superscript, as in the labs, for text that becomes HTML.
export const RICH = /((?<=[A-Za-zρμνθδ])_[A-Za-z0-9]+|\^[0-9½¾−p]+)/g;
export const escapeHtml = (s: string): string => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
export const richHtml = (s: string): string =>
  s.split(RICH).map((part, i) => (i % 2 === 0 ? escapeHtml(part) : part[0] === "_" ? `<sub>${escapeHtml(part.slice(1))}</sub>` : `<sup>${escapeHtml(part.slice(1))}</sup>`)).join("");
