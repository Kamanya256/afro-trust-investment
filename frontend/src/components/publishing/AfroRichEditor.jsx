import { estateRequest } from "../../services/estateApi";
import React, { useEffect, useRef, useState } from "react";
import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Underline from "@tiptap/extension-underline";
import TextAlign from "@tiptap/extension-text-align";
import Link from "@tiptap/extension-link";
import Image from "@tiptap/extension-image";
import { TextStyle } from "@tiptap/extension-text-style";
import Color from "@tiptap/extension-color";
import FontFamily from "@tiptap/extension-font-family";
import { Extension } from "@tiptap/core";
import DOMPurify from "dompurify";
import "../../styles/public/afro-publishing-studio.css";

const FontSize = Extension.create({
  name: "afroFontSize",
  addGlobalAttributes() { return [{ types: ["textStyle"], attributes: {
    fontSize: { default: null, parseHTML: element => element.style.fontSize || null,
      renderHTML: attributes => attributes.fontSize ? { style: `font-size: ${attributes.fontSize}` } : {} }
  }}]; },
  addCommands() { return {
    setFontSize: size => ({ chain }) => chain().setMark("textStyle", { fontSize: size }).run(),
    unsetFontSize: () => ({ chain }) => chain().setMark("textStyle", { fontSize: null }).removeEmptyTextStyle().run()
  }; }
});
const clean = html => DOMPurify.sanitize(html || "", {
  ALLOWED_TAGS: ["p","br","strong","b","em","i","u","s","h1","h2","h3","blockquote","ul","ol","li","a","img","span","div","hr","pre","code"],
  ALLOWED_ATTR: ["href","target","rel","src","alt","title","style","class"],
  ALLOWED_URI_REGEXP: /^(?:(?:https?):|\/|#)/i
});
export function normalizeBody(body) {
  if (!body) return "<p></p>";
  if (/^\s*<(p|h[1-6]|ul|ol|blockquote|div|pre|img|hr)\b/i.test(body)) return clean(body);
  return body.split(/\n+/).map(line => `<p>${line.replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;") || "<br>"}</p>`).join("");
}
const isHttps = value => { try { const url = new URL(value); return url.protocol === "https:" || url.protocol === "http:"; } catch { return false; } };
export default function AfroRichEditor({ value, onChange, resetKey }) {
  const fileRef = useRef(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState("");
  const editor = useEditor({
    extensions: [StarterKit, Underline, TextStyle, Color, FontFamily, FontSize,
      TextAlign.configure({ types: ["heading","paragraph"] }),
      Link.configure({ openOnClick: false, autolink: true, defaultProtocol: "https" }),
      Image.configure({ inline: false, allowBase64: false })],
    content: normalizeBody(value),
    editorProps: { attributes: { class: "afro-editor-content", "aria-label": "Article body" } },
    onUpdate: ({ editor: current }) => onChange(clean(current.getHTML()))
  });
  useEffect(() => { if (editor && !editor.isDestroyed) editor.commands.setContent(normalizeBody(value), { emitUpdate: false }); }, [resetKey]);

  if (!editor) return <p>Loading editor…</p>;
  const action = (label, callback, active = false) => <button type="button" aria-label={label} title={label} className={active ? "active" : ""} onClick={callback}>{label}</button>;
  const addLink = () => { const href = window.prompt("Enter link URL (https://…)"); if (href === null) return; if (!isHttps(href)) return window.alert("Use a valid http or https URL."); editor.chain().focus().extendMarkRange("link").setLink({ href }).run(); };
  const addImage = () => { const src = window.prompt("Enter an already uploaded image URL (https://…)"); if (src === null) return; if (!isHttps(src)) return window.alert("Use a valid http or https URL."); editor.chain().focus().setImage({ src, alt: "Article illustration" }).run(); };
  const pickFile = async event => {
    const file = event.target.files?.[0]; event.target.value = "";
    if (!file || uploading) return;
    if (file.size > 5*1024*1024) { setUploadError("Choose an image under 5 MB."); return; }
    setUploading(true); setUploadError("");
    const form = new FormData(); form.append("file", file);
    try {
      const result = await estateRequest("/media/images", {method:"POST",body:form});
      if (!editor.isDestroyed && isHttps(result.url)) editor.chain().focus().setImage({src:result.url,alt:file.name}).run();
      else throw new Error("Image URL unavailable or editor closed");
    } catch(e) { setUploadError(e.message); } finally { setUploading(false); }
  };
  return <div className="afro-studio-editor">
    <div className="afro-studio-tools" role="toolbar" aria-label="Article formatting">
      <select aria-label="Text style" defaultValue="paragraph" onChange={e => { const v=e.target.value; v === "paragraph" ? editor.chain().focus().setParagraph().run() : editor.chain().focus().toggleHeading({ level: Number(v) }).run(); }}><option value="paragraph">Paragraph</option><option value="1">Heading 1</option><option value="2">Heading 2</option><option value="3">Heading 3</option></select>
      <select aria-label="Font family" defaultValue="" onChange={e => editor.chain().focus().setFontFamily(e.target.value).run()}><option value="">Font</option><option value="Arial">Arial</option><option value="Georgia">Georgia</option><option value="Times New Roman">Times New Roman</option><option value="Verdana">Verdana</option></select>
      <select aria-label="Font size" defaultValue="" onChange={e => e.target.value && editor.chain().focus().setFontSize(e.target.value).run()}><option value="">Size</option>{[12,14,16,18,20,24,28,32,40].map(n => <option key={n} value={`${n}px`}>{n}px</option>)}</select>
      <label className="afro-color-label">Color <input aria-label="Text color" type="color" defaultValue="#183c2e" onChange={e => editor.chain().focus().setColor(e.target.value).run()}/></label>
      {action("B", () => editor.chain().focus().toggleBold().run(), editor.isActive("bold"))}
      {action("I", () => editor.chain().focus().toggleItalic().run(), editor.isActive("italic"))}
      {action("U", () => editor.chain().focus().toggleUnderline().run(), editor.isActive("underline"))}
      {action("S", () => editor.chain().focus().toggleStrike().run(), editor.isActive("strike"))}
      {action("• List", () => editor.chain().focus().toggleBulletList().run())}
      {action("1. List", () => editor.chain().focus().toggleOrderedList().run())}
      {action("Quote", () => editor.chain().focus().toggleBlockquote().run())}
      {action("Left", () => editor.chain().focus().setTextAlign("left").run())}
      {action("Center", () => editor.chain().focus().setTextAlign("center").run())}
      {action("Right", () => editor.chain().focus().setTextAlign("right").run())}
      {action("Justify", () => editor.chain().focus().setTextAlign("justify").run())}
      {action("Link", addLink)}{action("Unlink", () => editor.chain().focus().unsetLink().run())}
      {action("Image URL", addImage)}
      {action("Choose image", () => fileRef.current?.click())}
      {action("Undo", () => editor.chain().focus().undo().run())}
      {action("Redo", () => editor.chain().focus().redo().run())}
    </div>
    <input hidden ref={fileRef} type="file" accept="image/*" onChange={pickFile}/>
    {uploading && <p role="status">Uploading image — wait before saving.</p>}
    {uploadError && <p role="alert">{uploadError}</p>}
    <EditorContent editor={editor}/>
    <div className="afro-editor-footnote">Select text to format it. Images inserted by URL must already be hosted online.</div>
  </div>;
}
