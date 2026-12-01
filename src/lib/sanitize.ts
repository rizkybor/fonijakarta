import "server-only";

import sanitizeHtml from "sanitize-html";

/**
 * Bersihkan HTML dari editor sebelum disimpan: hanya tag/atribut yang dihasilkan
 * Tiptap, tanpa <script>, event handler, atau URL javascript:.
 * Pertahanan berlapis bila akun admin disalahgunakan.
 */
export function sanitizeArticleHtml(html: string): string {
  return sanitizeHtml(html, {
    allowedTags: ["p", "br", "strong", "b", "em", "i", "u", "s", "h2", "h3", "ul", "ol", "li", "blockquote", "a", "img", "hr", "code", "pre"],
    allowedAttributes: {
      a: ["href", "target", "rel"],
      img: ["src", "alt", "width", "height", "data-layout"],
    },
    allowedSchemes: ["http", "https", "mailto"],
    allowedSchemesByTag: { img: ["https", "http"] },
    allowProtocolRelative: false,
    transformTags: {
      a: (tag, attribs) => ({ tagName: tag, attribs: { ...attribs, rel: "noopener noreferrer", ...(attribs.target === "_blank" ? { target: "_blank" } : {}) } }),
    },
    disallowedTagsMode: "discard",
  });
}
