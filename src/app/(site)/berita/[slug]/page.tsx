import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Calendar, ArrowLeft, Tag, ChevronRight } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { layoutArticleImages } from "@/lib/articleLayout";
import { ogImageUrl } from "@/lib/ogImage";
import ShareMenu from "@/components/berita/ShareMenu";
import type { Metadata } from "next";
import { cache } from "react";
import { SITE_URL } from "@/lib/site";

export const revalidate = 60; // Revalidate every 60 seconds


const getArticle = cache(async (slug: string) => {
  const { data, error } = await supabase
    .from("berita")
    .select("*")
    .eq("slug", slug)
    .eq("is_published", true)
    .single();

  return { data, error };
});

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const { data: article } = await getArticle(slug);

  if (!article) {
    return {
      title: "Berita Tidak Ditemukan",
      robots: { index: false, follow: false },
    };
  }

  const url = `${SITE_URL}/berita/${slug}`;
  const title = (article.title as string).trim();
  // Judul saat dibagikan (WhatsApp, Facebook, X) ikut menyebut nama organisasi; <title> sudah diberi akhiran oleh layout.
  const shareTitle = `${title} | FONI DKI Jakarta`;
  // Deskripsi: meta description → ringkasan → paragraf pembuka isi berita; dipotong rapi ±200 karakter.
  const description = clip(
    plain(article.meta_description as string | null) || plain(article.excerpt as string | null) || leadFromHtml(article.content as string | null) || `Berita FONI Pengprov DKI Jakarta: ${title}`,
    200,
  );
  const image = ogImageUrl(article.image as string) ?? `${SITE_URL}/logo/LOGO_FONI_DKI.jpg`;
  const category = (article.category as string | null)?.trim() || undefined;

  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: {
      type: "article",
      locale: "id_ID",
      siteName: "FONI Pengprov DKI Jakarta",
      url,
      title: shareTitle,
      description,
      images: [{ url: image, width: 1200, height: 630, alt: title }],
      publishedTime: (article.published_at as string | null) ?? undefined,
      modifiedTime: (article.updated_at as string | null) ?? undefined,
      section: category,
      tags: category ? [category] : undefined,
    },
    twitter: {
      card: "summary_large_image",
      title: shareTitle,
      description,
      images: [{ url: image, alt: title }],
    },
  };
}

/** Teks polos satu baris: tanpa tag HTML, entitas umum, emoji berlebih, dan spasi ganda. */
function plain(t: string | null | undefined) {
  if (!t) return "";
  return t
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
    .replace(/\s+/g, " ")
    .trim();
}

/** Paragraf pembuka isi berita (minimal 60 karakter) untuk deskripsi bila ringkasan kosong. */
function leadFromHtml(html: string | null | undefined) {
  if (!html) return "";
  for (const m of html.matchAll(/<p[^>]*>([\s\S]*?)<\/p>/gi)) {
    const t = plain(m[1]);
    if (t.length >= 60) return t;
  }
  return plain(html);
}

const clip = (t: string, n: number) => (t.length > n ? `${t.slice(0, n - 1).replace(/\s+\S*$/, "")}…` : t);

