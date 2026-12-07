/* eslint-disable @next/next/no-img-element -- gambar CDN Instagram bertanda tangan & berganti; tidak lewat optimasi */
import { ArrowUpRight, Heart, MessageCircle, Play, Copy } from "lucide-react";
import InstagramIcon from "@/components/icons/InstagramIcon";
import { compactId, type InstagramFeed, type InstagramSettings } from "@/lib/instagramTypes";

/** Bagian "Ikuti kami di Instagram" di beranda: profil + statistik + grid postingan terbaru. */
export default function InstagramSection({ feed, settings, preview = false }: { feed: InstagramFeed; settings: InstagramSettings; preview?: boolean }) {
  const { profile } = feed;
  const posts = feed.posts.slice(0, settings.count);
  const url = `https://www.instagram.com/${profile.username || settings.handle}/`;
  const stats = [
    { label: "Pengikut", value: profile.followers },
    { label: "Postingan", value: profile.posts },
    { label: "Mengikuti", value: profile.following },
  ];

  return (
    <section className={preview ? "" : "max-w-7xl mx-auto px-4 sm:px-6 mb-16 sm:mb-20 md:mb-32"} aria-labelledby="instagram-title">
      <div className="flex items-end justify-between gap-4 mb-6 sm:mb-10 px-2 sm:px-0">
        <div>
          <div className="flex items-center gap-3 mb-3 sm:mb-4">
            <div className="w-8 h-0.5 bg-foni-orange"></div>
            <span className="text-sm font-bold text-slate-400 uppercase tracking-widest">Media Sosial</span>
          </div>
          <h2 id="instagram-title" className="text-3xl sm:text-4xl md:text-5xl font-black text-slate-900 tracking-tight">{settings.title}</h2>
          {settings.description ? <p className="mt-3 max-w-xl text-sm text-slate-500 md:text-base">{settings.description}</p> : null}
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-12 lg:gap-6">
        {/* Profil */}
        <div className="flex flex-col rounded-3xl border border-slate-200 bg-white p-6 md:p-7 lg:col-span-4">
          <div className="flex items-center gap-4">
            <span className="rounded-full bg-[conic-gradient(from_210deg,#feda75,#fa7e1e,#d62976,#962fbf,#4f5bd5,#feda75)] p-[3px]">
              <span className="block rounded-full bg-white p-[3px]">
                {profile.picture ? (
                  <img src={profile.picture} alt={`Foto profil @${profile.username}`} width={72} height={72} className="h-[72px] w-[72px] rounded-full object-cover" loading="lazy" />
                ) : (
                  <img src="/logo/logofonidki.png" alt="" width={72} height={72} className="h-[72px] w-[72px] rounded-full bg-slate-50 object-contain p-2" />
                )}
              </span>
            </span>
            <div className="min-w-0">
              <p className="truncate text-lg font-extrabold text-slate-900">@{profile.username || settings.handle}</p>
              {profile.name ? <p className="truncate text-sm text-slate-500">{profile.name}</p> : null}
            </div>
          </div>

          <dl className="mt-6 grid grid-cols-3 divide-x divide-slate-100 rounded-2xl border border-slate-100 bg-slate-50/60 py-3 text-center">
            {stats.map((s) => (
              <div key={s.label} className="px-2">
                <dd className="text-xl font-black leading-tight text-slate-900 tabular-nums md:text-2xl" title={s.value.toLocaleString("id-ID")}>{compactId(s.value)}</dd>
                <dt className="mt-0.5 text-[11.5px] font-semibold uppercase tracking-wider text-slate-400">{s.label}</dt>
              </div>
            ))}
          </dl>

          {profile.biography ? <p className="mt-5 line-clamp-4 whitespace-pre-line text-[14px] leading-relaxed text-slate-600">{profile.biography}</p> : null}

          <a href={url} target="_blank" rel="noopener noreferrer"
            className="mt-6 inline-flex items-center justify-center gap-2 rounded-full bg-foni-navy px-5 py-3 text-sm font-bold text-white transition-colors hover:bg-slate-800 lg:mt-auto">
            <InstagramIcon className="h-4 w-4" /> Ikuti @{profile.username || settings.handle} <ArrowUpRight className="h-4 w-4" />
          </a>
        </div>

        {/* Postingan terbaru */}
        <ul className="grid grid-cols-3 gap-1.5 sm:gap-3 lg:col-span-8">
          {posts.map((p) => (
            <li key={p.id}>
              <a href={p.permalink} target="_blank" rel="noopener noreferrer" className="group relative block aspect-square overflow-hidden rounded-xl bg-slate-100 sm:rounded-2xl"
                aria-label={p.caption ? `Buka postingan: ${p.caption.slice(0, 80)}` : "Buka postingan Instagram"}>
                {p.image ? (
                  <img src={p.image} alt={p.caption?.slice(0, 120) ?? ""} loading="lazy" className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.04]" />
                ) : (
                  <span className="absolute inset-0 grid place-items-center bg-[linear-gradient(135deg,#eef0f6,#f8f9fc)] text-slate-300"><InstagramIcon className="h-8 w-8" /></span>
                )}
                {p.type !== "IMAGE" ? (
                  <span className="absolute right-2 top-2 text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.6)]">{p.type === "VIDEO" ? <Play className="h-4 w-4 fill-current" /> : <Copy className="h-4 w-4" />}</span>
                ) : null}
                {p.likes != null || p.comments != null ? (
                  <span className="absolute inset-0 flex items-center justify-center gap-4 bg-slate-950/45 text-sm font-bold text-white opacity-0 transition-opacity group-hover:opacity-100">
                    {p.likes != null ? <span className="inline-flex items-center gap-1"><Heart className="h-4 w-4 fill-current" />{compactId(p.likes)}</span> : null}
                    {p.comments != null ? <span className="inline-flex items-center gap-1"><MessageCircle className="h-4 w-4 fill-current" />{compactId(p.comments)}</span> : null}
                  </span>
                ) : null}
              </a>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
