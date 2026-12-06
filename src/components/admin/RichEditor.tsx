"use client";

import { useState } from "react";
import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import ImageExt from "@tiptap/extension-image";
import { NodeSelection } from "@tiptap/pm/state";
import type { Editor } from "@tiptap/react";

/** Gambar + atribut data-layout (tata letak manual deretan gambar di halaman berita). */
const ArticleImage = ImageExt.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      layout: {
        default: null,
        parseHTML: (el: HTMLElement) => el.getAttribute("data-layout"),
        renderHTML: (a: { layout?: string | null }) => (a.layout && a.layout !== "auto" ? { "data-layout": a.layout } : {}),
      },
    };
  },
});

const LAYOUTS = [
  { value: "auto", label: "Otomatis", hint: "Disusun per baris sesuai rasio (landscape & portrait berdampingan)" },
  { value: "full", label: "Penuh", hint: "Setiap gambar selebar artikel, bertumpuk" },
  { value: "2", label: "2 kolom", hint: "Grid 2 kolom seragam (dipotong 4:3)" },
  { value: "3", label: "3 kolom", hint: "Grid 3 kolom seragam (dipotong 4:3)" },
] as const;

type Unit = { from: number; to: number; imgPos: number };
/** Deretan gambar (gambar + keterangan "Sumber:" opsional) yang memuat gambar terpilih. */
function imageGroup(editor: Editor) {
  const { doc, selection } = editor.state;
  const kids: { node: import("@tiptap/pm/model").Node; offset: number }[] = [];
  doc.forEach((node, offset) => kids.push({ node, offset }));
  const isCap = (n: import("@tiptap/pm/model").Node) => n.type.name === "paragraph" && n.textContent.trim().startsWith("Sumber:");
  const units: Unit[] = [];
  for (let i = 0; i < kids.length; i++) {
    const k = kids[i];
    if (k.node.type.name !== "image") continue;
    let to = k.offset + k.node.nodeSize;
    if (kids[i + 1] && isCap(kids[i + 1].node)) { to = kids[i + 1].offset + kids[i + 1].node.nodeSize; i++; }
    units.push({ from: k.offset, to, imgPos: k.offset });
  }
  const groups: Unit[][] = [];
  for (const u of units) { const g = groups[groups.length - 1]; if (g && g[g.length - 1].to === u.from) g.push(u); else groups.push([u]); }
  const at = selection.from;
  const group = groups.find((g) => g.some((u) => at >= u.from && at < u.to)) ?? null;
  const index = group ? group.findIndex((u) => at >= u.from && at < u.to) : -1;
  return { group, index };
}

/** Ukuran asli gambar (untuk tata letak otomatis di halaman berita). */
async function sizeOf(src: Blob | string): Promise<[number, number] | null> {
  try {
    if (typeof src !== "string") { const b = await createImageBitmap(src); const d: [number, number] = [b.width, b.height]; b.close(); return d; }
    return await new Promise((res) => { const im = new window.Image(); im.onload = () => res([im.naturalWidth, im.naturalHeight]); im.onerror = () => res(null); im.src = src; });
  } catch { return null; }
}
import {
  Bold, Italic, Heading2, Heading3, List, ListOrdered, Quote, Link2, Unlink, ImageIcon, Undo, Redo,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useConfirm } from "@/components/admin/ConfirmDialog";
