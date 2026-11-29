"use client";

import { useState } from "react";
import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import ImageExt from "@tiptap/extension-image";
import {
  Bold, Italic, Heading2, Heading3, List, ListOrdered, Quote, Link2, Unlink, ImageIcon, Undo, Redo,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useConfirm } from "@/components/admin/ConfirmDialog";

/** Editor HTML (Tiptap). Nilai disimpan ke hidden input `name`. */
export default function RichEditor({
  name,
  defaultValue,
}: {
  name: string;
  defaultValue?: string;
}) {
  const ask = useConfirm();
  const [html, setHtml] = useState(defaultValue ?? "");
  const editor = useEditor({
    immediatelyRender: false,
    shouldRerenderOnTransaction: true,
    onUpdate: ({ editor }) => setHtml(editor.getHTML()),
    extensions: [
      StarterKit.configure({
        heading: { levels: [2, 3] },
        link: { openOnClick: false, autolink: true, defaultProtocol: "https" },
      }),
      ImageExt.configure({ inline: false }),
    ],
    content: defaultValue ?? "",
    editorProps: {
      attributes: {
        class: "tiptap-content min-h-[320px] px-4 py-3 text-[14px] text-slate-800 outline-none",
      },
    },
  });

  async function setLink() {
    if (!editor) return;
    const prev = editor.getAttributes("link").href as string | undefined;
    const v = await ask({ title: "Sisipkan tautan", input: { label: "URL", placeholder: "https://", defaultValue: prev ?? "https://" }, confirmLabel: "Pasang" });
    if (v === null) return;
    const href = typeof v === "string" ? v.trim() : "";
    if (href === "" || href === "https://") return editor.chain().focus().unsetLink().run();
    editor.chain().focus().extendMarkRange("link").setLink({ href }).run();
  }

  async function addImage() {
    if (!editor) return;
    const v = await ask({ title: "Sisipkan gambar", description: "Tempel URL gambar. Unggah dulu lewat kolom gambar utama bila belum punya URL.", input: { label: "URL gambar", placeholder: "https://", required: true }, confirmLabel: "Sisipkan" });
    if (typeof v === "string" && v.trim()) editor.chain().focus().setImage({ src: v.trim() }).run();
  }

  const btn = (active: boolean) =>
    cn(
      "flex h-8 w-8 items-center justify-center rounded transition-colors disabled:opacity-40",
      active ? "bg-slate-900 text-white" : "text-slate-600 hover:bg-slate-200",
    );

  return (
    <div className="overflow-hidden rounded-md border border-slate-300 bg-white focus-within:border-foni-navy focus-within:ring-2 focus-within:ring-foni-navy/15">
      <input type="hidden" name={name} value={html} />

      {editor ? (
        <div className="flex flex-wrap items-center gap-1 px-2 py-1.5 bg-slate-50 border-b border-slate-200">
          <button type="button" title="Tebal" className={btn(editor.isActive("bold"))} onClick={() => editor.chain().focus().toggleBold().run()}><Bold className="w-4 h-4" /></button>
          <button type="button" title="Miring" className={btn(editor.isActive("italic"))} onClick={() => editor.chain().focus().toggleItalic().run()}><Italic className="w-4 h-4" /></button>
          <span className="mx-1 h-5 w-px bg-slate-200" />
          <button type="button" title="Judul 2" className={btn(editor.isActive("heading", { level: 2 }))} onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}><Heading2 className="w-4 h-4" /></button>
          <button type="button" title="Judul 3" className={btn(editor.isActive("heading", { level: 3 }))} onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()}><Heading3 className="w-4 h-4" /></button>
          <span className="mx-1 h-5 w-px bg-slate-200" />
          <button type="button" title="Daftar" className={btn(editor.isActive("bulletList"))} onClick={() => editor.chain().focus().toggleBulletList().run()}><List className="w-4 h-4" /></button>
          <button type="button" title="Daftar bernomor" className={btn(editor.isActive("orderedList"))} onClick={() => editor.chain().focus().toggleOrderedList().run()}><ListOrdered className="w-4 h-4" /></button>
          <button type="button" title="Kutipan" className={btn(editor.isActive("blockquote"))} onClick={() => editor.chain().focus().toggleBlockquote().run()}><Quote className="w-4 h-4" /></button>
          <span className="mx-1 h-5 w-px bg-slate-200" />
          <button type="button" title="Tautan" className={btn(editor.isActive("link"))} onClick={setLink}><Link2 className="w-4 h-4" /></button>
          <button type="button" title="Hapus tautan" className={btn(false)} disabled={!editor.isActive("link")} onClick={() => editor.chain().focus().unsetLink().run()}><Unlink className="w-4 h-4" /></button>
          <button type="button" title="Sisipkan gambar" className={btn(false)} onClick={addImage}><ImageIcon className="w-4 h-4" /></button>
          <span className="flex-1" />
          <button type="button" title="Batal" className={btn(false)} onClick={() => editor.chain().focus().undo().run()}><Undo className="w-4 h-4" /></button>
          <button type="button" title="Ulangi" className={btn(false)} onClick={() => editor.chain().focus().redo().run()}><Redo className="w-4 h-4" /></button>
        </div>
      ) : null}

      <EditorContent editor={editor} />
    </div>
  );
}