export default async function BeritaDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const shareUrl = `${SITE_URL}/berita/${slug}`;

  const { data: article, error } = await getArticle(slug);

  if (error) {
    console.error("Failed to fetch article:", error);
    notFound();
  }

  if (!article) {
    notFound();
  }

  // Format date
  const formattedDate = new Date(article.published_at).toLocaleDateString('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric'
  });

  const contentHtml = await layoutArticleImages(article.content ?? "");

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "NewsArticle",
    headline: article.title,
    description: article.excerpt,
    image: [article.image],
    datePublished: article.published_at,
    dateModified: article.created_at,
    author: { "@type": "Organization", name: "Redaksi FONI DKI" },
    publisher: {
      "@type": "Organization",
      name: "FONI Pengprov DKI Jakarta",
      logo: {
        "@type": "ImageObject",
        url: `${SITE_URL}/logo/LOGO_FONI_DKI.jpg`,
      },
    },
    mainEntityOfPage: {
      "@type": "WebPage",
      "@id": shareUrl,
    },
  };

  return (
    <div className="min-h-screen bg-slate-50 pt-38 pb-24">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      {/* Breadcrumbs */}
      <div className="max-w-4xl mx-auto px-6 mb-8">
        <div className="flex items-center gap-2 text-sm font-medium text-slate-500">
          <Link href="/" className="hover:text-foni-navy transition-colors">Beranda</Link>
          <ChevronRight className="w-4 h-4" />
          <Link href="/berita" className="hover:text-foni-navy transition-colors">Berita</Link>
          <ChevronRight className="w-4 h-4" />
          <span className="text-slate-900 truncate">{article.title}</span>
        </div>
      </div>

      <article className="max-w-4xl mx-auto px-6">
        {/* Article Header */}
        <header className="mb-12">
          <div className="flex items-center gap-3 mb-6">
            <span className="px-4 py-1.5 rounded-full bg-blue-50 border border-blue-100 text-xs font-bold text-foni-navy uppercase tracking-widest">
              {article.category}
            </span>
            <span className="text-sm font-bold text-slate-400 flex items-center gap-2">
              <Calendar className="w-4 h-4" /> {formattedDate}
            </span>
          </div>

          <h1 className="text-4xl md:text-5xl lg:text-6xl font-black text-slate-900 leading-tight tracking-tight mb-8">
            {article.title}
          </h1>

          <div className="flex items-center justify-between py-6 border-y border-slate-200">
            <div className="flex items-center gap-4">
              <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-full bg-white ring-1 ring-slate-200 shadow-sm">
                <Image src="/logo/logofonidki.png" alt="FONI DKI Jakarta" fill sizes="48px" className="scale-[1.08] object-contain p-0.5" />
              </div>
              <div>
                <div className="font-bold text-slate-900">Redaksi FONI DKI</div>
                <div className="text-sm text-slate-500">Official Publisher</div>
              </div>
            </div>
            
            <ShareMenu title={article.title} url={shareUrl} />
          </div>
        </header>

        {/* Featured Image */}
        <figure className="mb-12">
          <div className="relative w-full aspect-video rounded-4xl overflow-hidden bg-slate-100 shadow-lg border border-slate-200">
            <Image 
              src={article.image} 
              alt={article.title}
              fill
              className="object-cover"
              priority
            />
          </div>
          {article.image_credit || article.image_credit_url ? (
            <figcaption className="mt-3 px-1 text-[13px] text-slate-500">
              Sumber gambar:{" "}
              {article.image_credit_url ? (
                <a href={article.image_credit_url} target="_blank" rel="noopener noreferrer nofollow" className="font-medium text-foni-navy hover:underline">{article.image_credit || new URL(article.image_credit_url).hostname.replace(/^www\./, "")}</a>
              ) : <span className="font-medium text-slate-600">{article.image_credit}</span>}
            </figcaption>
          ) : null}
        </figure>

        {/* Article Content */}
        <div className="prose prose-lg prose-slate max-w-none mb-16">
          {/* Excerpt as lead paragraph */}
          <p className="text-xl md:text-2xl text-slate-600 font-medium leading-relaxed mb-8">
            {article.excerpt}
          </p>

          {/* Main Content Rendered as HTML */}
          <div 
            className="text-slate-700 leading-loose space-y-6 [&>p]:mb-6 [&>h2]:text-3xl [&>h2]:font-bold [&>h2]:text-slate-900 [&>h2]:mt-12 [&>h2]:mb-6 [&>ul]:list-disc [&>ul]:pl-6 [&>ul>li]:mb-2"
            dangerouslySetInnerHTML={{ __html: contentHtml }} 
          />
        </div>

        {/* Tags */}
        <div className="flex items-center gap-4 py-8 border-t border-slate-200">
          <Tag className="w-5 h-5 text-slate-400" />
          <div className="flex flex-wrap gap-2">
            <span className="px-4 py-2 rounded-xl bg-slate-100 text-sm font-bold text-slate-600">FONI DKI</span>
            <span className="px-4 py-2 rounded-xl bg-slate-100 text-sm font-bold text-slate-600">Orienteering</span>
            <span className="px-4 py-2 rounded-xl bg-slate-100 text-sm font-bold text-slate-600">{article.category}</span>
          </div>
        </div>

        {/* Back Button */}
        <div className="mt-12 text-center">
          <Link 
            href="/berita" 
            className="inline-flex items-center gap-3 px-8 py-4 rounded-full bg-slate-900 text-white font-bold text-sm hover:bg-foni-navy transition-all shadow-lg hover:shadow-xl hover:-translate-y-1"
          >
            <ArrowLeft className="w-4 h-4" />
            Kembali ke Indeks Berita
          </Link>
        </div>
      </article>
    </div>
  );
}