import { createBrowserSupabase } from "@/lib/supabase/client";
import { compressImage, extOf } from "@/lib/compressImage";
import ImageGuideNote from "./ImageGuideNote";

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
      ArticleImage.configure({ inline: false }),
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

  type ImgDialog = { mode: "upload" | "url"; src: string; credit: string; url: string; files: File[]; busy?: string; error?: string };
  const [imgDialog, setImgDialog] = useState<ImgDialog | null>(null);
  const patch = (p: Partial<ImgDialog>) => setImgDialog((d) => (d ? { ...d, ...p } : d));
  const esc = (t: string) => t.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

  /** HTML gambar + keterangan sumber (opsional) di bawahnya. */
  const figureHtml = (src: string, credit: string, url: string, dims: [number, number] | null) => {
    let html = `<img src="${esc(src)}" alt="${esc(credit)}"${dims ? ` width="${dims[0]}" height="${dims[1]}"` : ""}>`;
    if (credit || url) {
      const label = credit || (() => { try { return new URL(url).hostname.replace(/^www\./, ""); } catch { return url; } })();
      html += `<p><em>Sumber: ${url ? `<a href="${esc(url)}" target="_blank">${esc(label)}</a>` : esc(label)}</em></p>`;
    }
    return html;
  };

  async function insertImage() {
    if (!editor || !imgDialog) return;
    const credit = imgDialog.credit.trim(), url = imgDialog.url.trim();
    if (url && !/^https?:\/\//i.test(url)) return patch({ error: "Link sumber harus diawali https://" });
    let srcs: { src: string; dims: [number, number] | null }[] = [];
    if (imgDialog.mode === "url") {
      const src = imgDialog.src.trim();
      if (!/^https?:\/\//i.test(src)) return patch({ error: "URL gambar harus diawali https://" });
      patch({ busy: "Membaca ukuran gambar…", error: undefined });
      srcs = [{ src, dims: await sizeOf(src) }];
    } else {
      const files = imgDialog.files;
      if (!files.length) return patch({ error: "Pilih minimal satu gambar." });
      const supabase = createBrowserSupabase();
      let failed = 0;
      for (let i = 0; i < files.length; i++) {
        patch({ busy: `Mengunggah ${i + 1}/${files.length}…`, error: undefined });
        try {
          const blob = await compressImage(files[i]);
          const path = `berita/${crypto.randomUUID()}.${extOf(blob.type || files[i].type)}`;
          const { error } = await supabase.storage.from("media").upload(path, blob, { cacheControl: "31536000", upsert: false, contentType: blob.type || files[i].type });
          if (error) throw error;
          srcs.push({ src: supabase.storage.from("media").getPublicUrl(path).data.publicUrl, dims: await sizeOf(blob) });
        } catch { failed++; }
      }
      if (!srcs.length) return patch({ busy: undefined, error: "Semua gambar gagal diunggah. Coba lagi." });
      if (failed) window.setTimeout(() => alert(`${failed} gambar gagal diunggah dan dilewati.`), 0);
    }
    editor.chain().focus().insertContent(srcs.map((x) => figureHtml(x.src, credit, url, x.dims)).join("")).run();
    setImgDialog(null);
  }
  function addImage() { setImgDialog({ mode: "upload", src: "", credit: "", url: "", files: [] }); }

  /** Atur tata letak seluruh deretan gambar tempat gambar terpilih berada. */
  function setGroupLayout(value: string) {
    if (!editor) return;
    const { group } = imageGroup(editor); if (!group) return;
    const tr = editor.state.tr;
    for (const u of group) { const node = tr.doc.nodeAt(u.imgPos); if (node) tr.setNodeMarkup(u.imgPos, undefined, { ...node.attrs, layout: value === "auto" ? null : value }); }
    editor.view.dispatch(tr);
  }
  /** Geser gambar terpilih (beserta keterangannya) satu posisi di dalam deretan. */
  function moveImage(dir: -1 | 1) {
    if (!editor) return;
    const { group, index } = imageGroup(editor); if (!group || index < 0) return;
    const j = index + dir; if (j < 0 || j >= group.length) return;
    const [a, b] = dir === 1 ? [group[index], group[j]] : [group[j], group[index]];
    const { doc } = editor.state;
    const first = doc.slice(a.from, a.to).content, second = doc.slice(b.from, b.to).content;
    const tr = editor.state.tr.replaceWith(a.from, b.to, second.append(first));
    const newPos = dir === 1 ? a.from + second.size : a.from;
    tr.setSelection(NodeSelection.create(tr.doc, newPos));
    editor.view.dispatch(tr.scrollIntoView());
    editor.commands.focus();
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

      {editor?.isActive("image") ? (() => {
        const { group, index } = imageGroup(editor);
        const current = (editor.getAttributes("image").layout as string | null) ?? "auto";
        return (
          <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 bg-foni-navy/[0.03] px-3 py-2 text-[12px]">
            <span className="font-semibold text-slate-600">Tata letak {group && group.length > 1 ? `${group.length} gambar berderet` : "gambar"}:</span>
            <div className="flex overflow-hidden rounded-md border border-slate-200 bg-white">
              {LAYOUTS.map((l) => (
                <button key={l.value} type="button" title={l.hint} onClick={() => setGroupLayout(l.value)}
                  className={cn("px-2.5 py-1 font-medium", current === l.value ? "bg-foni-navy text-white" : "text-slate-600 hover:bg-slate-100")}>{l.label}</button>
              ))}
            </div>
            {group && group.length > 1 ? (
              <div className="flex items-center gap-1">
                <button type="button" onClick={() => moveImage(-1)} disabled={index <= 0} className="rounded-md border border-slate-200 bg-white px-2 py-1 font-medium text-slate-600 hover:bg-slate-100 disabled:opacity-40">← Geser</button>
                <button type="button" onClick={() => moveImage(1)} disabled={index >= group.length - 1} className="rounded-md border border-slate-200 bg-white px-2 py-1 font-medium text-slate-600 hover:bg-slate-100 disabled:opacity-40">Geser →</button>
                <span className="text-slate-400">urutan {index + 1}/{group.length}</span>
              </div>
            ) : null}
            <span className="basis-full text-[11.5px] text-slate-400">Gambar yang disisipkan berurutan otomatis disusun menjadi galeri di halaman berita. Tarik gambar untuk memindahkannya ke posisi lain.</span>
          </div>
        );
      })() : null}

      <EditorContent editor={editor} />

      {imgDialog ? (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-900/40 p-4" role="dialog" aria-modal="true" aria-label="Sisipkan gambar" onClick={() => { if (!imgDialog.busy) setImgDialog(null); }}>
          <div className="w-full max-w-md space-y-3 rounded-xl bg-white p-5 shadow-xl" onClick={(e) => e.stopPropagation()}>
            <div>
              <h3 className="text-[15px] font-bold text-slate-900">Sisipkan gambar</h3>
              <p className="text-[12.5px] text-slate-500">Unggah satu atau beberapa gambar sekaligus, atau tempel URL gambar.</p>
            </div>
            <div className="grid grid-cols-2 rounded-lg bg-slate-100 p-1 text-[12.5px] font-semibold" role="tablist">
              {(["upload", "url"] as const).map((m) => (
                <button key={m} type="button" role="tab" aria-selected={imgDialog.mode === m} onClick={() => patch({ mode: m, error: undefined })}
                  className={`rounded-md py-1.5 ${imgDialog.mode === m ? "bg-white text-foni-navy shadow-sm" : "text-slate-500"}`}>{m === "upload" ? "Unggah dari perangkat" : "Tempel URL"}</button>
              ))}
            </div>
            {imgDialog.mode === "upload" ? (
              <div>
                <label className="flex cursor-pointer flex-col items-center gap-1 rounded-lg border border-dashed border-slate-300 bg-slate-50 px-3 py-5 text-center hover:bg-slate-100"
                  onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); patch({ files: [...imgDialog.files, ...[...e.dataTransfer.files].filter((f) => f.type.startsWith("image/"))].slice(0, 20), error: undefined }); }}>
                  <span className="text-[13px] font-semibold text-slate-700">Pilih atau seret gambar</span>
                  <span className="text-[12px] text-slate-500">Bisa banyak sekaligus (maks 20). Otomatis diperkecil sebelum diunggah.</span>
                  <input type="file" accept="image/*" multiple className="sr-only" onChange={(e) => patch({ files: [...imgDialog.files, ...[...(e.target.files ?? [])]].slice(0, 20), error: undefined })} />
                </label>
                <ImageGuideNote kind="artikel" className="mt-2" />
                {imgDialog.files.length ? (
                  <ul className="mt-2 max-h-28 space-y-1 overflow-y-auto text-[12px] text-slate-600">
                    {imgDialog.files.map((f, i) => (
                      <li key={i} className="flex items-center justify-between gap-2 rounded bg-slate-50 px-2 py-1">
                        <span className="truncate">{i + 1}. {f.name}</span>
                        <button type="button" onClick={() => patch({ files: imgDialog.files.filter((_, k) => k !== i) })} className="shrink-0 text-slate-400 hover:text-red-600" aria-label={`Hapus ${f.name}`}>×</button>
                      </li>
                    ))}
                  </ul>
                ) : null}
              </div>
            ) : (
              <label className="block text-[12.5px] font-medium text-slate-700">URL gambar <span className="text-red-500">*</span>
                <input autoFocus value={imgDialog.src} onChange={(e) => patch({ src: e.target.value, error: undefined })} placeholder="https://" className="mt-1 h-10 w-full rounded-md border border-slate-300 px-3 text-[13.5px] outline-none focus:border-foni-navy focus:ring-2 focus:ring-foni-navy/15" />
              </label>
            )}
            <label className="block text-[12.5px] font-medium text-slate-700">Sumber gambar <span className="font-normal text-slate-400">(opsional)</span>
              <input value={imgDialog.credit} onChange={(e) => patch({ credit: e.target.value })} maxLength={140} placeholder="Mis. Dok. FONI DKI Jakarta / nama fotografer" className="mt-1 h-10 w-full rounded-md border border-slate-300 px-3 text-[13.5px] outline-none focus:border-foni-navy focus:ring-2 focus:ring-foni-navy/15" />
            </label>
            <label className="block text-[12.5px] font-medium text-slate-700">Link sumber <span className="font-normal text-slate-400">(opsional)</span>
              <input value={imgDialog.url} onChange={(e) => patch({ url: e.target.value, error: undefined })} placeholder="https://" className="mt-1 h-10 w-full rounded-md border border-slate-300 px-3 text-[13.5px] outline-none focus:border-foni-navy focus:ring-2 focus:ring-foni-navy/15" />
            </label>
            <p className="text-[12px] text-slate-500">Bila diisi, keterangan &ldquo;Sumber: …&rdquo; muncul di bawah setiap gambar yang disisipkan dan tetap bisa diedit di isi berita.</p>
            {imgDialog.error ? <p className="text-[12.5px] font-medium text-red-600">{imgDialog.error}</p> : null}
            <div className="flex justify-end gap-2 pt-1">
              <button type="button" onClick={() => setImgDialog(null)} className="rounded-full px-4 py-2 text-[13px] font-semibold text-slate-600 hover:bg-slate-100">Batal</button>
              <button type="button" onClick={() => void insertImage()} disabled={Boolean(imgDialog.busy) || (imgDialog.mode === "url" ? !imgDialog.src.trim() : !imgDialog.files.length)} className="rounded-full bg-foni-navy px-4 py-2 text-[13px] font-semibold text-white disabled:opacity-50">
                {imgDialog.busy ?? (imgDialog.mode === "upload" && imgDialog.files.length > 1 ? `Unggah & sisipkan ${imgDialog.files.length} gambar` : "Sisipkan")}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
