import DOMPurify from "dompurify";

DOMPurify.addHook("afterSanitizeAttributes", node => {
  if (node.tagName === "IMG") {
    const src = node.getAttribute("src") ?? "";
    if (/^data:/i.test(src) && !/^data:image\/(?:png|webp);base64,[A-Za-z0-9+/]+=*$/i.test(src)) node.removeAttribute("src");
  }
  if (node.tagName === "LI" && node.parentElement?.getAttribute("data-type") === "taskList") {
    node.setAttribute("data-type", "taskItem");
    if (!node.hasAttribute("data-checked")) {
      node.setAttribute("data-checked", String(Boolean(node.querySelector(":scope > label input[checked], :scope > input[checked]"))));
    }
  }
});

/**
 * Notes are rich text, not arbitrary HTML. Keeping this allow-list in one place
 * means pasted content and server responses pass through the same safety boundary.
 */
export const sanitizeNoteHtml = (html: string): string => {
  return DOMPurify.sanitize(html, {
    ALLOWED_TAGS: [
      "p",
      "br",
      "strong",
      "em",
      "s",
      "code",
      "pre",
      "blockquote",
      "ul",
      "ol",
      "li",
      "a",
      "h2",
      "h3",
      "hr",
      "img",
      "input",
      "label",
      "div",
    ],
    ALLOWED_ATTR: ["href", "target", "rel", "src", "alt", "type", "checked", "data-type", "data-checked", "data-task-due", "data-task-id", "data-note-font"],
    ALLOW_DATA_ATTR: false,
  });
};
