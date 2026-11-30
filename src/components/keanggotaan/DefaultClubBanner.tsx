import Image from "next/image";
import TopoPattern from "@/components/TopoPattern";

/**
 * Banner bawaan untuk klub yang belum mengunggah banner: peta topografi orienteering
 * dengan overprint lintasan (start, kontrol bernomor, finish) dan identitas FONI DKI Jakarta.
 * Pojok kiri bawah dibiarkan kosong untuk logo klub.
 */
/** Koordinat dalam viewBox 1200×260; sengaja besar dan menembus tepi banner. */
const COURSE: [number, number][] = [[300, 236], [540, 70], [770, 222], [985, 28], [1170, 178]];

export default function DefaultClubBanner({ region }: { region: string }) {
  const [start, ...controls] = COURSE;
  const finish = controls.pop()!;
  const legs = COURSE.slice(0, -1).map((p, i) => [p, COURSE[i + 1]] as const);
  const trim = (a: [number, number], b: [number, number], ra: number, rb: number) => {
    const dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy);
    return { x1: a[0] + (dx / d) * ra, y1: a[1] + (dy / d) * ra, x2: b[0] - (dx / d) * rb, y2: b[1] - (dy / d) * rb };
  };
  return (
    <div className="absolute inset-0 overflow-hidden bg-[radial-gradient(120%_140%_at_85%_0%,#1b1b8a_0%,#0b0b62_38%,#06063f_100%)]" aria-hidden="true">
      <TopoPattern
        className="absolute inset-0 h-full w-full"
        width={1200} height={260}
        peaks={[{ x: 180, y: 70, r: 210, rings: 11, seed: 1.2 }, { x: 760, y: 210, r: 260, rings: 13, seed: 2.6 }, { x: 1120, y: 40, r: 190, rings: 10, seed: 4.1 }]}
        opacity={0.09}
      />
      <div className="absolute inset-0 bg-[linear-gradient(90deg,rgba(6,6,63,0.85)_0%,rgba(6,6,63,0.25)_45%,rgba(6,6,63,0)_70%)]" />

      {/* Overprint lintasan orienteering: ukuran besar, menembus tepi banner (terpotong overflow) dan lewat di belakang kartu */}
      <svg className="absolute inset-0 hidden h-full w-full md:block" viewBox="0 0 1200 260" preserveAspectRatio="xMidYMid slice">
        <g fill="none" stroke="#e0399b" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" opacity="0.85">
          {legs.map(([a, b], i) => { const t = trim(a, b, i === 0 ? 44 : 42, i === legs.length - 1 ? 60 : 42); return <line key={i} {...t} />; })}
          <path d={`M ${start[0]} ${start[1] - 42} L ${start[0] + 37} ${start[1] + 22} L ${start[0] - 37} ${start[1] + 22} Z`} />
          {controls.map(([x, y], i) => <circle key={i} cx={x} cy={y} r="40" />)}
          <circle cx={finish[0]} cy={finish[1]} r="38" /><circle cx={finish[0]} cy={finish[1]} r="56" />
        </g>
        <g fill="#e0399b" fontFamily="system-ui, sans-serif" fontSize="44" fontWeight="900" opacity="0.9">
          {controls.map(([x, y], i) => <text key={i} x={x + 48} y={y - 30}>{i + 1}</text>)}
        </g>
      </svg>

      <div className="relative mx-auto h-full max-w-6xl px-6">
        {/* Identitas FONI DKI Jakarta */}
        <div className="absolute inset-y-0 right-6 flex items-center">
          <div className="flex items-center gap-3 rounded-2xl bg-white px-4 py-3 shadow-[0_14px_40px_-12px_rgba(0,0,0,0.55)] md:gap-4 md:px-5 md:py-4">
            <div className="relative h-11 w-14 shrink-0 md:h-16 md:w-20">
              <Image src="/logo/logofonidki.png" alt="" fill sizes="80px" className="object-contain" />
            </div>
            <div className="border-l border-slate-200 pl-3 leading-tight text-foni-navy md:pl-4">
              <div className="text-[13px] font-black uppercase tracking-wide md:text-base">FONI DKI Jakarta</div>
              <div className="mt-1 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.16em] text-slate-500 md:text-[11px]">
                <span className="h-1.5 w-1.5 rounded-full bg-foni-orange" /> Klub orienteering
              </div>
              <div className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#d97f0f] md:text-[11px]">{region}</div>
            </div>
          </div>
        </div>

        {/* Bendera kontrol orienteering */}
        <div className="absolute bottom-4 right-6 h-5 w-5 overflow-hidden rounded-[3px] shadow-lg ring-1 ring-white/30">
          <div className="h-full w-full bg-[linear-gradient(135deg,#ffffff_50%,#faae47_50%)]" />
        </div>
      </div>
    </div>
  );
}
