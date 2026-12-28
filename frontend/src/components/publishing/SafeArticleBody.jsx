import React from "react";
import DOMPurify from "dompurify";
import { normalizeBody } from "./AfroRichEditor";
export default function SafeArticleBody({ body }) {
  const safe = DOMPurify.sanitize(normalizeBody(body), {
    ALLOWED_TAGS: ["p","br","strong","b","em","i","u","s","h1","h2","h3","blockquote","ul","ol","li","a","img","span","div","hr","pre","code"],
    ALLOWED_ATTR: ["href","target","rel","src","alt","title","style","class"],
    ALLOWED_URI_REGEXP: /^(?:(?:https?):|\/|#)/i
  });
  return <div className="afro-safe-article estate-body" dangerouslySetInnerHTML={{ __html: safe }} />;
}
