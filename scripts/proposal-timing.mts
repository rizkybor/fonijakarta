/**
 * Proposal kerja sama jangka panjang Timing System (PDF A4).
 *  - SPORTident Indonesia: Bahasa Indonesia
 *  - Huichang Technology: satu dokumen dwibahasa English + 中文
 *  - OLAND (teamwear orienteering): English — mitra apparel resmi
 *  - COROS (jam GPS & Training Hub): English — mitra wearable performa resmi
 *  - DJI (drone pemetaan & kamera): English — mitra drone & imaging resmi
 *  - Arei Outdoor Gear: Bahasa Indonesia — mitra resmi perlengkapan outdoor
 *  - EIGER Adventure: Bahasa Indonesia — mitra resmi perlengkapan outdoor
 *  - Speed Jersey (PT SAB Indo Industries): Bahasa Indonesia — mitra resmi jersey
 *  - Pinnacle Pro: Bahasa Indonesia — Presenting Partner Jakarta Orienteering Youth Series
 * Halaman 1 sampul, halaman 2 surat pengantar resmi, halaman 3+ isi proposal.
 * Keluaran: assets/kerjasama/ (gitignored)
 * Jalankan: PW=/path/ke/node_modules/playwright-core BIN=/path/ke/chrome npx tsx scripts/proposal-timing.mts
 */
import sharp from "sharp";
import { mkdirSync, writeFileSync, statSync, readFileSync, unlinkSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { createRequire } from "node:module";
import { topoLines, type TopoPeak } from "../src/lib/topo";

const OUT = "assets/kerjasama";
mkdirSync(OUT, { recursive: true });
const logo = `data:image/png;base64,${(await sharp("public/logo/logofonidki.png").extract({ left: 80, top: 630, width: 1840, height: 800 }).resize(700).png().toBuffer()).toString("base64")}`;

type Lang = "id" | "en" | "zh";
type Partner = { key: string; name: string; nameZh?: string; address?: string; system: string; card: string; prior?: boolean };

const ORG = {
  id: { name: "Federasi Orienteering Nasional Indonesia", unit: "Pengurus Provinsi DKI Jakarta" },
  en: { name: "Indonesian Orienteering Federation (FONI)", unit: "DKI Jakarta Provincial Board" },
  zh: { name: "印度尼西亚全国定向运动联合会（FONI）", unit: "雅加达首都特区省级理事会" },
} as const;
const ADDRESS = "GOR Cendrawasih, Jl. Cendrawasih X No. 4, RT.6/RW.17, Cengkareng Barat, Cengkareng, Jakarta Barat 11730";
const CONTACT = "fonijakarta@gmail.com · www.fonijakarta.web.id";
const SIGN = { chair: "Fauzi Umar, S.Ikom", secretary: "Rizky Ajie Kurniawan" };

/** Teks per bahasa. Isi proposal disusun umum lalu disesuaikan dengan nama sistem & kartu mitra. */
function texts(lang: Lang, p: Partner) {
  const S = p.system, C = p.card, N = lang === "zh" && p.nameZh ? `${p.name}（${p.nameZh}）` : p.name;
  if (lang === "id") return {
    docTitle: "Proposal Kerja Sama Jangka Panjang", docSub: "Sistem Pencatatan Waktu (Timing System) Orienteering", to: "Diajukan kepada", date: "Jakarta, Desember 2026",
    letter: {
      no: "Nomor", att: "Lampiran", subj: "Perihal", noVal: "…… /FONI-DKI/XII/2026", attVal: "1 (satu) berkas proposal", subjVal: "Permohonan Kerja Sama Jangka Panjang Timing System",
      to: `Kepada Yth.<br/>Pimpinan ${N}${p.address ? `<br/>${p.address}` : ""}<br/>di Tempat`,
      greet: "Dengan hormat,",
      body: [
        "Federasi Orienteering Nasional Indonesia (FONI) Pengurus Provinsi DKI Jakarta menyampaikan salam hormat dan apresiasi atas kontribusi " + N + " dalam perkembangan olahraga orienteering" + (p.prior ? ", termasuk dukungan sistem pencatatan waktu pada Bogor IOOC & Kejurnas Orienteering FONI 2025." : "."),
        "Sejalan dengan program pembinaan atlet, penyelenggaraan kejuaraan tingkat provinsi, serta persiapan menuju multi-event nasional, FONI DKI Jakarta bermaksud menjalin kerja sama jangka panjang di bidang sistem pencatatan waktu (timing system) dengan " + N + ". Kerja sama ini diharapkan mencakup pengadaan perangkat, dukungan teknis kejuaraan, pelatihan operator, program kartu atlet, serta integrasi data hasil lomba.",
        "Bersama surat ini kami lampirkan proposal yang memuat usulan bentuk kerja sama, hak dan kewajiban, serta tahapan pelaksanaan. Kami terbuka untuk berdiskusi lebih lanjut, baik secara daring maupun tatap muka, guna menyepakati Nota Kesepahaman (MoU) yang saling menguntungkan.",
        "Demikian surat ini kami sampaikan. Atas perhatian dan kerja sama yang baik, kami ucapkan terima kasih.",
      ],
      place: "Jakarta, …… Desember 2026", org: "Hormat kami,<br/>FONI Pengurus Provinsi DKI Jakarta", chair: "Ketua Umum", sec: "Sekretaris Umum",
    },
    sections: [
      ["Tentang FONI DKI Jakarta", `<p>FONI Pengurus Provinsi DKI Jakarta membina olahraga orienteering di lima wilayah kota dan Kepulauan Seribu melalui Pengurus Cabang dan klub-klub anggota. DKI Jakarta meraih <b>Juara Umum FORNAS tiga kali berturut-turut</b> (Sumatera Selatan 2021, Jawa Barat 2023, NTB 2025); pada FORNAS VIII NTB 2025 kontingen DKI Jakarta meraih 18 medali (6 emas, 6 perak, 6 perunggu).</p><p>Informasi resmi, direktori klub dan atlet, galeri peta orienteering, kalender kegiatan, serta hasil lomba dipublikasikan melalui <b>www.fonijakarta.web.id</b>.</p>`],
      ["Latar Belakang", `<p>Kejuaraan provinsi, seleksi atlet, latihan bersama, dan kegiatan sekolah membutuhkan pencatatan waktu elektronik yang akurat dan konsisten. Saat ini perangkat masih disewa per kegiatan (termasuk pada Pra Seleksi I, 13 Desember 2026), sehingga standar, ketersediaan, dan kesiapan operator belum terjamin sepanjang tahun. Kemitraan jangka panjang dengan penyedia timing system akan memberi kepastian perangkat, biaya yang terencana, serta kapasitas teknis yang berkelanjutan.</p>`],
      ["Tujuan Kerja Sama", `<ul><li>Menjamin ketersediaan ${S} yang andal untuk seluruh agenda resmi FONI DKI Jakarta.</li><li>Menyeragamkan standar pencatatan waktu dari tingkat klub hingga kejuaraan provinsi.</li><li>Membangun kemampuan operator timing di tingkat provinsi, cabang, dan klub.</li><li>Memperluas penggunaan ${S} di komunitas orienteering Jakarta.</li></ul>`],
      ["Usulan Bentuk Kerja Sama", `<table class="grid"><tr><th>Program</th><th>Uraian</th></tr>
        <tr><td><b>1. Mitra Resmi Timing</b></td><td>${N} sebagai <i>Official Timing Partner</i> FONI DKI Jakarta pada kejuaraan dan kegiatan resmi selama masa kerja sama.</td></tr>
        <tr><td><b>2. Pengadaan bertahap</b></td><td>Paket perangkat dasar (stasiun kontrol, start/finish, master station, ${C}) dengan harga khusus federasi; skema pembayaran bertahap atau sewa-beli.</td></tr>
        <tr><td><b>3. Sewa prioritas</b></td><td>Tarif sewa tahunan yang tetap dan prioritas ketersediaan unit tambahan untuk kejuaraan besar.</td></tr>
        <tr><td><b>4. Dukungan teknis</b></td><td>Pendampingan teknisi di lokasi untuk kejuaraan utama dan dukungan jarak jauh untuk kegiatan lain.</td></tr>
        <tr><td><b>5. Pelatihan operator</b></td><td>Pelatihan dan sertifikasi operator timing (<i>train-the-trainer</i>) bagi pengurus provinsi, cabang, dan klub.</td></tr>
        <tr><td><b>6. Program kartu atlet</b></td><td>${C} pribadi dengan harga khusus bagi atlet terdaftar; nomor kartu tercatat pada profil atlet FONI DKI Jakarta.</td></tr>
        <tr><td><b>7. Integrasi data</b></td><td>Ekspor hasil dalam format standar (mis. IOF XML / CSV) untuk dipublikasikan di website resmi.</td></tr>
        <tr><td><b>8. Garansi & perawatan</b></td><td>Garansi, layanan servis, ketersediaan suku cadang, dan pembaruan perangkat lunak dengan waktu respons yang disepakati.</td></tr>
        <tr><td><b>9. Eksposur & promosi</b></td><td>Logo mitra di materi kejuaraan dan website, demo produk di kegiatan, serta konten bersama di media sosial.</td></tr></table>`],
      ["Hak dan Kewajiban", `<table class="grid two"><tr><th>FONI DKI Jakarta</th><th>${N}</th></tr><tr><td><ul><li>Menggunakan ${S} pada kegiatan resmi selama masa kerja sama.</li><li>Menampilkan identitas mitra pada materi kejuaraan dan website.</li><li>Menyiapkan peserta pelatihan dan menjaga perangkat sesuai petunjuk.</li><li>Menyampaikan rencana kegiatan tahunan dan laporan penggunaan.</li></ul></td><td><ul><li>Menyediakan perangkat dan harga sesuai paket yang disepakati.</li><li>Memberikan dukungan teknis, pelatihan, dan layanan purna jual.</li><li>Menyediakan dokumentasi dan format ekspor data hasil.</li><li>Memperoleh hak eksposur sebagai mitra resmi timing.</li></ul></td></tr></table>`],
      ["Manfaat bagi Mitra", `<ul><li>Referensi penggunaan resmi di tingkat provinsi oleh juara umum FORNAS.</li><li>Basis pengguna berkelanjutan: klub, atlet, sekolah, dan komunitas di Jakarta.</li><li>Eksposur merek pada kejuaraan, website resmi, dan media sosial FONI DKI Jakarta.</li><li>Masukan lapangan untuk pengembangan produk di kondisi sprint perkotaan dan taman.</li></ul>`],
      ["Jangka Waktu dan Mekanisme", `<ul><li><b>Nota Kesepahaman (MoU)</b> berlaku 3 (tiga) tahun dan dapat diperpanjang.</li><li><b>Perjanjian Kerja Sama (PKS) teknis</b> tahunan memuat paket perangkat, harga, dan jadwal dukungan.</li><li>Evaluasi bersama setiap akhir tahun berdasarkan indikator keberhasilan.</li><li>Komunikasi melalui narahubung yang ditunjuk masing-masing pihak.</li></ul>`],
      ["Indikator Keberhasilan", `<ul><li>Seluruh kejuaraan resmi provinsi memakai ${S} tanpa gangguan berarti.</li><li>Jumlah operator terlatih di setiap wilayah.</li><li>Jumlah atlet terdaftar yang memiliki ${C} pribadi.</li><li>Hasil lomba terpublikasi di website resmi paling lambat 1×24 jam.</li></ul>`],
      ["Rencana Tahapan", `<table class="grid"><tr><th>Waktu</th><th>Kegiatan</th></tr><tr><td>Januari 2027</td><td>Diskusi awal dan penyusunan draf MoU</td></tr><tr><td>Februari 2027</td><td>Penandatanganan MoU dan PKS tahun pertama</td></tr><tr><td>Maret 2027</td><td>Pengadaan tahap 1 dan pelatihan operator</td></tr><tr><td>2027</td><td>Penerapan pada kejuaraan dan kegiatan resmi</td></tr><tr><td>Desember 2027</td><td>Evaluasi tahunan dan rencana tahun berikutnya</td></tr></table>`],
      ["Penutup", `<p>Kami meyakini kemitraan ini akan memperkuat kualitas penyelenggaraan orienteering di DKI Jakarta sekaligus memperluas penggunaan ${S} di Indonesia. Kami menantikan kesempatan untuk mendiskusikan proposal ini lebih lanjut.</p><p><b>Narahubung:</b> Sekretariat FONI Pengurus Provinsi DKI Jakarta · ${CONTACT}</p>`],
    ],
  };
  if (lang === "en") return {
    docTitle: "Long-Term Partnership Proposal", docSub: "Orienteering Timing System", to: "Submitted to", date: "Jakarta, December 2026",
    letter: {
      no: "Ref.", att: "Attachment", subj: "Subject", noVal: "…… /FONI-DKI/XII/2026", attVal: "1 (one) proposal document", subjVal: "Request for a Long-Term Timing System Partnership",
      to: `To:<br/>The Management of ${N}${p.address ? `<br/>${p.address}` : ""}`,
      greet: "Dear Sir/Madam,",
      body: [
        `On behalf of the Indonesian Orienteering Federation (FONI), DKI Jakarta Provincial Board, we extend our greetings and our appreciation for ${N}'s contribution to the development of orienteering` + (p.prior ? ", including the timing system support provided for the Bogor IOOC & FONI National Orienteering Championship 2025." : "."),
        `In line with our athlete development programme, provincial championships and preparation for national multi-sport events, FONI DKI Jakarta wishes to establish a long-term partnership with ${N} in the field of sports timing. We envisage the partnership to cover equipment supply, championship technical support, operator training, an athlete card programme and the integration of race results data.`,
        "Enclosed with this letter is our proposal describing the proposed forms of cooperation, the rights and obligations of both parties, and an implementation timeline. We would welcome the opportunity to discuss it further, online or in person, with a view to concluding a mutually beneficial Memorandum of Understanding (MoU).",
        "Thank you for your kind attention. We look forward to your favourable response.",
      ],
      place: "Jakarta, …… December 2026", org: "Yours faithfully,<br/>FONI DKI Jakarta Provincial Board", chair: "Chairman", sec: "General Secretary",
    },
    sections: [
      ["About FONI DKI Jakarta", `<p>The FONI DKI Jakarta Provincial Board develops orienteering across Jakarta's five city regions and the Thousand Islands through its regional boards and member clubs. DKI Jakarta has been the <b>FORNAS overall champion three consecutive times</b> (South Sumatra 2021, West Java 2023, West Nusa Tenggara 2025); at FORNAS VIII 2025 the Jakarta contingent won 18 medals (6 gold, 6 silver, 6 bronze).</p><p>Official information, the club and athlete directory, orienteering map gallery, event calendar and race results are published at <b>www.fonijakarta.web.id</b>.</p>`],
      ["Background", `<p>Provincial championships, athlete selections, joint training and school events require accurate and consistent electronic timing. Equipment is currently rented per event, so standards, availability and operator readiness are not assured throughout the year. A long-term partnership with a timing provider will give certainty of equipment, predictable costs and sustainable technical capacity.</p>`],
      ["Objectives", `<ul><li>Ensure reliable ${S} availability for all official FONI DKI Jakarta events.</li><li>Standardise timing from club level up to provincial championships.</li><li>Build timing operator capacity at provincial, regional and club level.</li><li>Expand the use of ${S} within Jakarta's orienteering community.</li></ul>`],
      ["Proposed Forms of Cooperation", `<table class="grid"><tr><th>Programme</th><th>Description</th></tr>
        <tr><td><b>1. Official Timing Partner</b></td><td>${N} as the Official Timing Partner of FONI DKI Jakarta for official championships and events during the partnership.</td></tr>
        <tr><td><b>2. Phased procurement</b></td><td>A core equipment package (control, start/finish and master stations, ${C}) at federation pricing, with instalment or rent-to-own options.</td></tr>
        <tr><td><b>3. Priority rental</b></td><td>A fixed annual rental rate and priority availability of additional units for major championships.</td></tr>
        <tr><td><b>4. Technical support</b></td><td>On-site technician support for major championships and remote support for other events.</td></tr>
        <tr><td><b>5. Operator training</b></td><td>Timing operator training and certification (train-the-trainer) for provincial, regional and club officials.</td></tr>
        <tr><td><b>6. Athlete card programme</b></td><td>Personal ${C} at special prices for registered athletes; card numbers recorded in FONI DKI Jakarta athlete profiles.</td></tr>
        <tr><td><b>7. Data integration</b></td><td>Results export in standard formats (e.g. IOF XML / CSV) for publication on the official website.</td></tr>
        <tr><td><b>8. Warranty & maintenance</b></td><td>Warranty, servicing, spare parts availability and software updates with agreed response times.</td></tr>
        <tr><td><b>9. Exposure & promotion</b></td><td>Partner logo on championship materials and the website, product demos at events and joint social media content.</td></tr></table>`],
      ["Rights and Obligations", `<table class="grid two"><tr><th>FONI DKI Jakarta</th><th>${N}</th></tr><tr><td><ul><li>Use ${S} for official events during the partnership.</li><li>Display the partner's identity on championship materials and the website.</li><li>Nominate training participants and care for equipment as instructed.</li><li>Share an annual event plan and usage reports.</li></ul></td><td><ul><li>Provide equipment and pricing as per the agreed package.</li><li>Provide technical support, training and after-sales service.</li><li>Provide documentation and results data export formats.</li><li>Receive exposure rights as the Official Timing Partner.</li></ul></td></tr></table>`],
      ["Benefits for the Partner", `<ul><li>An official provincial reference from the three-time FORNAS overall champion.</li><li>A sustained user base of clubs, athletes, schools and communities in Jakarta.</li><li>Brand exposure at championships, on the official website and FONI DKI Jakarta social media.</li><li>Field feedback for product development in urban sprint and park conditions.</li></ul>`],
      ["Term and Mechanism", `<ul><li>A <b>Memorandum of Understanding (MoU)</b> valid for 3 (three) years, renewable.</li><li>An annual <b>technical cooperation agreement</b> specifying equipment packages, prices and support schedule.</li><li>A joint evaluation at the end of each year against the success indicators.</li><li>Communication through designated contact persons of each party.</li></ul>`],
      ["Success Indicators", `<ul><li>All official provincial championships run on ${S} without significant disruption.</li><li>Number of trained operators in each region.</li><li>Number of registered athletes owning a personal ${C}.</li><li>Race results published on the official website within 24 hours.</li></ul>`],
      ["Implementation Timeline", `<table class="grid"><tr><th>When</th><th>Activity</th></tr><tr><td>January 2027</td><td>Initial discussion and draft MoU</td></tr><tr><td>February 2027</td><td>Signing of the MoU and first-year agreement</td></tr><tr><td>March 2027</td><td>Phase 1 procurement and operator training</td></tr><tr><td>2027</td><td>Deployment at championships and official events</td></tr><tr><td>December 2027</td><td>Annual evaluation and next-year plan</td></tr></table>`],
      ["Closing", `<p>We believe this partnership will strengthen the quality of orienteering events in DKI Jakarta and broaden the use of ${S} in Indonesia. We look forward to discussing this proposal with you.</p><p><b>Contact:</b> Secretariat, FONI DKI Jakarta Provincial Board · ${CONTACT}</p>`],
    ],
  };
  return {
    docTitle: "长期合作建议书", docSub: "定向运动计时系统", to: "致", date: "雅加达，2026年12月",
    letter: {
      no: "编号", att: "附件", subj: "事由", noVal: "…… /FONI-DKI/XII/2026", attVal: "建议书一份", subjVal: "关于建立计时系统长期合作的函",
      to: `致：<br/>${N} 领导${p.address ? `<br/>${p.address}` : ""}`,
      greet: "尊敬的领导：",
      body: [
        `印度尼西亚全国定向运动联合会（FONI）雅加达首都特区省级理事会谨向贵公司致以诚挚问候，并衷心感谢贵公司为定向运动发展所作的贡献` + (p.prior ? "，包括为2025年茂物国际定向越野公开赛（IOOC）暨FONI全国定向锦标赛提供的计时系统支持。" : "。"),
        `为配合运动员培养计划、省级锦标赛的举办以及全国综合性运动会的备战工作，FONI雅加达首都特区理事会希望与${N}建立计时系统领域的长期合作关系。合作内容拟包括：设备供应、赛事技术支持、操作员培训、运动员计时卡项目以及比赛成绩数据对接。`,
        "随函附上合作建议书，内容包括拟议的合作形式、双方权利与义务以及实施时间表。我们诚挚期待通过线上或线下方式进一步沟通，以期签署互利共赢的合作备忘录（MoU）。",
        "特此函达，感谢贵公司的关注与支持，期待您的回复。",
      ],
      place: "雅加达，2026年12月 …… 日", org: "此致<br/>敬礼<br/>FONI 雅加达首都特区省级理事会", chair: "主席", sec: "秘书长",
    },
    sections: [
      ["关于 FONI 雅加达首都特区理事会", `<p>FONI雅加达首都特区省级理事会通过各市级分会及会员俱乐部，在雅加达五个市区及千岛群岛推广和发展定向运动。雅加达首都特区<b>连续三届获得全国休闲体育运动会（FORNAS）总冠军</b>（2021年南苏门答腊、2023年西爪哇、2025年西努沙登加拉）；在2025年第八届FORNAS中，雅加达代表团共获得18枚奖牌（6金、6银、6铜）。</p><p>官方信息、俱乐部与运动员名录、定向地图库、赛事日历及比赛成绩均发布于 <b>www.fonijakarta.web.id</b>。</p>`],
      ["背景", `<p>省级锦标赛、运动员选拔、集体训练及校园活动均需要准确、统一的电子计时。目前设备按赛事临时租用，全年的标准、设备供应及操作人员能力难以保障。与计时系统供应商建立长期合作，将确保设备供应稳定、费用可预期，并形成可持续的技术能力。</p>`],
      ["合作目标", `<ul><li>确保 FONI 雅加达所有官方赛事都能使用稳定可靠的${S}。</li><li>统一从俱乐部到省级锦标赛的计时标准。</li><li>培养省级、市级及俱乐部层面的计时操作人员。</li><li>扩大${S}在雅加达定向运动群体中的应用。</li></ul>`],
      ["拟议合作形式", `<table class="grid"><tr><th>项目</th><th>内容</th></tr>
        <tr><td><b>1. 官方计时合作伙伴</b></td><td>合作期内，${N}作为 FONI 雅加达官方锦标赛及活动的官方计时合作伙伴。</td></tr>
        <tr><td><b>2. 分阶段采购</b></td><td>基础设备套装（检查点站、起点/终点站、主站及${C}），享受联合会专属价格，可分期付款或租赁转购买。</td></tr>
        <tr><td><b>3. 优先租赁</b></td><td>固定的年度租赁价格，大型锦标赛可优先获得额外设备。</td></tr>
        <tr><td><b>4. 技术支持</b></td><td>主要锦标赛提供现场技术人员支持，其他活动提供远程支持。</td></tr>
        <tr><td><b>5. 操作员培训</b></td><td>为省级、市级及俱乐部人员提供计时操作培训与认证（培训培训师）。</td></tr>
        <tr><td><b>6. 运动员计时卡项目</b></td><td>注册运动员可以优惠价格购买个人${C}，卡号记录在 FONI 雅加达运动员档案中。</td></tr>
        <tr><td><b>7. 数据对接</b></td><td>以标准格式（如 IOF XML / CSV）导出成绩，并在官方网站发布。</td></tr>
        <tr><td><b>8. 保修与维护</b></td><td>提供保修、维修服务、备件供应及软件更新，并约定响应时间。</td></tr>
        <tr><td><b>9. 品牌曝光与推广</b></td><td>合作伙伴标志展示于赛事物料及官网，赛事现场产品展示，以及社交媒体联合内容。</td></tr></table>`],
      ["双方权利与义务", `<table class="grid two"><tr><th>FONI 雅加达</th><th>${N}</th></tr><tr><td><ul><li>合作期内官方活动使用${S}。</li><li>在赛事物料及官网展示合作伙伴标识。</li><li>选派培训人员，并按说明妥善保管设备。</li><li>提交年度活动计划及使用报告。</li></ul></td><td><ul><li>按约定套装提供设备及价格。</li><li>提供技术支持、培训及售后服务。</li><li>提供使用文档及成绩数据导出格式。</li><li>享有官方计时合作伙伴的品牌曝光权益。</li></ul></td></tr></table>`],
      ["合作伙伴收益", `<ul><li>获得三届 FORNAS 总冠军省份的官方使用案例。</li><li>拥有雅加达俱乐部、运动员、学校及社群的长期用户基础。</li><li>在锦标赛、官方网站及 FONI 雅加达社交媒体获得品牌曝光。</li><li>获得城市短距离及公园环境下的产品使用反馈。</li></ul>`],
      ["合作期限与机制", `<ul><li><b>合作备忘录（MoU）</b>有效期3年，可续签。</li><li>每年签订<b>技术合作协议</b>，明确设备套装、价格及支持计划。</li><li>每年年底根据成效指标进行联合评估。</li><li>双方指定联系人负责日常沟通。</li></ul>`],
      ["成效指标", `<ul><li>所有省级官方锦标赛均使用${S}且无重大故障。</li><li>各地区经过培训的操作人员数量。</li><li>拥有个人${C}的注册运动员数量。</li><li>比赛成绩在24小时内于官方网站发布。</li></ul>`],
      ["实施时间表", `<table class="grid"><tr><th>时间</th><th>工作内容</th></tr><tr><td>2027年1月</td><td>初步沟通并起草合作备忘录</td></tr><tr><td>2027年2月</td><td>签署合作备忘录及第一年合作协议</td></tr><tr><td>2027年3月</td><td>第一阶段采购及操作员培训</td></tr><tr><td>2027年</td><td>在锦标赛及官方活动中投入使用</td></tr><tr><td>2027年12月</td><td>年度评估并制定下一年度计划</td></tr></table>`],
      ["结语", `<p>我们相信此次合作将提升雅加达定向赛事的组织水平，并推动${S}在印度尼西亚的广泛应用。期待与贵公司进一步交流本建议书。</p><p><b>联系人：</b>FONI 雅加达首都特区省级理事会秘书处 · ${CONTACT}</p>`],
    ],
  };
}

const SPORTIDENT: Partner = { key: "sportident-indonesia", name: "SPORTident Indonesia", system: "sistem SPORTident", card: "SI-Card" };
const HUICHANG = (lang: Lang): Partner => ({
  key: "huichang", name: "Huichang Technology", nameZh: "灰常越野", prior: true,
  address: lang === "zh" ? "中国浙江省嘉兴市海宁市硖石街道鹃湖科技园14幢101室" : "Room 101, Building 14, Juanhu Science and Technology Park, Xiashi Street, Haining, Jiaxing, Zhejiang, China",
  system: lang === "zh" ? "灰常非接触式计时系统" : lang === "en" ? "the Huichang contact-free timing system" : "sistem timing nirsentuh Huichang",
  card: "HC-Card",
});


/* =================== OLAND (teamwear orienteering) — English =================== */
const OLAND: Partner = { key: "oland", name: "OLAND", address: "Scandinavia Clothing Company Ltd.<br/>blvd. Cherny Vrah 47, Sofia 1407, Bulgaria", system: "OLAND apparel", card: "" };
function olandTexts(): ReturnType<typeof texts> {
  const N = "OLAND";
  return {
    docTitle: "Long-Term Partnership Proposal", docSub: "Official Orienteering Apparel &amp; Teamwear", to: "Submitted to", date: "Jakarta, December 2026",
    letter: {
      no: "Ref.", att: "Attachment", subj: "Subject", noVal: "…… /FONI-DKI/XII/2026", attVal: "1 (one) proposal document", subjVal: "Request for a Long-Term Official Apparel Partnership",
      to: `To:<br/>The Management of ${N}<br/>${OLAND.address}`,
      greet: "Dear Sir/Madam,",
      body: [
        `On behalf of the Indonesian Orienteering Federation (FONI), DKI Jakarta Provincial Board, we extend our warm greetings and our appreciation for ${N}'s work in supporting orienteering through custom teamwear and official event merchandise for national teams, clubs and events in Europe, North America and Asia.`,
        `As our provincial team prepares for national championships and multi-sport events, and as our member clubs continue to grow, FONI DKI Jakarta wishes to establish a long-term partnership with ${N} as our <b>Official Apparel Partner</b>. We envisage the partnership to cover the provincial team race kit, officials' apparel, a club teamwear programme, championship merchandise and a co-designed Jakarta collection.`,
        "Enclosed with this letter is our proposal describing the proposed forms of cooperation, the rights and obligations of both parties, and an implementation timeline. We would welcome the opportunity to discuss it further online, with a view to concluding a mutually beneficial Memorandum of Understanding (MoU).",
        "Thank you for your kind attention. We look forward to your favourable response.",
      ],
      place: "Jakarta, …… December 2026", org: "Yours faithfully,<br/>FONI DKI Jakarta Provincial Board", chair: "Chairman", sec: "General Secretary",
    },
    sections: [
      ["About FONI DKI Jakarta", `<p>The FONI DKI Jakarta Provincial Board develops orienteering across Jakarta's five city regions and the Thousand Islands through its regional boards and member clubs. DKI Jakarta has been the <b>FORNAS overall champion three consecutive times</b> (South Sumatra 2021, West Java 2023, West Nusa Tenggara 2025); at FORNAS VIII 2025 the Jakarta contingent won 18 medals (6 gold, 6 silver, 6 bronze).</p><p>Official information, the club and athlete directory, orienteering map gallery, event calendar and race results are published at <b>www.fonijakarta.web.id</b>.</p>`],
      ["Background", `<p>Our provincial team, officials and member clubs currently source their race apparel separately, from different local suppliers, for each event. As a result the team's visual identity is inconsistent, garment quality is not designed for orienteering (thorn- and tear-resistant, quick-drying, light), and small club orders are relatively costly.</p><p>Jakarta's hot and humid tropical climate, together with the mix of urban sprint, park and forest terrain, calls for breathable, durable and lightweight orienteering-specific garments. A long-term partnership with a specialist orienteering teamwear brand will give a consistent identity, reliable quality and predictable costs for the provincial team and the wider community.</p>`],
      ["Objectives", `<ul><li>Establish a consistent and professional visual identity for the DKI Jakarta provincial team at every championship.</li><li>Provide orienteering-specific apparel suited to tropical conditions for athletes and officials.</li><li>Make quality custom teamwear accessible to member clubs at partner pricing.</li><li>Introduce ${N} to Indonesia's growing orienteering community and the wider Southeast Asian market.</li></ul>`],
      ["Proposed Forms of Cooperation", `<table class="grid"><tr><th>Programme</th><th>Description</th></tr>
        <tr><td><b>1. Official Apparel Partner</b></td><td>${N} as the Official Apparel Partner of FONI DKI Jakarta, the sole partner in the orienteering apparel category, during the partnership.</td></tr>
        <tr><td><b>2. Provincial team race kit</b></td><td>A custom sublimated race kit (O-shirt, O-pants or shorts, gaiters) and a team jacket for the DKI Jakarta provincial team for national championships and multi-sport events, at federation pricing with an annual granted quota (see Section 5).</td></tr>
        <tr><td><b>3. Officials &amp; volunteers</b></td><td>Apparel for course setters, controllers and event staff at provincial championships (shirts and vests), in a design consistent with the team kit.</td></tr>
        <tr><td><b>4. Club teamwear programme</b></td><td>Member clubs order their own custom kits at partner pricing. FONI DKI Jakarta consolidates orders into scheduled batches, which helps meet minimum quantities and reduces shipping cost per unit.</td></tr>
        <tr><td><b>5. Championship merchandise</b></td><td>Official T-shirts and merchandise for provincial championships and FONI DKI Jakarta events, as the Official Merchandise Partner.</td></tr>
        <tr><td><b>6. Jakarta signature collection</b></td><td>A co-designed collection inspired by Jakarta's identity and Indonesian motifs, sold through ${N}'s channels and FONI DKI Jakarta, with an agreed share of sales supporting athlete development.</td></tr>
        <tr><td><b>7. Athlete ambassadors</b></td><td>Selected Jakarta athletes wear and promote ${N} in competition and in joint social media content.</td></tr>
        <tr><td><b>8. Local point of contact</b></td><td>FONI DKI Jakarta coordinates enquiries, size fitting and distribution in Jakarta, and helps ${N} explore wider representation in Indonesia.</td></tr>
        <tr><td><b>9. Exposure &amp; promotion</b></td><td>Partner logo on team kit, championship materials and the official website partner section; joint social media content and product showcases at events.</td></tr></table>`],
      ["Rights and Obligations", `<table class="grid two"><tr><th>FONI DKI Jakarta</th><th>${N}</th></tr><tr><td><ul><li>Use ${N} apparel as the official kit at championships and official events during the partnership.</li><li>Display the partner's identity on championship materials, the website and social media.</li><li>Provide logos, design briefs and size data, and approve designs on time.</li><li>Consolidate club orders and share an annual event and order plan.</li></ul></td><td><ul><li>Design and produce apparel to the agreed quality, prices and schedule.</li><li>Provide the agreed sponsored quota and partner pricing for clubs.</li><li>Provide size samples, care instructions and after-sales handling of defects.</li><li>Receive exposure rights as the Official Apparel Partner.</li></ul></td></tr></table>`],
      ["Benefits for the Partner", `<ul><li>Official presence with the three-time FORNAS overall champion province at national championships and multi-sport events.</li><li>Entry to a growing market of clubs, athletes, schools and communities in Jakarta, with a coordinated local partner.</li><li>Brand exposure on team kit, at championships, on the official website and on FONI DKI Jakarta social media.</li><li>Field feedback on fabric and fit performance in tropical, humid conditions.</li><li>A distinctive Jakarta collection that adds to ${N}'s international portfolio.</li></ul>`],
      ["Term and Mechanism", `<ul><li>A <b>Memorandum of Understanding (MoU)</b> valid for 3 (three) years, renewable.</li><li>An annual <b>apparel supply agreement</b> specifying designs, product range, prices, sponsored quota, order windows and delivery schedule.</li><li>Ordering cycle: design brief → design proposal → approval and payment → production (3–4 weeks) → shipping to Jakarta. Kits for major championships are ordered at least 8 weeks in advance.</li><li>Shipping, import duties and taxes are allocated as set out in the annual agreement.</li><li>A joint evaluation at the end of each year against the success indicators.</li></ul>`],
      ["Success Indicators", `<ul><li>The provincial team competes in the official ${N} kit at every national championship and multi-sport event.</li><li>Team and officials' kits delivered at least 2 weeks before each major event.</li><li>Number of member clubs ordering teamwear through the programme each year.</li><li>Sales of the Jakarta signature collection and social media reach of joint content.</li></ul>`],
      ["Implementation Timeline", `<table class="grid"><tr><th>When</th><th>Activity</th></tr><tr><td>January 2027</td><td>Initial discussion and draft MoU</td></tr><tr><td>February 2027</td><td>Signing of the MoU and first-year agreement; design brief</td></tr><tr><td>March 2027</td><td>Design proposal, size samples and approval</td></tr><tr><td>April 2027</td><td>Production and delivery of the provincial team and officials' kits</td></tr><tr><td>May 2027</td><td>First consolidated club order; Jakarta collection design</td></tr><tr><td>2027</td><td>Use at championships, merchandise and joint promotion</td></tr><tr><td>December 2027</td><td>Annual evaluation and next-year plan</td></tr></table>`],
      ["Closing", `<p>We believe this partnership will give Jakarta's orienteers apparel worthy of their achievements and bring ${N} closer to the orienteering community in Indonesia. We look forward to discussing this proposal with you.</p><p><b>Contact:</b> Secretariat, FONI DKI Jakarta Provincial Board · ${CONTACT}</p>`],
    ],
  };
}


/* =================== COROS (GPS sports watch & Training Hub) — English =================== */
const COROS: Partner = { key: "coros", name: "COROS", address: "COROS Wearables, Inc.<br/>41 Corporate Park, Suite 205, Irvine, CA 92606, USA", system: "COROS", card: "" };
function corosTexts(): ReturnType<typeof texts> {
  const N = "COROS";
  return {
    docTitle: "Long-Term Partnership Proposal", docSub: "Official Performance Wearable Partner", to: "Submitted to", date: "Jakarta, December 2026",
    letter: {
      no: "Ref.", att: "Attachment", subj: "Subject", noVal: "…… /FONI-DKI/XII/2026", attVal: "1 (one) proposal document", subjVal: "Request for a Long-Term Performance Wearable Partnership",
      to: `To:<br/>The Partnerships Team, ${N}<br/>${COROS.address}`,
      greet: "Dear Sir/Madam,",
      body: [
        `On behalf of the Indonesian Orienteering Federation (FONI), DKI Jakarta Provincial Board, we extend our warm greetings and our appreciation for ${N}'s work in empowering endurance athletes around the world with reliable GPS watches, navigation tools and the ${N} Training Hub.`,
        `Orienteering is an endurance sport of running and navigation. As our provincial team prepares for national championships and multi-sport events, FONI DKI Jakarta wishes to establish a long-term partnership with ${N} as our <b>Official Performance Wearable Partner</b>. We envisage the partnership to cover devices for the provincial team, team coaching on the ${N} Training Hub, GPS route analysis, an athlete purchase programme and joint promotion.`,
        "Enclosed with this letter is our proposal describing the proposed forms of cooperation, the rights and obligations of both parties, and an implementation timeline. We would welcome the opportunity to discuss it further online, with a view to concluding a mutually beneficial Memorandum of Understanding (MoU).",
        "Thank you for your kind attention. We look forward to your favourable response.",
      ],
      place: "Jakarta, …… December 2026", org: "Yours faithfully,<br/>FONI DKI Jakarta Provincial Board", chair: "Chairman", sec: "General Secretary",
    },
    sections: [
      ["About FONI DKI Jakarta", `<p>The FONI DKI Jakarta Provincial Board develops orienteering across Jakarta's five city regions and the Thousand Islands through its regional boards and member clubs. DKI Jakarta has been the <b>FORNAS overall champion three consecutive times</b> (South Sumatra 2021, West Java 2023, West Nusa Tenggara 2025); at FORNAS VIII 2025 the Jakarta contingent won 18 medals (6 gold, 6 silver, 6 bronze).</p><p>Official information, the club and athlete directory, orienteering map gallery, event calendar and race results are published at <b>www.fonijakarta.web.id</b>.</p>`],
      ["Background", `<p>Orienteering combines endurance running with fast decision-making on a map. Performance depends on physical fitness and on the quality of route choices, and both can be measured. At present our coaches record training manually and athletes use a variety of personal devices, so training load, heart-rate zones and race routes cannot be monitored consistently across the team.</p><p>A long-term partnership with a GPS performance wearable provider will give the provincial team a single, data-driven training system and allow coaches to review every athlete's GPS route after training and races, a core method in modern orienteering coaching.</p>`],
      ["Objectives", `<ul><li>Equip the provincial team and coaches with consistent GPS and heart-rate devices.</li><li>Run structured, data-driven training plans and load monitoring for the provincial team.</li><li>Use GPS route analysis to improve athletes' route choice and navigation technique.</li><li>Introduce ${N} to Indonesia's growing orienteering and endurance community.</li></ul>`],
      ["Proposed Forms of Cooperation", `<table class="grid"><tr><th>Programme</th><th>Description</th></tr>
        <tr><td><b>1. Official Performance Wearable Partner</b></td><td>${N} as the Official Performance Wearable Partner of FONI DKI Jakarta, the sole partner in the sports watch and wearable category, during the partnership.</td></tr>
        <tr><td><b>2. Provincial team devices</b></td><td>GPS watches and heart-rate monitors for provincial team athletes and coaches through ${N} Team Sales, at federation pricing with an annual granted quota (see Section 5).</td></tr>
        <tr><td><b>3. Training Hub for the team</b></td><td>Coach accounts on the ${N} Training Hub to create the team, assign training plans, monitor load and heart-rate zones, and review the whole team's data in one place.</td></tr>
        <tr><td><b>4. GPS route analysis</b></td><td>GPS tracks from training and races exported and overlaid on orienteering maps to analyse route choices, with feedback sessions after camps and championships.</td></tr>
        <tr><td><b>5. Athlete purchase programme</b></td><td>Special pricing for registered athletes, coaches and member clubs, coordinated by FONI DKI Jakarta.</td></tr>
        <tr><td><b>6. Coach education</b></td><td>Online workshops with ${N}'s sports science team on training load, heart-rate zones and recovery for provincial and club coaches.</td></tr>
        <tr><td><b>7. Event support</b></td><td>Product showcases, prizes for category winners and post-race GPS route replays at provincial championships.</td></tr>
        <tr><td><b>8. Athlete ambassadors</b></td><td>Selected Jakarta athletes use and promote ${N} in training, competition and joint social media content.</td></tr>
        <tr><td><b>9. Exposure &amp; promotion</b></td><td>Partner logo on championship materials, team apparel and the official website partner section; joint social media content.</td></tr></table>
        <p style="margin-top:3mm;font-size:9.5pt;color:#475569"><b>Fair play:</b> in competition, watches are used only to record time, heart rate and the GPS track. Map display and navigation functions are not used during races, in line with orienteering competition rules; route analysis takes place after the athlete has finished.</p>`],
      ["Rights and Obligations", `<table class="grid two"><tr><th>FONI DKI Jakarta</th><th>${N}</th></tr><tr><td><ul><li>Use ${N} as the official wearable of the provincial team during the partnership.</li><li>Display the partner's identity on championship materials, the website and social media.</li><li>Appoint coaches to manage the team on the Training Hub and report on programme use.</li><li>Coordinate athlete and club orders and share an annual event plan.</li></ul></td><td><ul><li>Provide devices and pricing as per the agreed package and sponsored quota.</li><li>Provide Training Hub coach access, onboarding and sports science support.</li><li>Provide warranty and after-sales service for devices in Indonesia.</li><li>Receive exposure rights as the Official Performance Wearable Partner.</li></ul></td></tr></table>`],
      ["Benefits for the Partner", `<ul><li>Official presence with the three-time FORNAS overall champion province at national championships and multi-sport events.</li><li>A new sport segment: orienteering is navigation-based, where GPS accuracy and route analysis matter most.</li><li>Field feedback on GPS accuracy in dense urban areas, parks and tropical forest, in hot and humid conditions.</li><li>Access to a growing community of clubs, athletes, schools and runners in Jakarta.</li><li>Brand exposure at championships, on the official website and on FONI DKI Jakarta social media.</li></ul>`],
      ["Term and Mechanism", `<ul><li>A <b>Memorandum of Understanding (MoU)</b> valid for 3 (three) years, renewable.</li><li>An annual <b>partnership agreement</b> specifying device models, quantities, prices, sponsored quota, Training Hub access and the promotion plan.</li><li>Device supply through ${N} Team Sales or an appointed regional partner, with warranty service available in Indonesia.</li><li>Shipping, import duties and taxes are allocated as set out in the annual agreement.</li><li>A joint evaluation at the end of each year against the success indicators.</li></ul>`],
      ["Success Indicators", `<ul><li>All provincial team athletes and coaches active on the ${N} Training Hub.</li><li>Route analysis sessions held after every training camp and major championship.</li><li>Number of athletes, coaches and club members joining the purchase programme.</li><li>The provincial team's results at national championships and the social media reach of joint content.</li></ul>`],
      ["Implementation Timeline", `<table class="grid"><tr><th>When</th><th>Activity</th></tr><tr><td>January 2027</td><td>Initial discussion and draft MoU</td></tr><tr><td>February 2027</td><td>Signing of the MoU and first-year agreement</td></tr><tr><td>March 2027</td><td>Device delivery, Training Hub team setup and coach onboarding</td></tr><tr><td>April 2027</td><td>First coach education workshop; athlete purchase programme opens</td></tr><tr><td>2027</td><td>Training plans, route analysis and promotion at championships</td></tr><tr><td>December 2027</td><td>Annual evaluation and next-year plan</td></tr></table>`],
      ["Closing", `<p>We believe this partnership will help Jakarta's orienteers train smarter and navigate better, and bring ${N} closer to the orienteering and endurance community in Indonesia. We look forward to discussing this proposal with you.</p><p><b>Contact:</b> Secretariat, FONI DKI Jakarta Provincial Board · ${CONTACT}</p>`],
    ],
  };
}


/* =================== DJI (drone pemetaan & kamera) — English =================== */
const DJI: Partner = { key: "dji", name: "DJI", address: "DJI Sky City, No. 55 Xianyuan Road, Nanshan District, Shenzhen, China", system: "DJI", card: "" };
function djiTexts(): ReturnType<typeof texts> {
  const N = "DJI";
  return {
    docTitle: "Long-Term Partnership Proposal", docSub: "Official Drone &amp; Imaging Partner", to: "Submitted to", date: "Jakarta, December 2026",
    letter: {
      no: "Ref.", att: "Attachment", subj: "Subject", noVal: "…… /FONI-DKI/XII/2026", attVal: "1 (one) proposal document", subjVal: "Request for a Long-Term Drone &amp; Imaging Partnership",
      to: `To:<br/>The Partnerships Team, ${N}<br/>${DJI.address}`,
      greet: "Dear Sir/Madam,",
      body: [
        `On behalf of the Indonesian Orienteering Federation (FONI), DKI Jakarta Provincial Board, we extend our warm greetings and our appreciation for ${N}'s leadership in aerial technology, geospatial solutions and imaging tools that help people map, document and share the world around them.`,
        `Orienteering is a sport built on accurate maps. FONI DKI Jakarta produces and updates orienteering maps of parks, campuses, urban districts and the Thousand Islands, and runs championships that deserve to be captured and shared. We therefore wish to establish a long-term partnership with ${N} as our <b>Official Drone &amp; Imaging Partner</b>, covering aerial mapping for orienteering cartography, mapper training, event media coverage and joint content.`,
        "Enclosed with this letter is our proposal describing the proposed forms of cooperation, the rights and obligations of both parties, and an implementation timeline. We would welcome the opportunity to discuss it further, online or with DJI's team in Indonesia, with a view to concluding a mutually beneficial Memorandum of Understanding (MoU).",
        "Thank you for your kind attention. We look forward to your favourable response.",
      ],
      place: "Jakarta, …… December 2026", org: "Yours faithfully,<br/>FONI DKI Jakarta Provincial Board", chair: "Chairman", sec: "General Secretary",
    },
    sections: [
      ["About FONI DKI Jakarta", `<p>The FONI DKI Jakarta Provincial Board develops orienteering across Jakarta's five city regions and the Thousand Islands through its regional boards and member clubs. DKI Jakarta has been the <b>FORNAS overall champion three consecutive times</b> (South Sumatra 2021, West Java 2023, West Nusa Tenggara 2025); at FORNAS VIII 2025 the Jakarta contingent won 18 medals (6 gold, 6 silver, 6 bronze).</p><p>Official information, the club and athlete directory, orienteering map gallery, event calendar and race results are published at <b>www.fonijakarta.web.id</b>.</p>`],
      ["Background", `<p>Every orienteering event needs a detailed, up-to-date map drawn to international mapping specifications. Mappers start from a base map, usually aerial imagery and elevation data, then verify every feature in the field. Freely available satellite imagery of Jakarta is often outdated, low in resolution or obscured by cloud, which makes mapping slow and costly.</p><p>Our championships are also highly visual: athletes racing through parks, city streets and islands. Yet we lack the equipment to capture aerial and point-of-view footage that brings the sport to a wider audience. A long-term partnership with ${N} addresses both needs.</p>`],
      ["Objectives", `<ul><li>Produce high-resolution aerial base maps and elevation models for new and updated orienteering maps.</li><li>Build drone mapping and photogrammetry capacity within the FONI DKI Jakarta mapping division.</li><li>Capture championships with aerial and athlete point-of-view footage to grow public interest in orienteering.</li><li>Introduce ${N} solutions to Indonesia's sports cartography and orienteering community.</li></ul>`],
      ["Proposed Forms of Cooperation", `<table class="grid"><tr><th>Programme</th><th>Description</th></tr>
        <tr><td><b>1. Official Drone &amp; Imaging Partner</b></td><td>${N} as the Official Drone &amp; Imaging Partner of FONI DKI Jakarta, the sole partner in the drone and camera category, during the partnership.</td></tr>
        <tr><td><b>2. Aerial mapping kit</b></td><td>An RTK-capable enterprise mapping drone and ${N} Terra photogrammetry software for the mapping division, at federation pricing, loan or as a grant (see Section 5).</td></tr>
        <tr><td><b>3. Orienteering base maps</b></td><td>Orthophotos and elevation models (for contours) of parks, campuses, urban districts and the Thousand Islands, used as base maps for orienteering maps.</td></tr>
        <tr><td><b>4. Mapper &amp; pilot training</b></td><td>Drone operation and photogrammetry training for mappers through ${N}'s geospatial training services or its authorised partner in Indonesia.</td></tr>
        <tr><td><b>5. Event media kit</b></td><td>Action and 360° cameras, pocket gimbal cameras and wireless microphones for championship coverage, athlete point-of-view footage and interviews.</td></tr>
        <tr><td><b>6. Aerial event coverage</b></td><td>Drone footage of start, finish and spectator controls at provincial championships, used for highlights and official documentation.</td></tr>
        <tr><td><b>7. Coaching with POV video</b></td><td>Athlete head- or chest-mounted footage reviewed together with the map to improve route choice and technique in training.</td></tr>
        <tr><td><b>8. Club &amp; mapper purchase programme</b></td><td>Special pricing for member clubs and mappers through ${N}'s authorised dealers in Indonesia.</td></tr>
        <tr><td><b>9. Exposure &amp; joint content</b></td><td>Partner logo on championship materials and the website; a joint content series showcasing orienteering in Jakarta, filmed on ${N} products.</td></tr></table>
        <p style="margin-top:3mm;font-size:9.5pt;color:#475569"><b>Compliance &amp; fair play:</b> all drone flights follow Indonesian civil aviation regulations on unmanned aircraft, including required permits, restricted airspace in central Jakarta and privacy of the public. Aerial imagery of future competition areas is kept confidential until the event, as orienteering rules require, and athlete cameras only record. They never give athletes information during a race.</p>`],
      ["Rights and Obligations", `<table class="grid two"><tr><th>FONI DKI Jakarta</th><th>${N}</th></tr><tr><td><ul><li>Use ${N} equipment for official mapping and media coverage during the partnership.</li><li>Display the partner's identity on championship materials, map credits, the website and social media.</li><li>Assign licensed pilots and trained mappers, and operate equipment safely and lawfully.</li><li>Share an annual mapping and event plan and usage reports.</li></ul></td><td><ul><li>Provide equipment, software and pricing as per the agreed package.</li><li>Provide training, technical support and after-sales service through its authorised network in Indonesia.</li><li>Agree joint content plans and usage rights for footage.</li><li>Receive exposure rights as the Official Drone &amp; Imaging Partner.</li></ul></td></tr></table>`],
      ["Benefits for the Partner", `<ul><li>A distinctive use case: drone photogrammetry for sports cartography, adding to ${N}'s geospatial applications.</li><li>Official presence with the three-time FORNAS overall champion province at national championships and multi-sport events.</li><li>Authentic action, aerial and 360° content of an outdoor sport in Jakarta's parks, city streets and islands.</li><li>Access to a community of clubs, athletes, schools, mappers and outdoor enthusiasts in Jakarta.</li><li>Brand exposure at championships, on map credits, the official website and FONI DKI Jakarta social media.</li></ul>`],
      ["Term and Mechanism", `<ul><li>A <b>Memorandum of Understanding (MoU)</b> valid for 3 (three) years, renewable.</li><li>An annual <b>partnership agreement</b> specifying equipment, software licences, prices or sponsored items, training, content plans and footage usage rights.</li><li>Equipment supply and after-sales support through ${N}'s authorised dealers in Indonesia.</li><li>A joint evaluation at the end of each year against the success indicators.</li></ul>`],
      ["Success Indicators", `<ul><li>Number of new and updated orienteering maps produced from ${N} aerial base maps.</li><li>Number of mappers and pilots trained and certified.</li><li>All provincial championships covered with aerial and point-of-view footage.</li><li>Views and engagement of the joint content series.</li></ul>`],
      ["Implementation Timeline", `<table class="grid"><tr><th>When</th><th>Activity</th></tr><tr><td>January 2027</td><td>Initial discussion and draft MoU</td></tr><tr><td>February 2027</td><td>Signing of the MoU and first-year agreement</td></tr><tr><td>March 2027</td><td>Equipment delivery, pilot permits and mapper training</td></tr><tr><td>April–June 2027</td><td>First aerial mapping projects and map updates</td></tr><tr><td>2027</td><td>Event coverage at championships and joint content series</td></tr><tr><td>December 2027</td><td>Annual evaluation and next-year plan</td></tr></table>`],
      ["Closing", `<p>We believe this partnership will help us draw better maps of Jakarta and share the excitement of orienteering with many more people. We look forward to discussing this proposal with you.</p><p><b>Contact:</b> Secretariat, FONI DKI Jakarta Provincial Board · ${CONTACT}</p>`],
    ],
  };
}


/* =================== AREI Outdoor Gear (perlengkapan outdoor lokal) — Bahasa Indonesia =================== */
const AREI: Partner = { key: "arei", name: "Arei Outdoor Gear", system: "Arei", card: "" };
function areiTexts(): ReturnType<typeof texts> {
  const N = "Arei Outdoor Gear", B = "Arei";
  return {
    docTitle: "Proposal Kerja Sama Jangka Panjang", docSub: "Mitra Resmi Perlengkapan Outdoor", to: "Diajukan kepada", date: "Jakarta, Desember 2026",
    letter: {
      no: "Nomor", att: "Lampiran", subj: "Perihal", noVal: "…… /FONI-DKI/XII/2026", attVal: "1 (satu) berkas proposal", subjVal: "Permohonan Kerja Sama Jangka Panjang Mitra Perlengkapan Outdoor",
      to: `Kepada Yth.<br/>Pimpinan ${N}<br/>di Tempat`,
      greet: "Dengan hormat,",
      body: [
        `Federasi Orienteering Nasional Indonesia (FONI) Pengurus Provinsi DKI Jakarta menyampaikan salam hormat dan apresiasi atas peran ${N} sebagai merek perlengkapan petualangan karya anak bangsa, serta konsistensinya membangun komunitas luar ruang melalui kegiatan seperti Women In Adventure, Merdeka Bertualang, Arei Fun Run, dan Care For School.`,
        `Orienteering adalah olahraga navigasi menggunakan peta dan kompas yang tumbuh di taman kota, kampus, permukiman, hutan, hingga Kepulauan Seribu. Sejalan dengan pembinaan atlet, penyelenggaraan kejuaraan provinsi, dan persiapan multi-event nasional, FONI DKI Jakarta bermaksud menjalin kerja sama jangka panjang dengan ${N} sebagai <b>Mitra Resmi Perlengkapan Outdoor</b>. Kerja sama ini diharapkan mencakup perlengkapan kontingen, perlengkapan kegiatan dan pemetaan, program anggota, kegiatan bersama, serta merchandise kolaborasi.`,
        "Bersama surat ini kami lampirkan proposal yang memuat usulan bentuk kerja sama, hak dan kewajiban, serta tahapan pelaksanaan. Kami terbuka untuk berdiskusi lebih lanjut, baik secara daring maupun tatap muka, guna menyepakati Nota Kesepahaman (MoU) yang saling menguntungkan.",
        "Demikian surat ini kami sampaikan. Atas perhatian dan kerja sama yang baik, kami ucapkan terima kasih.",
      ],
      place: "Jakarta, …… Desember 2026", org: "Hormat kami,<br/>FONI Pengurus Provinsi DKI Jakarta", chair: "Ketua Umum", sec: "Sekretaris Umum",
    },
    sections: [
      ["Tentang FONI DKI Jakarta", `<p>FONI Pengurus Provinsi DKI Jakarta membina olahraga orienteering di lima wilayah kota dan Kepulauan Seribu melalui Pengurus Cabang dan klub-klub anggota. DKI Jakarta meraih <b>Juara Umum FORNAS tiga kali berturut-turut</b> (Sumatera Selatan 2021, Jawa Barat 2023, NTB 2025); pada FORNAS VIII 2025 kontingen DKI Jakarta meraih 18 medali (6 emas, 6 perak, 6 perunggu).</p><p>Informasi resmi, direktori klub dan atlet, galeri peta orienteering, kalender kegiatan, serta hasil lomba dipublikasikan melalui <b>www.fonijakarta.web.id</b>.</p>`],
      ["Latar Belakang", `<p>Atlet, pelatih, pemeta (mapper), dan panitia orienteering beraktivitas di luar ruang sepanjang tahun: latihan di taman dan hutan kota, survei lapangan untuk pembuatan peta, pemusatan latihan, hingga kejuaraan di bawah terik matahari maupun hujan. Saat ini perlengkapan tersebut dipenuhi secara terpisah oleh masing-masing pihak, sehingga identitas kontingen belum seragam dan kualitas perlengkapan belum terjamin.</p><p>Di sisi lain, komunitas pencinta alam, mapala, pramuka, dan pelari—yang juga merupakan komunitas ${B}—adalah calon peserta orienteering yang paling potensial. Kemitraan jangka panjang dengan merek perlengkapan outdoor nasional akan memberi identitas yang konsisten, perlengkapan yang andal, dan jangkauan komunitas yang lebih luas bagi kedua pihak.</p>`],
      ["Tujuan Kerja Sama", `<ul><li>Membangun identitas kontingen DKI Jakarta yang seragam dan profesional di setiap kejuaraan.</li><li>Menyediakan perlengkapan outdoor yang andal bagi atlet, pelatih, pemeta, dan panitia.</li><li>Memperkenalkan orienteering kepada komunitas outdoor, sekolah, dan mapala melalui kegiatan bersama.</li><li>Memperkuat posisi ${B} sebagai merek outdoor nasional di olahraga navigasi.</li></ul>`],
      ["Usulan Bentuk Kerja Sama", `<table class="grid"><tr><th>Program</th><th>Uraian</th></tr>
        <tr><td><b>1. Mitra Resmi Perlengkapan Outdoor</b></td><td>${N} sebagai <i>Official Outdoor Gear Partner</i> FONI DKI Jakarta, satu-satunya mitra pada kategori perlengkapan outdoor selama masa kerja sama.</td></tr>
        <tr><td><b>2. Perlengkapan kontingen</b></td><td>Jaket, kaos, celana, topi, dan tas kontingen DKI Jakarta untuk kejuaraan nasional dan multi-event, melalui layanan <i>corporate order</i> dengan harga khusus dan kuota hibah tahunan (lihat Bagian 5).</td></tr>
        <tr><td><b>3. Perlengkapan pengurus &amp; panitia</b></td><td>Kaos, rompi, dan topi panitia, pengawas, serta penata lintasan pada kejuaraan provinsi, dengan desain yang selaras dengan identitas kontingen.</td></tr>
        <tr><td><b>4. Perlengkapan pemetaan &amp; latihan</b></td><td>Carrier/daypack, rainwear, tenda, dan lampu kepala untuk survei lapangan pemeta (termasuk Kepulauan Seribu) serta pemusatan latihan atlet.</td></tr>
        <tr><td><b>5. Program anggota</b></td><td>Potongan harga khusus bagi atlet, pelatih, dan anggota klub terdaftar di toko dan situs ${B}, terhubung dengan program Arei Point.</td></tr>
        <tr><td><b>6. Kegiatan bersama</b></td><td>Pos orienteering, klinik peta &amp; kompas, atau <i>fun orienteering</i> pada kegiatan ${B} (mis. Women In Adventure, Merdeka Bertualang, Arei Fun Run), serta kategori komunitas ${B} di kejuaraan FONI DKI Jakarta.</td></tr>
        <tr><td><b>7. Orienteering ke sekolah</b></td><td>Pengenalan peta dan kompas bagi sekolah, pramuka, dan mapala, sejalan dengan program Care For School.</td></tr>
        <tr><td><b>8. Merchandise kolaborasi</b></td><td>Koleksi "${B} × FONI DKI Jakarta" (mis. kaos, topi, <i>map case</i>, pouch kompas), dijual melalui kanal ${B} dan FONI DKI Jakarta, dengan porsi penjualan untuk pembinaan atlet.</td></tr>
        <tr><td><b>9. Eksposur &amp; promosi</b></td><td>Logo mitra pada perlengkapan kontingen, materi kejuaraan, dan halaman mitra di situs resmi; konten media sosial bersama dan booth produk di lokasi kejuaraan.</td></tr></table>
        <p style="margin-top:3mm;font-size:9.5pt;color:#475569"><b>Lestari:</b> setiap kegiatan bersama menerapkan prinsip tanpa jejak—tanpa sampah tertinggal, tanpa merusak vegetasi, dan izin pemakaian lahan dari pengelola kawasan.</p>`],
      ["Hak dan Kewajiban", `<table class="grid two"><tr><th>FONI DKI Jakarta</th><th>${N}</th></tr><tr><td><ul><li>Menggunakan perlengkapan ${B} sebagai perlengkapan resmi kontingen dan kegiatan selama masa kerja sama.</li><li>Menampilkan identitas mitra pada materi kejuaraan, situs web, dan media sosial.</li><li>Menyediakan logo, data ukuran, dan persetujuan desain tepat waktu.</li><li>Menyiapkan pelatih/instruktur untuk kegiatan bersama dan program sekolah.</li></ul></td><td><ul><li>Menyediakan perlengkapan sesuai paket, harga, dan jadwal yang disepakati.</li><li>Memberikan kuota sponsor dan potongan harga program anggota.</li><li>Menangani klaim garansi dan retur sesuai ketentuan ${B}.</li><li>Memperoleh hak eksposur sebagai Mitra Resmi Perlengkapan Outdoor.</li></ul></td></tr></table>`],
      ["Manfaat bagi Mitra", `<ul><li>Kehadiran resmi bersama provinsi juara umum FORNAS tiga kali berturut-turut di kejuaraan nasional dan multi-event.</li><li>Akses ke komunitas klub, atlet, sekolah, mapala, dan pramuka di Jakarta yang beririsan langsung dengan pasar ${B}.</li><li>Aktivitas baru yang menarik untuk kegiatan komunitas ${B}: navigasi peta dan kompas.</li><li>Eksposur merek di kejuaraan, situs resmi, dan media sosial FONI DKI Jakarta.</li><li>Masukan lapangan atas produk dalam aktivitas intensif di iklim tropis.</li></ul>`],
      ["Jangka Waktu dan Mekanisme", `<ul><li><b>Nota Kesepahaman (MoU)</b> berlaku 3 (tiga) tahun dan dapat diperpanjang.</li><li><b>Perjanjian Kerja Sama (PKS)</b> tahunan memuat daftar produk, harga, kuota sponsor, jadwal pemesanan, kegiatan bersama, dan rencana promosi.</li><li>Pemesanan perlengkapan kontingen dilakukan paling lambat 8 minggu sebelum kejuaraan besar.</li><li>Evaluasi bersama setiap akhir tahun berdasarkan indikator keberhasilan.</li><li>Komunikasi melalui narahubung yang ditunjuk masing-masing pihak.</li></ul>`],
      ["Indikator Keberhasilan", `<ul><li>Kontingen DKI Jakarta tampil dengan perlengkapan resmi ${B} di setiap kejuaraan nasional dan multi-event.</li><li>Jumlah kegiatan bersama dan peserta baru orienteering dari komunitas ${B}.</li><li>Jumlah sekolah/mapala yang mengikuti pengenalan orienteering.</li><li>Penjualan merchandise kolaborasi dan jangkauan konten media sosial bersama.</li></ul>`],
      ["Rencana Tahapan", `<table class="grid"><tr><th>Waktu</th><th>Kegiatan</th></tr><tr><td>Januari 2027</td><td>Diskusi awal dan penyusunan draf MoU</td></tr><tr><td>Februari 2027</td><td>Penandatanganan MoU dan PKS tahun pertama; brief desain</td></tr><tr><td>Maret 2027</td><td>Persetujuan desain, sampel ukuran, dan produksi perlengkapan kontingen</td></tr><tr><td>April 2027</td><td>Program anggota dibuka; kegiatan bersama pertama</td></tr><tr><td>2027</td><td>Kejuaraan, program sekolah, dan peluncuran merchandise kolaborasi</td></tr><tr><td>Desember 2027</td><td>Evaluasi tahunan dan rencana tahun berikutnya</td></tr></table>`],
      ["Penutup", `<p>Kami meyakini kemitraan ini akan memperkuat pembinaan orienteering di DKI Jakarta sekaligus memperluas petualangan komunitas ${B} ke olahraga navigasi. Kami menantikan kesempatan untuk mendiskusikan proposal ini lebih lanjut.</p><p><b>Narahubung:</b> Sekretariat FONI Pengurus Provinsi DKI Jakarta · ${CONTACT}</p>`],
    ],
  };
}


/* =================== EIGER Adventure (perlengkapan outdoor nasional) — Bahasa Indonesia =================== */
const EIGER: Partner = { key: "eiger", name: "EIGER Adventure", address: "PT Eigerindo Multi Produk Industri<br/>Bandung, Jawa Barat", system: "EIGER", card: "" };
function eigerTexts(): ReturnType<typeof texts> {
  const N = "EIGER Adventure", B = "EIGER";
  return {
    docTitle: "Proposal Kerja Sama Jangka Panjang", docSub: "Mitra Resmi Perlengkapan Outdoor", to: "Diajukan kepada", date: "Jakarta, Desember 2026",
    letter: {
      no: "Nomor", att: "Lampiran", subj: "Perihal", noVal: "…… /FONI-DKI/XII/2026", attVal: "1 (satu) berkas proposal", subjVal: "Permohonan Kerja Sama Jangka Panjang Mitra Perlengkapan Outdoor",
      to: `Kepada Yth.<br/>Pimpinan ${N}<br/>${EIGER.address}<br/>di Tempat`,
      greet: "Dengan hormat,",
      body: [
        `Federasi Orienteering Nasional Indonesia (FONI) Pengurus Provinsi DKI Jakarta menyampaikan salam hormat dan apresiasi atas peran ${N} sebagai merek perlengkapan petualangan tropis karya anak bangsa, yang selama puluhan tahun mendukung pendaki, penjelajah, dan komunitas pencinta alam Indonesia, serta konsisten mengedukasi keselamatan dan etika berkegiatan di alam terbuka.`,
        `Orienteering adalah olahraga navigasi menggunakan peta dan kompas yang tumbuh di taman kota, kampus, permukiman, hutan, hingga Kepulauan Seribu. Sejalan dengan pembinaan atlet, penyelenggaraan kejuaraan provinsi, dan persiapan multi-event nasional, FONI DKI Jakarta bermaksud menjalin kerja sama jangka panjang dengan ${N} sebagai <b>Mitra Resmi Perlengkapan Outdoor</b>. Kerja sama ini diharapkan mencakup perlengkapan kontingen, perlengkapan kegiatan dan pemetaan, program anggota, kegiatan bersama, serta merchandise kolaborasi.`,
        "Bersama surat ini kami lampirkan proposal yang memuat usulan bentuk kerja sama, hak dan kewajiban, serta tahapan pelaksanaan. Kami terbuka untuk berdiskusi lebih lanjut, baik secara daring maupun tatap muka, guna menyepakati Nota Kesepahaman (MoU) yang saling menguntungkan.",
        "Demikian surat ini kami sampaikan. Atas perhatian dan kerja sama yang baik, kami ucapkan terima kasih.",
      ],
      place: "Jakarta, …… Desember 2026", org: "Hormat kami,<br/>FONI Pengurus Provinsi DKI Jakarta", chair: "Ketua Umum", sec: "Sekretaris Umum",
    },
    sections: [
      ["Tentang FONI DKI Jakarta", `<p>FONI Pengurus Provinsi DKI Jakarta membina olahraga orienteering di lima wilayah kota dan Kepulauan Seribu melalui Pengurus Cabang dan klub-klub anggota. DKI Jakarta meraih <b>Juara Umum FORNAS tiga kali berturut-turut</b> (Sumatera Selatan 2021, Jawa Barat 2023, NTB 2025); pada FORNAS VIII 2025 kontingen DKI Jakarta meraih 18 medali (6 emas, 6 perak, 6 perunggu).</p><p>Informasi resmi, direktori klub dan atlet, galeri peta orienteering, kalender kegiatan, serta hasil lomba dipublikasikan melalui <b>www.fonijakarta.web.id</b>.</p>`],
      ["Latar Belakang", `<p>Atlet, pelatih, pemeta (mapper), dan panitia orienteering beraktivitas di luar ruang sepanjang tahun: latihan di taman dan hutan kota, survei lapangan untuk pembuatan peta, pemusatan latihan, hingga kejuaraan di bawah terik matahari maupun hujan. Saat ini perlengkapan tersebut dipenuhi secara terpisah oleh masing-masing pihak, sehingga identitas kontingen belum seragam dan kualitas perlengkapan belum terjamin.</p><p>Di sisi lain, komunitas pencinta alam, mapala, pramuka, dan pelari—yang juga merupakan komunitas ${B}—adalah calon peserta orienteering yang paling potensial. Kemitraan jangka panjang dengan merek perlengkapan outdoor nasional akan memberi identitas yang konsisten, perlengkapan yang andal, dan jangkauan komunitas yang lebih luas bagi kedua pihak.</p>`],
      ["Tujuan Kerja Sama", `<ul><li>Membangun identitas kontingen DKI Jakarta yang seragam dan profesional di setiap kejuaraan.</li><li>Menyediakan perlengkapan outdoor yang andal bagi atlet, pelatih, pemeta, dan panitia.</li><li>Memperkenalkan orienteering kepada komunitas outdoor, sekolah, dan mapala melalui kegiatan bersama.</li><li>Memperkuat posisi ${B} sebagai merek outdoor nasional di olahraga navigasi.</li></ul>`],
      ["Usulan Bentuk Kerja Sama", `<table class="grid"><tr><th>Program</th><th>Uraian</th></tr>
        <tr><td><b>1. Mitra Resmi Perlengkapan Outdoor</b></td><td>${N} sebagai <i>Official Outdoor Gear Partner</i> FONI DKI Jakarta, satu-satunya mitra pada kategori perlengkapan outdoor selama masa kerja sama.</td></tr>
        <tr><td><b>2. Perlengkapan kontingen</b></td><td>Jaket, kaos, celana, topi, dan tas kontingen DKI Jakarta untuk kejuaraan nasional dan multi-event, melalui layanan <i>corporate order</i> dengan harga khusus dan kuota hibah tahunan (lihat Bagian 5).</td></tr>
        <tr><td><b>3. Perlengkapan pengurus &amp; panitia</b></td><td>Kaos, rompi, dan topi panitia, pengawas, serta penata lintasan pada kejuaraan provinsi, dengan desain yang selaras dengan identitas kontingen.</td></tr>
        <tr><td><b>4. Perlengkapan pemetaan &amp; latihan</b></td><td>Carrier/daypack, rainwear, tenda, dan lampu kepala untuk survei lapangan pemeta (termasuk Kepulauan Seribu) serta pemusatan latihan atlet.</td></tr>
        <tr><td><b>5. Program anggota</b></td><td>Potongan harga khusus bagi atlet, pelatih, dan anggota klub terdaftar di toko dan situs ${B}, terhubung dengan program keanggotaan ${B}.</td></tr>
        <tr><td><b>6. Kegiatan bersama</b></td><td>Pos orienteering, klinik peta &amp; kompas, atau <i>fun orienteering</i> pada kegiatan komunitas dan toko ${B}, serta kategori komunitas ${B} di kejuaraan FONI DKI Jakarta.</td></tr>
        <tr><td><b>7. Orienteering ke sekolah</b></td><td>Pengenalan peta dan kompas bagi sekolah, pramuka, dan mapala, sejalan dengan edukasi keselamatan dan etika berkegiatan di alam terbuka yang diusung ${B}.</td></tr>
        <tr><td><b>8. Merchandise kolaborasi</b></td><td>Koleksi "${B} × FONI DKI Jakarta" (mis. kaos, topi, <i>map case</i>, pouch kompas), dijual melalui kanal ${B} dan FONI DKI Jakarta, dengan porsi penjualan untuk pembinaan atlet.</td></tr>
        <tr><td><b>9. Eksposur &amp; promosi</b></td><td>Logo mitra pada perlengkapan kontingen, materi kejuaraan, dan halaman mitra di situs resmi; konten media sosial bersama dan booth produk di lokasi kejuaraan.</td></tr></table>
        <p style="margin-top:3mm;font-size:9.5pt;color:#475569"><b>Lestari:</b> setiap kegiatan bersama menerapkan prinsip tanpa jejak—tanpa sampah tertinggal, tanpa merusak vegetasi, dan izin pemakaian lahan dari pengelola kawasan.</p>`],
      ["Hak dan Kewajiban", `<table class="grid two"><tr><th>FONI DKI Jakarta</th><th>${N}</th></tr><tr><td><ul><li>Menggunakan perlengkapan ${B} sebagai perlengkapan resmi kontingen dan kegiatan selama masa kerja sama.</li><li>Menampilkan identitas mitra pada materi kejuaraan, situs web, dan media sosial.</li><li>Menyediakan logo, data ukuran, dan persetujuan desain tepat waktu.</li><li>Menyiapkan pelatih/instruktur untuk kegiatan bersama dan program sekolah.</li></ul></td><td><ul><li>Menyediakan perlengkapan sesuai paket, harga, dan jadwal yang disepakati.</li><li>Memberikan kuota sponsor dan potongan harga program anggota.</li><li>Menangani klaim garansi dan retur sesuai ketentuan ${B}.</li><li>Memperoleh hak eksposur sebagai Mitra Resmi Perlengkapan Outdoor.</li></ul></td></tr></table>`],
      ["Manfaat bagi Mitra", `<ul><li>Kehadiran resmi bersama provinsi juara umum FORNAS tiga kali berturut-turut di kejuaraan nasional dan multi-event.</li><li>Akses ke komunitas klub, atlet, sekolah, mapala, dan pramuka di Jakarta yang beririsan langsung dengan pasar ${B}.</li><li>Aktivitas baru yang menarik untuk kegiatan komunitas ${B}: navigasi peta dan kompas.</li><li>Eksposur merek di kejuaraan, situs resmi, dan media sosial FONI DKI Jakarta.</li><li>Masukan lapangan atas produk dalam aktivitas intensif di iklim tropis.</li></ul>`],
      ["Jangka Waktu dan Mekanisme", `<ul><li><b>Nota Kesepahaman (MoU)</b> berlaku 3 (tiga) tahun dan dapat diperpanjang.</li><li><b>Perjanjian Kerja Sama (PKS)</b> tahunan memuat daftar produk, harga, kuota sponsor, jadwal pemesanan, kegiatan bersama, dan rencana promosi.</li><li>Pemesanan perlengkapan kontingen dilakukan paling lambat 8 minggu sebelum kejuaraan besar.</li><li>Evaluasi bersama setiap akhir tahun berdasarkan indikator keberhasilan.</li><li>Komunikasi melalui narahubung yang ditunjuk masing-masing pihak.</li></ul>`],
      ["Indikator Keberhasilan", `<ul><li>Kontingen DKI Jakarta tampil dengan perlengkapan resmi ${B} di setiap kejuaraan nasional dan multi-event.</li><li>Jumlah kegiatan bersama dan peserta baru orienteering dari komunitas ${B}.</li><li>Jumlah sekolah/mapala yang mengikuti pengenalan orienteering.</li><li>Penjualan merchandise kolaborasi dan jangkauan konten media sosial bersama.</li></ul>`],
      ["Rencana Tahapan", `<table class="grid"><tr><th>Waktu</th><th>Kegiatan</th></tr><tr><td>Januari 2027</td><td>Diskusi awal dan penyusunan draf MoU</td></tr><tr><td>Februari 2027</td><td>Penandatanganan MoU dan PKS tahun pertama; brief desain</td></tr><tr><td>Maret 2027</td><td>Persetujuan desain, sampel ukuran, dan produksi perlengkapan kontingen</td></tr><tr><td>April 2027</td><td>Program anggota dibuka; kegiatan bersama pertama</td></tr><tr><td>2027</td><td>Kejuaraan, program sekolah, dan peluncuran merchandise kolaborasi</td></tr><tr><td>Desember 2027</td><td>Evaluasi tahunan dan rencana tahun berikutnya</td></tr></table>`],
      ["Penutup", `<p>Kami meyakini kemitraan ini akan memperkuat pembinaan orienteering di DKI Jakarta sekaligus memperluas petualangan komunitas ${B} ke olahraga navigasi. Kami menantikan kesempatan untuk mendiskusikan proposal ini lebih lanjut.</p><p><b>Narahubung:</b> Sekretariat FONI Pengurus Provinsi DKI Jakarta · ${CONTACT}</p>`],
    ],
  };
}


/* =================== Speed Jersey (PT SAB Indo Industries, Bandung) — Bahasa Indonesia =================== */
const SPEED: Partner = { key: "speed", name: "Speed Jersey", address: "PT SAB Indo Industries<br/>Bandung, Jawa Barat", system: "Speed Jersey", card: "" };
function speedTexts(): ReturnType<typeof texts> {
  const N = "Speed Jersey";
  return {
    docTitle: "Proposal Kerja Sama Jangka Panjang", docSub: "Mitra Resmi Jersey &amp; Apparel Lomba", to: "Diajukan kepada", date: "Jakarta, Desember 2026",
    letter: {
      no: "Nomor", att: "Lampiran", subj: "Perihal", noVal: "…… /FONI-DKI/XII/2026", attVal: "1 (satu) berkas proposal", subjVal: "Permohonan Kerja Sama Jangka Panjang Mitra Resmi Jersey",
      to: `Kepada Yth.<br/>Pimpinan ${N}<br/>${SPEED.address}`,
      greet: "Dengan hormat,",
      body: [
        `Federasi Orienteering Nasional Indonesia (FONI) Pengurus Provinsi DKI Jakarta menyampaikan salam hormat dan apresiasi atas kiprah ${N} sebagai apparel olahraga produk lokal yang telah dipercaya berbagai cabang olahraga, klub, dan komunitas—dari lari, balap sepeda, menembak, hingga bola voli.`,
        `Orienteering adalah olahraga lari sambil bernavigasi dengan peta dan kompas, di taman kota, kampus, permukiman, hingga hutan dan Kepulauan Seribu. Sejalan dengan pembinaan atlet, penyelenggaraan kejuaraan provinsi, dan persiapan multi-event nasional, FONI DKI Jakarta bermaksud menjalin kerja sama jangka panjang dengan ${N} sebagai <b>Mitra Resmi Jersey</b>. Kerja sama ini diharapkan mencakup jersey lomba kontingen, jersey peserta kejuaraan, program jersey klub, serta pengembangan lini produk orienteering.`,
        "Bersama surat ini kami lampirkan proposal yang memuat usulan bentuk kerja sama, hak dan kewajiban, serta tahapan pelaksanaan. Kami terbuka untuk berdiskusi lebih lanjut, baik secara daring maupun tatap muka, guna menyepakati Nota Kesepahaman (MoU) yang saling menguntungkan.",
        "Demikian surat ini kami sampaikan. Atas perhatian dan kerja sama yang baik, kami ucapkan terima kasih.",
      ],
      place: "Jakarta, …… Desember 2026", org: "Hormat kami,<br/>FONI Pengurus Provinsi DKI Jakarta", chair: "Ketua Umum", sec: "Sekretaris Umum",
    },
    sections: [
      ["Tentang FONI DKI Jakarta", `<p>FONI Pengurus Provinsi DKI Jakarta membina olahraga orienteering di lima wilayah kota dan Kepulauan Seribu melalui Pengurus Cabang dan klub-klub anggota. DKI Jakarta meraih <b>Juara Umum FORNAS tiga kali berturut-turut</b> (Sumatera Selatan 2021, Jawa Barat 2023, NTB 2025); pada FORNAS VIII 2025 kontingen DKI Jakarta meraih 18 medali (6 emas, 6 perak, 6 perunggu).</p><p>Informasi resmi, direktori klub dan atlet, galeri peta orienteering, kalender kegiatan, serta hasil lomba dipublikasikan melalui <b>www.fonijakarta.web.id</b>.</p>`],
      ["Latar Belakang", `<p>Atlet orienteering berlari menembus semak, rumput tinggi, dan jalanan kota di bawah iklim tropis yang panas dan lembap. Pakaian lomba yang ideal harus ringan, cepat kering, tahan sobek, dan tetap nyaman dipakai berjam-jam. Saat ini jersey kontingen, panitia, dan klub dipesan terpisah dari berbagai penyedia untuk setiap kegiatan, sehingga identitas visual belum seragam, kualitas belum konsisten, dan pesanan kecil klub relatif mahal.</p><p>Kemitraan jangka panjang dengan produsen jersey sublimasi lokal yang berpengalaman lintas cabang olahraga akan memberi identitas yang konsisten, kualitas yang terjaga, biaya yang terencana, serta peluang mengembangkan produk khusus orienteering buatan Indonesia.</p>`],
      ["Tujuan Kerja Sama", `<ul><li>Membangun identitas kontingen DKI Jakarta yang seragam dan profesional di setiap kejuaraan.</li><li>Menyediakan jersey dan celana lomba yang sesuai karakter orienteering dan iklim tropis.</li><li>Memudahkan klub anggota memperoleh jersey custom berkualitas dengan harga mitra.</li><li>Mengembangkan lini produk orienteering ${N} sebagai produk lokal kebanggaan.</li></ul>`],
      ["Usulan Bentuk Kerja Sama", `<table class="grid"><tr><th>Program</th><th>Uraian</th></tr>
        <tr><td><b>1. Mitra Resmi Jersey</b></td><td>${N} sebagai <i>Official Jersey Partner</i> FONI DKI Jakarta untuk kategori jersey dan pakaian lomba selama masa kerja sama.</td></tr>
        <tr><td><b>2. Jersey lomba kontingen</b></td><td>Jersey sublimasi, celana lomba, dan baselayer kontingen DKI Jakarta untuk kejuaraan nasional dan multi-event, dengan harga khusus dan kuota hibah tahunan (lihat Bagian 5).</td></tr>
        <tr><td><b>3. Jersey peserta kejuaraan</b></td><td>Jersey peserta dalam <i>race pack</i> kejuaraan dan kegiatan FONI DKI Jakarta dengan harga grosir mitra dan logo ${N}.</td></tr>
        <tr><td><b>4. Pengurus, panitia &amp; official</b></td><td>Jersey, polo, dan rompi untuk pengurus, panitia, pengawas, serta penata lintasan, selaras dengan identitas kontingen.</td></tr>
        <tr><td><b>5. Program jersey klub</b></td><td>Klub anggota memesan jersey custom dengan harga mitra; FONI DKI Jakarta menggabungkan pesanan per periode agar memenuhi jumlah minimum dan menekan ongkos kirim.</td></tr>
        <tr><td><b>6. Lini produk orienteering</b></td><td>Pengembangan jersey dan celana lomba khusus orienteering (ringan, cepat kering, tahan sobek) yang diuji atlet DKI Jakarta, untuk dijual ${N} secara nasional.</td></tr>
        <tr><td><b>7. Koleksi kolaborasi</b></td><td>Lini "${N} × FONI DKI Jakarta" (jersey, topi, aksesoris) dijual melalui kanal ${N} dan FONI DKI Jakarta, dengan porsi penjualan untuk pembinaan atlet.</td></tr>
        <tr><td><b>8. Atlet duta &amp; konten</b></td><td>Atlet terpilih DKI Jakarta menjadi duta ${N}; liputan kegiatan dan kejuaraan untuk konten media sosial bersama.</td></tr>
        <tr><td><b>9. Eksposur &amp; promosi</b></td><td>Logo mitra pada jersey kontingen, materi kejuaraan, dan halaman mitra di situs resmi; booth produk di lokasi kejuaraan.</td></tr></table>`],
      ["Hak dan Kewajiban", `<table class="grid two"><tr><th>FONI DKI Jakarta</th><th>${N}</th></tr><tr><td><ul><li>Menggunakan jersey ${N} sebagai pakaian lomba resmi kontingen dan kegiatan selama masa kerja sama.</li><li>Menampilkan identitas mitra pada materi kejuaraan, situs web, dan media sosial.</li><li>Menyediakan logo, brief desain, data ukuran, dan persetujuan desain tepat waktu.</li><li>Menggabungkan pesanan klub serta memberi masukan uji produk dari atlet.</li></ul></td><td><ul><li>Mendesain dan memproduksi jersey sesuai kualitas, harga, dan jadwal yang disepakati.</li><li>Memberikan kuota sponsor dan harga mitra untuk klub serta jersey peserta.</li><li>Menyediakan sampel ukuran dan menangani klaim cacat produksi.</li><li>Memperoleh hak eksposur sebagai Mitra Resmi Jersey.</li></ul></td></tr></table>`],
      ["Manfaat bagi Mitra", `<ul><li>Kehadiran resmi bersama provinsi juara umum FORNAS tiga kali berturut-turut di kejuaraan nasional dan multi-event.</li><li>Cabang olahraga baru dalam portofolio ${N}, dengan produk yang dapat dipasarkan ke pengurus provinsi dan klub orienteering di seluruh Indonesia.</li><li>Pesanan rutin dari kontingen, kejuaraan, dan klub anggota setiap tahun.</li><li>Eksposur merek di kejuaraan, situs resmi, dan media sosial FONI DKI Jakarta.</li><li>Uji lapangan produk dalam kondisi lomba yang intensif di iklim tropis.</li></ul>`],
      ["Jangka Waktu dan Mekanisme", `<ul><li><b>Nota Kesepahaman (MoU)</b> berlaku 3 (tiga) tahun dan dapat diperpanjang.</li><li><b>Perjanjian Kerja Sama (PKS)</b> tahunan memuat desain, daftar produk, harga, kuota sponsor, periode pemesanan, dan jadwal pengiriman.</li><li>Alur pemesanan: brief desain → usulan desain → persetujuan &amp; pembayaran → produksi → pengiriman ke Jakarta. Jersey untuk kejuaraan besar dipesan paling lambat 8 minggu sebelumnya.</li><li>Evaluasi bersama setiap akhir tahun berdasarkan indikator keberhasilan.</li><li>Komunikasi melalui narahubung yang ditunjuk masing-masing pihak.</li></ul>`],
      ["Indikator Keberhasilan", `<ul><li>Kontingen DKI Jakarta tampil dengan jersey resmi ${N} di setiap kejuaraan nasional dan multi-event.</li><li>Jersey kontingen dan panitia diterima paling lambat 2 minggu sebelum kejuaraan.</li><li>Jumlah klub anggota yang memesan melalui program jersey klub.</li><li>Peluncuran lini produk orienteering dan penjualan koleksi kolaborasi.</li></ul>`],
      ["Rencana Tahapan", `<table class="grid"><tr><th>Waktu</th><th>Kegiatan</th></tr><tr><td>Januari 2027</td><td>Diskusi awal dan penyusunan draf MoU</td></tr><tr><td>Februari 2027</td><td>Penandatanganan MoU dan PKS tahun pertama; brief desain</td></tr><tr><td>Maret 2027</td><td>Usulan desain, sampel ukuran, dan persetujuan</td></tr><tr><td>April 2027</td><td>Produksi dan pengiriman jersey kontingen serta panitia</td></tr><tr><td>Mei 2027</td><td>Pesanan klub gabungan pertama; uji prototipe lini orienteering</td></tr><tr><td>2027</td><td>Kejuaraan, jersey peserta, dan peluncuran koleksi kolaborasi</td></tr><tr><td>Desember 2027</td><td>Evaluasi tahunan dan rencana tahun berikutnya</td></tr></table>`],
      ["Penutup", `<p>Kami meyakini kemitraan ini akan menghadirkan jersey yang layak bagi prestasi atlet orienteering DKI Jakarta, sekaligus melahirkan produk orienteering lokal kebanggaan Indonesia. Kami menantikan kesempatan untuk mendiskusikan proposal ini lebih lanjut.</p><p><b>Narahubung:</b> Sekretariat FONI Pengurus Provinsi DKI Jakarta · ${CONTACT}</p>`],
    ],
  };
}


/* =================== Pinnacle Pro — Presenting Partner Jakarta Orienteering Youth Series (Bahasa Indonesia) =================== */
const PINNACLE: Partner = { key: "pinnacle", name: "Pinnacle Pro", address: "Jl. Ciledug Raya Blok Bakri No. 03, Petukangan Selatan,<br/>Pesanggrahan, Jakarta Selatan", system: "Pinnacle", card: "" };
const JOYS = "Jakarta Orienteering Youth Series";
function pinnacleTexts(): ReturnType<typeof texts> {
  const N = "Pinnacle Pro", B = "Pinnacle";
  return {
    docTitle: JOYS, docSub: `Proposal Kerja Sama Presenting Partner`, to: "Diajukan kepada", date: "Jakarta, Desember 2026",
    letter: {
      no: "Nomor", att: "Lampiran", subj: "Perihal", noVal: "…… /FONI-DKI/XII/2026", attVal: "1 (satu) berkas proposal", subjVal: `Permohonan Kerja Sama Presenting Partner ${JOYS}`,
      to: `Kepada Yth.<br/>Pimpinan ${N}<br/>${PINNACLE.address}<br/>di Tempat`,
      greet: "Dengan hormat,",
      body: [
        `Federasi Orienteering Nasional Indonesia (FONI) Pengurus Provinsi DKI Jakarta menyampaikan salam hormat dan apresiasi atas kiprah ${N} sebagai merek perlengkapan petualangan karya pengrajin Indonesia, serta kepeduliannya kepada pelajar dan lingkungan melalui program seperti Back to School dan Aksi 1000 Mangrove.`,
        `Orienteering adalah olahraga lari sambil bernavigasi dengan peta dan kompas, yang melatih kebugaran, kemandirian, dan kemampuan mengambil keputusan. Untuk memperluas pembinaan usia muda, FONI DKI Jakarta akan menyelenggarakan <b>${JOYS}</b>, rangkaian kompetisi orienteering untuk pelajar dan atlet muda yang digelar <b>bertahap</b> di wilayah-wilayah Jakarta dan ditutup dengan Grand Final. Kami bermaksud mengajak ${N} menjadi <b>Presenting Partner</b> rangkaian ini.`,
        "Bersama surat ini kami lampirkan proposal yang memuat konsep seri, bentuk kerja sama, hak dan kewajiban, serta tahapan pelaksanaan. Kami terbuka untuk berdiskusi lebih lanjut, baik secara daring maupun tatap muka, guna menyepakati Nota Kesepahaman (MoU) yang saling menguntungkan.",
        "Demikian surat ini kami sampaikan. Atas perhatian dan kerja sama yang baik, kami ucapkan terima kasih.",
      ],
      place: "Jakarta, …… Desember 2026", org: "Hormat kami,<br/>FONI Pengurus Provinsi DKI Jakarta", chair: "Ketua Umum", sec: "Sekretaris Umum",
    },
    sections: [
      ["Tentang FONI DKI Jakarta", ""],
      ["Latar Belakang", `<p>Pra Seleksi I Road to FORNAS IX (13 Desember 2026) menunjukkan dua hal. Pertama, minat pelajar tinggi: kelas M18 dan W18 diikuti 48 dari 68 atlet. Kedua, kesenjangan teknik masih besar: hanya separuh peserta menyelesaikan lintasan dengan sah, dan kelas W18 baru 30%. Atlet muda membutuhkan <b>jam terbang kompetisi yang rutin</b>, bukan hanya satu-dua lomba seleksi dalam setahun.</p><p>${JOYS} menjawab kebutuhan itu: kompetisi berseri yang terjangkau, bergilir di setiap wilayah, dengan kelas sesuai usia dan sistem poin akumulatif. Seri ini sekaligus menjadi pintu masuk bagi sekolah, sispala, dan keluarga untuk mengenal orienteering, serta jalur pencarian bakat untuk regenerasi kontingen DKI Jakarta setelah FORNAS IX 2027.</p>`],
      ["Tujuan Kerja Sama", `<ul><li>Menyelenggarakan kalender kompetisi usia muda yang rutin, aman, dan berstandar di Jakarta.</li><li>Menjaring dan membina bakat muda sebagai regenerasi atlet DKI Jakarta.</li><li>Memperkenalkan orienteering ke sekolah, sispala, dan keluarga di setiap wilayah.</li><li>Menghadirkan ${B} sebagai merek yang tumbuh bersama generasi muda petualang Jakarta.</li></ul>`],
      ["Usulan Bentuk Kerja Sama", `<p><b>Konsep seri.</b> ${JOYS} digelar bertahap. Tahap I (2027) terdiri atas 4 seri wilayah dan 1 Grand Final, dengan format yang berganti agar peserta merasakan beragam medan:</p>
        <table class="grid"><tr><th style="width:15%">Seri</th><th>Wilayah dan lokasi (usulan)</th><th style="width:27%">Format</th><th style="width:17%">Waktu (indikatif)</th></tr>
          <tr><td><b>Seri 1</b></td><td>Jakarta Selatan · kampus atau sekolah</td><td>Sprint dan Labyrinth-O</td><td>April 2027</td></tr>
          <tr><td><b>Seri 2</b></td><td>Jakarta Timur · taman kota</td><td>Park Sprint</td><td>Juni 2027</td></tr>
          <tr><td><b>Seri 3</b></td><td>Jakarta Barat · taman atau kawasan kota</td><td>Score-O, termasuk kategori beregu sekolah</td><td>September 2027</td></tr>
          <tr><td><b>Seri 4</b></td><td>Jakarta Pusat · kawasan bersejarah</td><td>Urban Sprint</td><td>Oktober 2027</td></tr>
          <tr><td><b>Grand Final</b></td><td>Jakarta Utara · kawasan mangrove</td><td>Green-O dan aksi tanam mangrove</td><td>November 2027</td></tr></table>
        <p><b>Kelas.</b> M/W12, M/W14, M/W16, M/W18, M/W20, beregu sekolah (SD, SMP, SMA), serta kelas <i>Fun-O</i> tanpa peringkat untuk pemula dan keluarga. <b>Poin akumulatif:</b> 3 seri terbaik ditambah Grand Final menentukan Juara Umum per kelas serta sekolah dan klub terbaik. Peserta berprestasi masuk program pembinaan FONI DKI Jakarta. Target Tahap I: sekitar 150 peserta per seri dan 20 sekolah. Jadwal dan lokasi menunggu izin pengelola kawasan dan tidak berbenturan dengan FORNAS IX 2027.</p>
        <table class="grid"><tr><th style="width:30%">Program</th><th>Uraian</th></tr>
        <tr><td><b>1. Presenting Partner</b></td><td>Nama rangkaian menjadi <i>"${JOYS} presented by ${B}"</i> pada seluruh seri, materi, dan publikasi; satu-satunya mitra kategori apparel dan perlengkapan outdoor untuk rangkaian ini.</td></tr>
        <tr><td><b>2. Race pack peserta</b></td><td>Kaos peserta ${B} dan nomor dada pada setiap seri.</td></tr>
        <tr><td><b>3. Hadiah dan penghargaan</b></td><td>Produk ${B} untuk juara 1–3 setiap kelas di setiap seri, serta hadiah Juara Umum, sekolah terbaik, dan klub terbaik pada Grand Final.</td></tr>
        <tr><td><b>4. Panitia dan official</b></td><td>Kaos atau rompi dan topi untuk panitia, penata lintasan, dan petugas pos.</td></tr>
        <tr><td><b>5. ${B} Village</b></td><td>Booth produk di arena setiap seri, termasuk sudut kopi Yeti Mountain Coffee untuk orang tua, pelatih, dan panitia.</td></tr>
        <tr><td><b>6. Back to School × Orienteering</b></td><td>Klinik peta dan kompas di sekolah peserta menjelang setiap seri, sejalan dengan program Back to School ${B}.</td></tr>
        <tr><td><b>7. Green-O Grand Final</b></td><td>Grand Final di kawasan mangrove dirangkai aksi tanam mangrove bersama peserta, sejalan dengan Aksi 1000 Mangrove; seluruh seri tanpa botol plastik sekali pakai (stasiun isi ulang).</td></tr>
        <tr><td><b>8. Toko sebagai titik temu</b></td><td>Pengambilan race pack di toko ${B} Jakarta (Jl. Ciledug Raya) dan potongan harga khusus bagi peserta, klub, dan sekolah.</td></tr>
        <tr><td><b>9. Youth ambassador &amp; konten</b></td><td>Peserta berprestasi menjadi ${B} Youth Ambassador; liputan setiap seri untuk konten Instagram, TikTok, dan YouTube bersama.</td></tr></table>`],
      ["Hak dan Kewajiban", `<table class="grid two"><tr><th>FONI DKI Jakarta</th><th>${N}</th></tr><tr><td><ul><li>Menyelenggarakan setiap seri sesuai standar teknis, keselamatan, dan perizinan.</li><li>Menampilkan nama dan identitas mitra pada nama rangkaian, materi, arena, situs web, dan media sosial.</li><li>Menyediakan peta, lintasan, pencatatan waktu, hasil resmi, dan sistem poin.</li><li>Menyampaikan laporan peserta, dokumentasi, dan jangkauan publikasi setiap seri.</li></ul></td><td><ul><li>Menyediakan race pack, hadiah, dan perlengkapan panitia sesuai paket yang disepakati.</li><li>Menghadirkan booth dan mendukung program sekolah serta aksi mangrove.</li><li>Memberikan potongan harga peserta dan layanan pengambilan race pack di toko.</li><li>Memperoleh hak penamaan dan eksposur sebagai Presenting Partner.</li></ul></td></tr></table>`],
      ["Manfaat bagi Mitra", `<ul><li>Hak penamaan satu-satunya rangkaian kompetisi orienteering usia muda di Jakarta.</li><li>Akses langsung ke pelajar, sekolah, sispala, dan keluarga di lima wilayah Jakarta, pasar inti perlengkapan petualangan.</li><li>Kunjungan ke toko ${B} Jakarta melalui pengambilan race pack di setiap seri.</li><li>Program CSR yang terukur dan berkelanjutan: pendidikan luar ruang dan aksi mangrove.</li><li>Konten autentik bersama atlet muda dan provinsi juara umum FORNAS tiga kali berturut-turut.</li></ul>`],
      ["Jangka Waktu dan Mekanisme", `<ul><li><b>Nota Kesepahaman (MoU)</b> berlaku 3 (tiga) tahun, mengikuti tahapan seri, dan dapat diperpanjang.</li><li><b>Perjanjian Kerja Sama (PKS)</b> per tahap memuat jumlah seri, paket dukungan, desain race pack, dan rencana publikasi.</li><li><b>Tahap I (2027):</b> 4 seri wilayah dan Grand Final. <b>Tahap II (2028):</b> perluasan ke seluruh wilayah termasuk Kepulauan Seribu dan liga sekolah. <b>Tahap III (2029):</b> seri terbuka bagi peserta luar Jakarta.</li><li>Kebutuhan race pack dan hadiah dikonfirmasi paling lambat 6 minggu sebelum setiap seri.</li><li>Evaluasi bersama setiap akhir seri dan akhir tahap.</li></ul>`],
      ["Indikator Keberhasilan", `<ul><li>Jumlah peserta per seri (target Tahap I: sekitar 150) dan jumlah sekolah yang terlibat (target: 20).</li><li>Persentase peserta yang menyelesaikan lintasan dengan sah meningkat dari seri ke seri.</li><li>Jumlah peserta yang masuk program pembinaan FONI DKI Jakarta.</li><li>Jumlah bibit mangrove yang ditanam dan jangkauan konten bersama.</li></ul>`],
      ["Rencana Tahapan", `<table class="grid"><tr><th>Waktu</th><th>Kegiatan</th></tr><tr><td>Januari 2027</td><td>Diskusi awal dan penyusunan draf MoU</td></tr><tr><td>Februari 2027</td><td>Penandatanganan MoU dan PKS Tahap I; desain race pack</td></tr><tr><td>Maret 2027</td><td>Perizinan lokasi, peluncuran rangkaian, pendaftaran Seri 1, klinik sekolah</td></tr><tr><td>April–Juni 2027</td><td>Seri 1 dan Seri 2</td></tr><tr><td>Juli–Agustus 2027</td><td>Jeda seri selama FORNAS IX 2027</td></tr><tr><td>September–November 2027</td><td>Seri 3, Seri 4, dan Grand Final Green-O</td></tr><tr><td>Desember 2027</td><td>Evaluasi Tahap I dan rencana Tahap II</td></tr></table>`],
      ["Penutup", `<p>Kami meyakini ${JOYS} akan melahirkan generasi baru atlet orienteering Jakarta, dan ${B} adalah mitra yang tepat untuk menemani perjalanan mereka. Kami menantikan kesempatan untuk mendiskusikan proposal ini lebih lanjut.</p><p><b>Narahubung:</b> Sekretariat FONI Pengurus Provinsi DKI Jakarta · ${CONTACT}</p>`],
    ],
  };
}


/* =================== Data terkini & program utama win-win (diperbarui 15 Desember 2026) ===================
 * Sumber: statistik beranda www.fonijakarta.web.id, Laporan Kegiatan Pra Seleksi I (14/12/2026),
 * paparan Road to FORNAS Palu 2027 (KORMI DKI). Agenda 2027 bersifat indikatif. */
const STAT = { atlet: "115+", klub: 29, peta: 11, pengcab: 4, ps1: { atlet: 68, klub: 17, kelas: 6 }, fornas: { nomor: 16, atlet: 20, ofisial: 5 } };
const NOTE = (s: string) => `<p style="font-size:9pt;color:#64748b;margin-top:1.5mm">${s}</p>`;
const statGrid = (xs: [string, string][]) => `<table class="grid stat"><tr>${xs.map(([n, l]) => `<td><div class="n">${n}</div><div class="l">${l}</div></td>`).join("")}</tr></table>`;

function aboutSection(lang: Lang): [string, string] {
  if (lang === "id") return ["Tentang FONI DKI Jakarta", `<p>FONI Pengurus Provinsi DKI Jakarta adalah induk organisasi olahraga orienteering di ibu kota, bernaung di bawah KORMI DKI Jakarta. Pembinaan dijalankan melalui ${STAT.pengcab} Pengurus Cabang (Jakarta Pusat, Jakarta Barat, Jakarta Selatan, Jakarta Timur) dan ${STAT.klub} klub anggota, mulai dari klub orienteering, sispala sekolah, mapala kampus, hingga komunitas.</p><p>DKI Jakarta meraih <b>Juara Umum FORNAS tiga kali berturut-turut</b> (Sumatera Selatan 2021, Jawa Barat 2023, NTB 2025); pada FORNAS VIII NTB 2025 kontingen DKI Jakarta meraih 18 medali (6 emas, 6 perak, 6 perunggu). Target berikutnya adalah <b>FORNAS IX 2027 di Sulawesi Tengah</b>.</p><p>Informasi resmi, direktori klub, galeri peta, kalender kegiatan, dan hasil lomba dipublikasikan melalui <b>www.fonijakarta.web.id</b>.</p>`];
  if (lang === "en") return ["About FONI DKI Jakarta", `<p>The FONI DKI Jakarta Provincial Board is the governing body for orienteering in Indonesia's capital, under the umbrella of KORMI DKI Jakarta (the provincial recreational sports committee). It works through ${STAT.pengcab} regional boards (Central, West, South and East Jakarta) and ${STAT.klub} member clubs: orienteering clubs, school and university outdoor clubs, and communities.</p><p>DKI Jakarta has been the <b>FORNAS overall champion three consecutive times</b> (South Sumatra 2021, West Java 2023, West Nusa Tenggara 2025); at FORNAS VIII 2025 the Jakarta contingent won 18 medals (6 gold, 6 silver, 6 bronze). The next goal is <b>FORNAS IX 2027 in Central Sulawesi</b>.</p><p>Official information, the club directory, map gallery, event calendar and race results are published at <b>www.fonijakarta.web.id</b>.</p>`];
  return ["关于 FONI 雅加达首都特区理事会", `<p>FONI雅加达首都特区省级理事会是首都定向运动的主管组织，隶属于雅加达首都特区全民体育委员会（KORMI）。理事会通过${STAT.pengcab}个市级分会（中雅加达、西雅加达、南雅加达、东雅加达）及${STAT.klub}个会员俱乐部开展工作，包括定向俱乐部、中学及高校户外社团和社区团体。</p><p>雅加达首都特区<b>连续三届获得全国休闲体育运动会（FORNAS）总冠军</b>（2021年南苏门答腊、2023年西爪哇、2025年西努沙登加拉）；第八届FORNAS共获18枚奖牌（6金、6银、6铜）。下一个目标是<b>2027年中苏拉威西第九届FORNAS</b>。</p><p>官方信息、俱乐部名录、地图库、赛事日历及比赛成绩均发布于 <b>www.fonijakarta.web.id</b>。</p>`];
}

function dataSection(lang: Lang): [string, string] {
  const F = STAT.fornas, P = STAT.ps1;
  if (lang === "id") return ["Data Terkini dan Agenda 2027", `${statGrid([[STAT.atlet, "atlet aktif terdaftar"], [String(STAT.klub), "klub terdaftar"], [String(STAT.peta), "peta orienteering di Jakarta"], [String(STAT.pengcab), "Pengurus Cabang wilayah"]])}
    <p><b>Kegiatan terbaru.</b> <i>Pra Seleksi I Road to FORNAS IX 2027</i> (13 Desember 2026, Universitas Budi Luhur) diikuti <b>${P.atlet} atlet dari ${P.klub} klub</b> dalam ${P.kelas} kelas (M/W18, M/W20, M/W21) dengan format Labyrinth-O dan pencatatan waktu elektronik; hasil resmi dipublikasikan pada hari yang sama. Komunitas orienteering Jakarta juga aktif menggelar kegiatan publik, misalnya Jakarta Heritage Quest 2026 di Monas (14 November 2026).</p>
    <p><b>Target FORNAS IX 2027, Sulawesi Tengah.</b> Orienteering mempertandingkan ${F.nomor} nomor (Sprint dan Maze, kategori U16 sampai U35). Kontingen DKI Jakarta direncanakan <b>${F.atlet} atlet dan ${F.ofisial} ofisial</b>, dengan target 6 emas, 6 perak, dan 6 perunggu untuk mempertahankan gelar Juara Umum.</p>
    <table class="grid"><tr><th style="width:24%">Waktu (indikatif)</th><th>Agenda 2027</th><th style="width:30%">Sasaran</th></tr>
      <tr><td>Januari</td><td>Klinik teknik Labyrinth-O dan Sprint; sosialisasi kriteria seleksi</td><td>Atlet dan pelatih klub</td></tr>
      <tr><td>Februari</td><td>Pra Seleksi II Road to FORNAS IX</td><td>Atlet klub se-DKI, pendaftaran melalui Pengcab</td></tr>
      <tr><td>Maret</td><td>Seleksi akhir dan penetapan kontingen</td><td>${F.atlet} atlet, ${F.ofisial} ofisial</td></tr>
      <tr><td>April s.d. keberangkatan</td><td>Pemusatan latihan (TC) dan uji coba kontingen</td><td>Kontingen DKI Jakarta</td></tr>
      <tr><td>2027 (jadwal KORMI)</td><td>FORNAS IX, Sulawesi Tengah</td><td>Kontingen DKI Jakarta</td></tr>
      <tr><td>Sepanjang tahun</td><td>Latihan bersama per wilayah; pelatihan pelatih, penata lintasan, operator timing, dan pemeta; penambahan peta baru</td><td>Klub, sekolah, mapala, komunitas</td></tr>
      <tr><td>Triwulan IV</td><td>Kejuaraan provinsi dan event orienteering terbuka untuk publik</td><td>Atlet, klub, masyarakat</td></tr></table>
    ${NOTE("Data per 15 Desember 2026. Jadwal bersifat indikatif dan disesuaikan dengan penetapan jadwal FORNAS IX oleh KORMI.")}`];
  if (lang === "en") return ["Current Figures and 2027 Plan", `${statGrid([[STAT.atlet, "registered active athletes"], [String(STAT.klub), "registered clubs"], [String(STAT.peta), "orienteering maps in Jakarta"], [String(STAT.pengcab), "regional boards"]])}
    <p><b>Latest event.</b> The <i>Road to FORNAS IX 2027 Pre-Selection I</i> (13 December 2026, Budi Luhur University) brought together <b>${P.atlet} athletes from ${P.klub} clubs</b> in ${P.kelas} classes (M/W18, M/W20, M/W21), in a Labyrinth-O format with electronic timing; official results were published the same day. Jakarta's orienteering community also runs public events, such as the Jakarta Heritage Quest 2026 at the National Monument (14 November 2026).</p>
    <p><b>Target: FORNAS IX 2027, Central Sulawesi.</b> Orienteering will hold ${F.nomor} events (Sprint and Maze, categories U16 to U35). The DKI Jakarta delegation is planned at <b>${F.atlet} athletes and ${F.ofisial} officials</b>, targeting 6 gold, 6 silver and 6 bronze medals to defend the overall title.</p>
    <table class="grid"><tr><th style="width:24%">When (indicative)</th><th>2027 plan</th><th style="width:30%">Participants</th></tr>
      <tr><td>January</td><td>Labyrinth-O and Sprint technique clinic; selection criteria briefing</td><td>Club athletes and coaches</td></tr>
      <tr><td>February</td><td>Road to FORNAS IX Pre-Selection II</td><td>Club athletes across Jakarta</td></tr>
      <tr><td>March</td><td>Final selection and naming of the delegation</td><td>${F.atlet} athletes, ${F.ofisial} officials</td></tr>
      <tr><td>April to departure</td><td>Training camps and test races</td><td>DKI Jakarta delegation</td></tr>
      <tr><td>2027 (KORMI schedule)</td><td>FORNAS IX, Central Sulawesi</td><td>DKI Jakarta delegation</td></tr>
      <tr><td>All year</td><td>Regional joint training; courses for coaches, course setters, timing operators and mappers; new maps</td><td>Clubs, schools, university clubs</td></tr>
      <tr><td>Q4</td><td>Provincial championship and open public orienteering events</td><td>Athletes, clubs, the public</td></tr></table>
    ${NOTE("Figures as of 15 December 2026. Dates are indicative and follow the FORNAS IX schedule set by KORMI.")}`];
  return ["最新数据与2027年计划", `${statGrid([[STAT.atlet, "注册在训运动员"], [String(STAT.klub), "注册俱乐部"], [String(STAT.peta), "雅加达定向地图"], [String(STAT.pengcab), "市级分会"]])}
    <p><b>最新赛事：</b>2026年12月13日在布迪卢胡尔大学举行的<i>第九届FORNAS第一次预选赛</i>，共有<b>来自${P.klub}个俱乐部的${P.atlet}名运动员</b>参加${P.kelas}个组别（M/W18、M/W20、M/W21），采用迷宫定向（Labyrinth-O）赛制及电子计时，正式成绩于当天发布。</p>
    <p><b>目标：2027年中苏拉威西第九届FORNAS。</b>定向项目设${F.nomor}个小项（短距离与迷宫，U16至U35组别）。雅加达代表队计划派出<b>${F.atlet}名运动员及${F.ofisial}名官员</b>，目标6金6银6铜，卫冕总冠军。</p>
    <table class="grid"><tr><th style="width:24%">时间（暂定）</th><th>2027年计划</th><th style="width:30%">对象</th></tr>
      <tr><td>1月</td><td>迷宫定向与短距离技术培训；选拔标准说明会</td><td>俱乐部运动员及教练</td></tr>
      <tr><td>2月</td><td>第九届FORNAS第二次预选赛</td><td>全雅加达俱乐部运动员</td></tr>
      <tr><td>3月</td><td>最终选拔并确定代表队</td><td>${F.atlet}名运动员、${F.ofisial}名官员</td></tr>
      <tr><td>4月至出发</td><td>集训及测试赛</td><td>雅加达代表队</td></tr>
      <tr><td>2027年（以KORMI日程为准）</td><td>中苏拉威西第九届FORNAS</td><td>雅加达代表队</td></tr>
      <tr><td>全年</td><td>各地区联合训练；教练、路线设计员、计时操作员及制图员培训；新增地图</td><td>俱乐部、学校、高校社团</td></tr>
      <tr><td>第四季度</td><td>省级锦标赛及公众定向活动</td><td>运动员、俱乐部、公众</td></tr></table>
    ${NOTE("数据截至2026年12月15日。日程为暂定，以KORMI公布的第九届FORNAS日程为准。")}`];
}

/** Program utama win-win: [penerima manfaat, program & manfaat, nilai bagi mitra] untuk pengurus, kegiatan, atlet delegasi, penggiat. */
type WinRow = [string, string, string];
const WHO = {
  id: [`Pengurus<br/><span class="sub">Pengprov dan ${STAT.pengcab} Pengcab</span>`, `Kegiatan<br/><span class="sub">seleksi, kejuaraan, latihan</span>`, `Atlet delegasi DKI<br/><span class="sub">${STAT.fornas.atlet} atlet + ${STAT.fornas.ofisial} ofisial FORNAS IX</span>`, `Penggiat orienteering Jakarta<br/><span class="sub">${STAT.klub} klub, sekolah, mapala, komunitas</span>`],
  en: [`The board<br/><span class="sub">provincial and ${STAT.pengcab} regional boards</span>`, `Events<br/><span class="sub">selections, championships, training</span>`, `DKI delegation athletes<br/><span class="sub">${STAT.fornas.atlet} athletes + ${STAT.fornas.ofisial} officials, FORNAS IX</span>`, `Jakarta's orienteering community<br/><span class="sub">${STAT.klub} clubs, schools, university clubs</span>`],
  zh: [`理事会<br/><span class="sub">省级及${STAT.pengcab}个市级分会</span>`, `赛事<br/><span class="sub">选拔赛、锦标赛、训练</span>`, `雅加达代表队<br/><span class="sub">第九届FORNAS ${STAT.fornas.atlet}名运动员+${STAT.fornas.ofisial}名官员</span>`, `雅加达定向运动群体<br/><span class="sub">${STAT.klub}个俱乐部、学校、高校社团</span>`],
} as const;
const timingWin = (lang: Lang, S: string, C: string): string[][] => lang === "id" ? [
  ["Perangkat timing menjadi aset sendiri; biaya sewa per kegiatan turun; standar dan data hasil seragam di semua wilayah, terhubung ke situs resmi.", "Mitra resmi tingkat provinsi dengan PKS tahunan yang pasti dan laporan penggunaan."],
  [`Pra Seleksi II, seleksi akhir, kejuaraan provinsi, dan latihan bersama memakai ${S}; hasil terbit paling lambat 1×24 jam.`, "Perangkat dipakai dan terlihat di setiap kegiatan resmi; nama mitra tercantum di setiap papan dan halaman hasil."],
  [`Berlatih dengan sistem yang sama dengan lomba; ${C} pribadi; analisis split time per pos untuk pelatih selama TC menuju FORNAS IX.`, "Testimoni dan dokumentasi dari kontingen juara umum FORNAS."],
  [`${C} harga khusus; pinjam paket latihan per wilayah; pelatihan operator timing di setiap Pengcab.`, `Basis pengguna dan pembeli ${C} baru dari ${STAT.klub} klub dan ${STAT.atlet} atlet.`],
] : lang === "en" ? [
  ["Timing equipment becomes the federation's own asset; rental costs per event fall; one standard and one results format across all regions, linked to the official website.", "An official provincial reference with a predictable annual agreement and usage reports."],
  [`Pre-Selection II, the final selection, provincial championships and joint training all run on ${S}; results published within 24 hours.`, "Equipment in use and visible at every official event; partner name on every results board and results page."],
  [`Train on the same system used in competition; personal ${C}s; split-time analysis per control for coaches during training camps for FORNAS IX.`, "Testimonials and documentation from the FORNAS overall champion delegation."],
  [`${C}s at special prices; loan of a training kit for each region; timing operator courses in every regional board.`, `A user base and new ${C} buyers from ${STAT.klub} clubs and ${STAT.atlet} athletes.`],
] : [
  ["计时设备成为联合会自有资产；单次赛事租赁成本下降；各地区统一计时标准与成绩格式，并与官网对接。", "获得省级官方使用案例、稳定的年度协议及使用报告。"],
  [`第二次预选赛、最终选拔、省级锦标赛及联合训练均使用${S}；成绩24小时内发布。`, "设备在每场官方活动中使用并展示；合作伙伴名称出现在每份成绩公告及成绩页面。"],
  [`使用与比赛相同的系统训练；个人${C}；集训期间为教练提供分段计时分析。`, "获得FORNAS总冠军代表队的推荐与影像资料。"],
  [`优惠价${C}；各地区可借用训练套装；每个市级分会开展计时操作员培训。`, `来自${STAT.klub}个俱乐部、${STAT.atlet}名运动员的用户群及新的${C}买家。`],
];
const WIN: Record<string, (lang: Lang) => string[][]> = {
  "sportident-indonesia": (l) => timingWin(l, "sistem SPORTident", "SI-Card"),
  huichang: (l) => timingWin(l, l === "zh" ? "灰常计时系统" : l === "id" ? "sistem Huichang" : "the Huichang system", "HC-Card"),
  oland: () => [
    ["One consistent visual identity for the federation; officials' apparel and design work provided; less time spent sourcing kit from different suppliers.", "Official apparel partner of the provincial body, with a predictable annual order."],
    ["Officials, course setters and volunteers dressed consistently at selections and championships; official event merchandise.", "Brand visible at every official event and on event merchandise."],
    [`Orienteering-specific race kits for ${STAT.fornas.atlet} athletes and ${STAT.fornas.ofisial} officials for training camps and FORNAS IX, suited to tropical heat.`, "The kit worn on the national stage by the defending overall champion."],
    [`Club teamwear at partner prices through consolidated orders across ${STAT.klub} clubs; a Jakarta collection whose sales support athlete development.`, "Repeat club orders and a new market in Indonesia, coordinated by a local partner."],
  ],
  coros: () => [
    ["Objective training data for selection decisions and for reports to KORMI; coaches manage the squad in one platform.", "A federation-level reference for data-driven coaching."],
    ["Prizes for category winners and post-race GPS route replays at selections and championships.", "Product presence and content at every official event."],
    [`Watches, heart-rate monitors and Training Hub plans for the ${STAT.fornas.atlet}-athlete squad; GPS route analysis after every camp and test race before FORNAS IX.`, "Athlete ambassadors and performance stories from a champion delegation."],
    ["Purchase programme for athletes and club members; coach education workshops open to club coaches.", `A new sport segment and buyers from ${STAT.klub} clubs and ${STAT.atlet} athletes.`],
  ],
  dji: () => [
    [`An in-house aerial mapping capability; more and newer maps beyond the current ${STAT.peta}; lower mapping costs.`, "A distinctive geospatial use case: sports cartography."],
    ["Aerial and point-of-view coverage of selections and championships; highlight videos that bring in new participants.", "Authentic content filmed on the partner's products at every event."],
    ["Point-of-view video reviewed with the map to improve route choice during training camps for FORNAS IX.", "Training and competition stories from the defending champion delegation."],
    ["Drone and photogrammetry training for club mappers; a purchase programme for clubs; joint content series about orienteering in Jakarta.", `Access to ${STAT.klub} clubs, schools, university clubs and outdoor communities.`],
  ],
  arei: () => [
    ["Perlengkapan pengurus dan panitia seragam; identitas organisasi yang profesional di setiap kegiatan.", "Mitra resmi tingkat provinsi dengan pesanan tahunan yang terencana."],
    ["Booth produk, hadiah, dan kegiatan bersama (fun orienteering, klinik peta dan kompas) di seleksi dan kejuaraan.", "Interaksi langsung dengan peserta dan pengunjung di setiap kegiatan."],
    [`Jaket, tas, dan perlengkapan TC serta keberangkatan bagi ${STAT.fornas.atlet} atlet dan ${STAT.fornas.ofisial} ofisial ke Sulawesi Tengah.`, "Merek tampil bersama kontingen juara umum di panggung nasional."],
    [`Potongan program anggota bagi ${STAT.atlet} atlet dan anggota ${STAT.klub} klub, yang sebagian besar sispala dan mapala; pengenalan orienteering ke sekolah.`, "Pasar inti Arei (pencinta alam muda) dijangkau langsung lewat klub."],
  ],
  eiger: () => [
    ["Perlengkapan pengurus dan panitia seragam; identitas organisasi yang profesional di setiap kegiatan.", "Mitra resmi tingkat provinsi dengan pesanan tahunan yang terencana."],
    ["Booth produk, hadiah, dan kegiatan bersama (fun orienteering, klinik peta dan kompas) di seleksi dan kejuaraan.", "Interaksi langsung dengan peserta dan pengunjung di setiap kegiatan."],
    [`Jaket, tas, dan perlengkapan TC serta keberangkatan bagi ${STAT.fornas.atlet} atlet dan ${STAT.fornas.ofisial} ofisial ke Sulawesi Tengah.`, "Merek tampil bersama kontingen juara umum di panggung nasional."],
    [`Potongan program anggota bagi ${STAT.atlet} atlet dan anggota ${STAT.klub} klub, yang sebagian besar sispala dan mapala; pengenalan orienteering ke sekolah.`, "Pasar inti EIGER (pencinta alam muda) dijangkau langsung lewat klub."],
  ],
  pinnacle: () => [
    ["Kalender kompetisi usia muda yang rutin dan terdukung; basis data atlet muda dan jejaring sekolah di setiap wilayah.", "Presenting partner satu-satunya rangkaian orienteering usia muda di Jakarta, dalam kemitraan jangka panjang."],
    [`4 seri wilayah dan Grand Final dengan race pack, hadiah, dan perlengkapan panitia; Grand Final Green-O di kawasan mangrove.`, "Nama Pinnacle melekat di setiap seri; booth dan sudut kopi di arena; pengambilan race pack di toko Jakarta."],
    [`Seri menjadi jalur pencarian bakat U16–U20 untuk regenerasi kontingen setelah FORNAS IX; atlet delegasi menjadi pelatih tamu di klinik sekolah.`, "Konten dan testimoni atlet juara umum FORNAS bersama peserta muda."],
    [`Kompetisi terjangkau bagi ${STAT.klub} klub, sekolah, sispala, dan keluarga; klinik peta dan kompas; potongan harga peserta.`, "Pasar pelajar dan keluarga Jakarta, selaras dengan program Back to School dan Aksi 1000 Mangrove."],
  ],
  speed: () => [
    ["Jersey dan polo pengurus serta panitia yang seragam; jasa desain tanpa biaya; satu pemasok untuk semua kebutuhan.", "Pesanan rutin dan terencana dari federasi tingkat provinsi."],
    ["Jersey peserta dalam race pack seleksi dan kejuaraan dengan harga mitra.", `Jersey bermerek dipakai puluhan hingga ratusan peserta per kegiatan (Pra Seleksi I: ${STAT.ps1.atlet} atlet).`],
    [`Jersey lomba khusus orienteering untuk ${STAT.fornas.atlet} atlet dan ${STAT.fornas.ofisial} ofisial pada TC dan FORNAS IX.`, "Produk diuji dan dipakai kontingen juara umum FORNAS."],
    [`Jersey klub harga mitra melalui pesanan gabungan ${STAT.klub} klub; koleksi kolaborasi dengan porsi untuk pembinaan atlet.`, "Lini produk orienteering yang dapat dipasarkan ke klub di seluruh Indonesia."],
  ],
};
const WIN_L = {
  id: { title: "Program Utama: Saling Menguntungkan", h: ["Penerima manfaat", "Program dan manfaat", "Nilai bagi mitra"],
    intro: "Program utama disusun agar setiap pihak di ekosistem orienteering Jakarta memperoleh manfaat nyata, dan setiap manfaat itu kembali sebagai nilai bagi mitra. Empat penerima manfaat utama adalah pengurus, kegiatan, atlet delegasi DKI Jakarta, dan para penggiat orienteering di Jakarta.",
    foot: "Prinsip: tidak ada kewajiban sepihak. Setiap dukungan dibalas dengan pemakaian nyata, eksposur, data, dan laporan yang terukur." },
  en: { title: "Main Programme: Shared Benefits", h: ["Beneficiary", "Programme and benefit", "Value for the partner"],
    intro: "The main programme is designed so that every part of Jakarta's orienteering ecosystem gains something real, and every benefit returns as value for the partner. The four main beneficiaries are the board, our events, the DKI Jakarta delegation athletes and Jakarta's orienteering community.",
    foot: "Principle: no one-sided obligations. Every form of support is returned through real use, exposure, data and measurable reporting." },
  zh: { title: "核心项目：互利共赢", h: ["受益方", "项目与收益", "合作伙伴价值"],
    intro: "核心项目的设计让雅加达定向运动生态中的每一方都获得切实收益，而每项收益都转化为合作伙伴的价值。四个主要受益方为：理事会、赛事、雅加达代表队运动员以及雅加达定向运动群体。",
    foot: "原则：没有单方面的义务。每项支持都以实际使用、品牌曝光、数据和可衡量的报告作为回报。" },
} as const;
function winSection(lang: Lang, key: string): [string, string] {
  const L = WIN_L[lang], rows: WinRow[] = WIN[key](lang).map((r, i) => [WHO[lang][i], r[0], r[1]]);
  return [L.title, `<p>${L.intro}</p><table class="grid win"><tr><th style="width:24%">${L.h[0]}</th><th>${L.h[1]}</th><th style="width:30%">${L.h[2]}</th></tr>
    ${rows.map(([a, b, c]) => `<tr><td><b>${a}</b></td><td>${b}</td><td>${c}</td></tr>`).join("")}</table>${NOTE(L.foot)}`];
}

/** Susun ulang bagian: Tentang (terbaru) → Data & Agenda → Latar → Tujuan → Program Utama → Usulan → Dukungan → sisanya. */
function assemble(lang: Lang, key: string, xs: string[][]): [string, string][] {
  const t = (r: string[]): [string, string] => [r[0], r[1]];
  const [, bg, goal, forms, ...rest] = xs;
  const list: [string, string][] = [aboutSection(lang), dataSection(lang), t(bg), t(goal), winSection(lang, key), t(forms), supportSection(lang, key), ...rest.map(t)];
  const n = list.findIndex(([h]) => h === SUP_L[lang].title) + 1;
  return list.map(([h, b]) => [h, b.replace(/(Bagian|Section) 5\)/g, `$1 ${n})`)]);
}

/* =================== Bentuk dukungan: hibah / bersyarat / pembelian (per mitra) =================== */
type Sup = { hibah: string[]; syarat: string[]; beli: string[]; pendukung: string; spot: string };
const SUP_L = {
  id: { title: "Bentuk Dukungan yang Diharapkan", intro: "Kerja sama ini kami harapkan terutama dalam bentuk <b>dukungan</b>, bukan semata pembelian dengan potongan harga. Dukungan disusun dalam tiga lapis berikut; jumlah yang tercantum merupakan usulan awal untuk dibahas bersama.",
    kind: "Jenis", det: "Rincian usulan per tahun", a: "A. Hibah", aS: "menjadi aset FONI DKI Jakarta, sebagai imbal hak eksposur", b: "B. Dukungan bersyarat", bS: "pinjam pakai, hibah bertahap, atau bagi hasil", c: "C. Pembelian harga khusus", cS: "hanya untuk kebutuhan di luar paket A dan B",
    tier: "Jenjang kemitraan", tN: "Jenjang", tD: "Dukungan", tE: "Hak eksposur", main: "Mitra Utama", mainD: "Paket A + B + C", sec: "Mitra Pendukung",
    mainE: (spot: string) => `Gelar mitra resmi pada kategorinya; logo utama pada ${spot}, backdrop kejuaraan, situs resmi, dan media sosial`, secE: "Logo pada materi kejuaraan dan halaman mitra di situs resmi",
    gov: "<b>Tata kelola:</b> setiap barang hibah diserahkan dengan Berita Acara Serah Terima (BAST), dicatat sebagai aset FONI DKI Jakarta, dan hanya digunakan untuk kegiatan organisasi (tidak diperjualbelikan). FONI DKI Jakarta menyampaikan laporan tahunan penggunaan dan eksposur kepada mitra. Rincian akhir dituangkan dalam PKS tahunan." },
  en: { title: "Proposed Support Package", intro: "We seek this partnership primarily as <b>support</b>, not only as discounted purchasing. The support is structured in the three layers below; the quantities are an initial proposal for discussion.",
    kind: "Type", det: "Proposed details (per year)", a: "A. In-kind grant", aS: "becomes an asset of FONI DKI Jakarta, in return for exposure rights", b: "B. Conditional support", bS: "loan for use, phased grants or revenue share", c: "C. Partner-price purchases", cS: "only for needs beyond packages A and B",
    tier: "Partnership tiers", tN: "Tier", tD: "Support", tE: "Exposure rights", main: "Principal Partner", mainD: "Packages A + B + C", sec: "Supporting Partner",
    mainE: (spot: string) => `Official partner title in its category; primary logo on ${spot}, championship backdrops, the official website and social media`, secE: "Logo on championship materials and the website partner section",
    gov: "<b>Governance:</b> every granted item is handed over with a signed handover record (BAST), recorded as an asset of FONI DKI Jakarta and used only for the federation's activities (never resold). FONI DKI Jakarta provides the partner with an annual usage and exposure report. Final details are set in the annual agreement." },
  zh: { title: "期望的支持方式", intro: "我们希望本次合作以<b>支持</b>为主，而不仅是折扣采购。支持分为以下三个层次；所列数量为初步建议，可共同商议。",
    kind: "类型", det: "建议内容（每年）", a: "A. 实物捐赠", aS: "作为 FONI 雅加达的资产，以换取曝光权益", b: "B. 有条件支持", bS: "借用、分阶段捐赠", c: "C. 合作价采购", cS: "仅用于 A、B 以外的需求",
    tier: "合作级别", tN: "级别", tD: "支持内容", tE: "曝光权益", main: "主要合作伙伴", mainD: "A + B + C", sec: "支持合作伙伴",
    mainE: (spot: string) => `所属类别的官方合作伙伴称号；主要标志展示于${spot}、赛事背景板、官方网站及社交媒体`, secE: "标志展示于赛事物料及官网合作伙伴页面",
    gov: "<b>管理：</b>所有捐赠物品均签署交接记录（BAST），登记为 FONI 雅加达资产，仅用于组织活动（不得转售）。FONI 雅加达每年向合作伙伴提交使用及曝光报告。最终细节以年度协议为准。" },
} as const;

const timingSup = (lang: Lang, C: string): Sup => lang === "id" ? {
  hibah: ["1 paket inti: 30 control station, 2 start, 2 finish, 2 clear/check, dan 2 master/download station beserta lisensi software", `100 ${C} untuk kontingen dan pinjaman peserta`, "Pelatihan dan sertifikasi operator 1 kali per tahun tanpa biaya", "Teknisi di lokasi tanpa biaya pada 2 kejuaraan besar per tahun"],
  syarat: ["Pinjam pakai 30 control station tambahan tanpa biaya sewa untuk kejuaraan besar", "Hibah bertahap: tambahan 20 control station pada tahun ke-2 dan ke-3 bila indikator keberhasilan tahun sebelumnya tercapai", "Penggantian unit rusak dalam masa garansi tanpa biaya"],
  beli: [`${C} pribadi atlet dengan potongan minimal 25%`, "Unit tambahan, suku cadang, dan aksesori dengan harga federasi"],
  pendukung: "Potongan harga minimal 30%, pinjam pakai paket inti per kejuaraan, dan pelatihan operator tanpa biaya", spot: "peta lomba dan papan hasil" }
  : lang === "en" ? {
  hibah: ["1 core package: 30 control stations, 2 start, 2 finish, 2 clear/check and 2 master/download stations with software licence", `100 ${C}s for the provincial team and for rental to participants`, "Operator training and certification once a year at no cost", "On-site technician at no cost at 2 major championships per year", "Shipping and import duties for granted items borne by the partner (DDP)"],
  syarat: ["Loan of 30 additional control stations without rental fee for major championships", "Phased grant: 20 additional control stations in years 2 and 3 when the previous year's success indicators are met", "Replacement of faulty units within warranty at no cost"],
  beli: [`Personal ${C}s for athletes at a discount of at least 25%`, "Additional units, spare parts and accessories at federation pricing"],
  pendukung: "A discount of at least 30%, loan of the core package per championship and free operator training", spot: "race maps and results boards" }
  : {
  hibah: ["1 套核心设备：30 个检查点站、2 个起点站、2 个终点站、2 个清除/检查站及 2 个主站/读卡站，含软件授权", `100 张 ${C}，供省队使用及租借给参赛者`, "每年 1 次免费操作员培训与认证", "每年 2 场大型锦标赛免费派驻现场技术人员", "捐赠物品的运费及进口关税由合作伙伴承担（DDP）"],
  syarat: ["大型锦标赛期间免租金借用 30 个额外检查点站", "分阶段捐赠：若上一年度成效指标达成，第 2、3 年各追加 20 个检查点站", "保修期内故障设备免费更换"],
  beli: [`运动员个人 ${C} 至少享受 25% 折扣`, "额外设备、备件及配件按联合会价格采购"],
  pendukung: "至少 30% 折扣、每场锦标赛借用核心设备套装及免费操作员培训", spot: "比赛地图及成绩公告板" };

const SUPPORT: Record<string, (lang: Lang) => Sup> = {
  "sportident-indonesia": (l) => timingSup(l, "SI-Card"),
  huichang: (l) => timingSup(l, "HC-Card"),
  oland: () => ({
    hibah: ["30 race kits for the delegation: 20 athletes, 5 officials and 5 reserves (O-shirt, O-pants or shorts, gaiters)", "30 team jackets (year 1, then replaced every 2 years)", "40 officials' shirts or vests for provincial championships", "Design work at no cost; shipping and import duties for granted items borne by the partner (DDP)"],
    syarat: ["A 10% share of Jakarta collection sales for athlete development", "Phased grant: 20 additional race kits in years 2 and 3 when success indicators are met", "Merchandise for 1 provincial championship per year on consignment"],
    beli: ["Club teamwear at a discount of at least 25% through consolidated orders", "Additional kits and merchandise at federation pricing"],
    pendukung: "A discount of at least 30% plus 10 granted race kits per year", spot: "the provincial team kit (chest)" }),
  coros: () => ({
    hibah: ["12 GPS watches (8 priority athletes of the 20-athlete delegation and 4 coaches)", "12 heart-rate monitors", "Training Hub coach access and onboarding", "2 online coach education workshops per year", "Shipping and import duties for granted items borne by the partner (DDP)"],
    syarat: ["Loan of 10 additional watches for training camps", "Phased grant: 8 additional watches in year 2 when success indicators are met", "Prizes for category winners at 2 provincial championships per year"],
    beli: ["Watches and accessories for athletes, coaches and club members at a discount of at least 20%"],
    pendukung: "A discount of at least 30%, loan of watches for training camps and free coach workshops", spot: "team apparel" }),
  dji: () => ({
    hibah: ["1 RTK-capable enterprise mapping drone with spare batteries", "1 DJI Terra licence (renewed annually)", "Drone and photogrammetry training for 2 pilots/mappers", "Media kit: 2 action cameras, 1 360° camera, 1 pocket gimbal camera and 1 wireless microphone set", "Delivered through DJI's authorised dealer in Indonesia"],
    syarat: ["If a grant is not possible: loan of the mapping drone and DJI Terra licence for mapping projects", "Loan of a drone for aerial coverage at provincial championships", "Phased grant: further media equipment in year 2 when success indicators are met"],
    beli: ["Equipment for member clubs and mappers at a discount of at least 15% through authorised dealers"],
    pendukung: "Loan of the mapping kit, the media kit as a grant and free pilot training", spot: "map credits and video content" }),
  arei: () => ({
    hibah: ["30 jaket, 30 kaos, dan 30 topi kontingen (20 atlet, 5 ofisial, 5 cadangan)", "10 tas kontingen", "40 kaos atau rompi panitia kejuaraan provinsi", "Perlengkapan pemetaan: 4 carrier/daypack, 4 rainwear, 2 tenda, dan 6 lampu kepala"],
    syarat: ["Porsi 10% penjualan merchandise kolaborasi untuk pembinaan atlet", "Hadiah dan perlengkapan pada kegiatan bersama", "Hibah bertahap: tambahan perlengkapan pada tahun ke-2 dan ke-3 bila indikator keberhasilan tercapai"],
    beli: ["Potongan program anggota minimal 15% di toko dan situs Arei", "Pesanan tambahan melalui corporate order dengan harga khusus"],
    pendukung: "Potongan harga minimal 30% dan hibah 15 jaket kontingen per tahun", spot: "jaket kontingen" }),
  eiger: () => ({
    hibah: ["30 jaket, 30 kaos, dan 30 topi kontingen (20 atlet, 5 ofisial, 5 cadangan)", "10 tas kontingen", "40 kaos atau rompi panitia kejuaraan provinsi", "Perlengkapan pemetaan: 4 carrier/daypack, 4 rainwear, 2 tenda, dan 6 lampu kepala"],
    syarat: ["Porsi 10% penjualan merchandise kolaborasi untuk pembinaan atlet", "Hadiah dan perlengkapan pada kegiatan bersama", "Hibah bertahap: tambahan perlengkapan pada tahun ke-2 dan ke-3 bila indikator keberhasilan tercapai"],
    beli: ["Potongan program anggota minimal 15% di toko dan situs EIGER", "Pesanan tambahan melalui corporate order dengan harga khusus"],
    pendukung: "Potongan harga minimal 30% dan hibah 15 jaket kontingen per tahun", spot: "jaket kontingen" }),
  pinnacle: () => ({
    hibah: ["Kaos peserta untuk 5 seri Tahap I (target sekitar 150 per seri)", "Hadiah produk untuk juara 1–3 setiap kelas di setiap seri", "Hadiah Juara Umum per kelas, sekolah terbaik, dan klub terbaik pada Grand Final", "30 kaos atau rompi dan 30 topi panitia"],
    syarat: ["Kontribusi biaya operasional per seri (izin lokasi, peta, pencatatan waktu, medis); nilai disepakati dalam PKS", "Bibit mangrove dan perlengkapan aksi tanam pada Grand Final", "Penambahan seri pada Tahap II bila indikator Tahap I tercapai"],
    beli: ["Potongan harga bagi peserta, klub, dan sekolah di toko dan situs Pinnacle", "Kebutuhan tambahan melalui corporate order"],
    pendukung: "Hadiah produk untuk podium setiap seri dan potongan harga peserta", spot: "nama rangkaian, kaos peserta, dan backdrop podium" }),
  speed: () => ({
    hibah: ["30 set jersey lomba kontingen untuk 20 atlet, 5 ofisial, dan 5 cadangan (jersey, celana lomba, baselayer)", "40 jersey atau polo pengurus dan panitia", "150 jersey peserta untuk 1 kejuaraan provinsi per tahun", "Jasa desain tanpa biaya"],
    syarat: ["Porsi 10% penjualan koleksi kolaborasi untuk pembinaan atlet", "Hibah bertahap: tambahan 20 set jersey pada tahun ke-2 dan ke-3 bila indikator keberhasilan tercapai", "Prototipe lini produk orienteering untuk uji coba atlet tanpa biaya"],
    beli: ["Jersey klub dengan potongan minimal 25% melalui pesanan gabungan", "Jersey peserta untuk kejuaraan lainnya dengan harga grosir mitra"],
    pendukung: "Potongan harga minimal 30% dan hibah 15 set jersey lomba per tahun", spot: "jersey kontingen (dada)" }),
};

function supportSection(lang: Lang, key: string): [string, string] {
  const L = SUP_L[lang], S = SUPPORT[key](lang);
  const ul = (xs: string[]) => `<ul>${xs.map((x) => `<li>${x}</li>`).join("")}</ul>`;
  return [L.title, `<p>${L.intro}</p>
    <table class="grid"><tr><th style="width:30%">${L.kind}</th><th>${L.det}</th></tr>
      <tr><td><b>${L.a}</b><br/><span style="font-size:8.5pt;color:#64748b">${L.aS}</span></td><td>${ul(S.hibah)}</td></tr>
      <tr><td><b>${L.b}</b><br/><span style="font-size:8.5pt;color:#64748b">${L.bS}</span></td><td>${ul(S.syarat)}</td></tr>
      <tr><td><b>${L.c}</b><br/><span style="font-size:8.5pt;color:#64748b">${L.cS}</span></td><td>${ul(S.beli)}</td></tr></table>
    <p style="margin-top:3mm;break-after:avoid"><b>${L.tier}</b></p>
    <table class="grid"><tr><th style="width:22%">${L.tN}</th><th>${L.tD}</th><th>${L.tE}</th></tr>
      <tr><td><b>${L.main}</b></td><td>${L.mainD}</td><td>${L.mainE(S.spot)}</td></tr>
      <tr><td><b>${L.sec}</b></td><td>${S.pendukung}</td><td>${L.secE}</td></tr></table>
    <p style="font-size:9.5pt;color:#475569">${L.gov}</p>`];
}

/* =================== Sampul depan & belakang bergaya sport adventure (ilustrasi orienteering orisinal) =================== */
const ISOM = { open: "#FFC65C", rough: "#FFE3A3", green1: "#D4F2C9", green2: "#9FDB93", brown: "#C9641E", water: "#8FD3F2", waterEdge: "#1F8FD0", black: "#1B1B1B", course: "#C21F8B" };
const ORANGE = "#FAAE47", NAVY = "#080859";
/** Gumpalan organik deterministik (area peta: lapangan terbuka, vegetasi, air). */
function blob(cx: number, cy: number, rx: number, ry: number, seed: number) {
  const pts = Array.from({ length: 14 }, (_, i) => {
    const a = (i / 14) * Math.PI * 2, k = 1 + 0.18 * Math.sin(a * 3 + seed) + 0.1 * Math.cos(a * 5 + seed * 1.7);
    return [cx + Math.cos(a) * rx * k, cy + Math.sin(a) * ry * k];
  });
  const m = (p: number[], q: number[]) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], n = pts.length, s = m(pts[n - 1], pts[0]);
  return `M${s[0].toFixed(0)} ${s[1].toFixed(0)}` + pts.map((p, i) => { const e = m(p, pts[(i + 1) % n]); return `Q${p[0].toFixed(0)} ${p[1].toFixed(0)} ${e[0].toFixed(0)} ${e[1].toFixed(0)}`; }).join("") + "Z";
}
const topoG = (w: number, h: number, peaks: TopoPeak[], stroke: string, op: number, idxStroke = stroke, idxOp = op) =>
  `<g fill="none" stroke-linejoin="round">${topoLines(w, h, peaks).map((l) => `<path d="${l.d}" stroke="${l.index ? idxStroke : stroke}" stroke-opacity="${l.index ? idxOp : op}" stroke-width="${l.index ? 3.2 : 1.6}"/>`).join("")}</g>`;

/** Potongan peta orienteering (warna ISOM) dengan lintasan lomba, ukuran lokal 1250×1200. */
function mapCard() {
  const W = 1250, H = 1200, r = 46;
  const C: [number, number][] = [[230, 960], [430, 700], [770, 830], [990, 470], [640, 250], [300, 330]];
  const legs = C.slice(0, -1).map((a, i) => {
    const b = C[i + 1], dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy), ux = dx / L, uy = dy / L;
    const sa = i === 0 ? 52 : r + 6, sb = i === C.length - 2 ? r + 22 : r + 6;
    return `<line x1="${a[0] + ux * sa}" y1="${a[1] + uy * sa}" x2="${b[0] - ux * sb}" y2="${b[1] - uy * sb}"/>`;
  }).join("");
  const [s, ...rest] = C, fin = rest.pop()!;
  const tri = [0, 1, 2].map((k) => { const a = -Math.PI / 2 + (k * 2 * Math.PI) / 3 + 0.5; return `${s[0] + Math.cos(a) * 58},${s[1] + Math.sin(a) * 58}`; }).join(" ");
  const nums: [number, number][] = [[-70, -55], [55, 70], [60, -55], [-75, -40]];
  return `<rect width="${W}" height="${H}" fill="#fff"/>
    <path d="${blob(330, 520, 250, 170, 1)}" fill="${ISOM.open}"/><path d="${blob(1020, 1000, 210, 140, 4)}" fill="${ISOM.rough}"/>
    <path d="${blob(820, 330, 260, 150, 2)}" fill="${ISOM.green1}"/><path d="${blob(560, 1040, 190, 120, 6)}" fill="${ISOM.green2}"/><path d="${blob(1120, 680, 120, 200, 8)}" fill="${ISOM.green1}"/>
    <path d="${blob(620, 560, 120, 80, 3)}" fill="${ISOM.water}" stroke="${ISOM.waterEdge}" stroke-width="5"/>
    ${topoG(W, H, [{ x: 900, y: 520, r: 430, rings: 9, seed: 3 }, { x: 260, y: 900, r: 300, rings: 6, seed: 7 }], ISOM.brown, 0.95)}
    <g fill="none" stroke="${ISOM.black}" stroke-linecap="round"><path d="M-20 760 C 220 700 360 880 560 820 S 900 620 1270 700" stroke-width="7" stroke-dasharray="34 14"/><path d="M380 -20 C 420 200 300 360 460 520 S 520 900 420 1220" stroke-width="5" stroke-dasharray="20 12"/><path d="M820 1220 C 860 1000 1000 900 1270 880" stroke-width="10"/></g>
    <g stroke="#1F5FBF" stroke-width="3" stroke-opacity=".55">${[150, 450, 750, 1050].map((x) => `<line x1="${x}" y1="0" x2="${x + 60}" y2="${H}"/>`).join("")}</g>
    <g fill="none" stroke="${ISOM.course}" stroke-width="8" stroke-linecap="round">${legs}<polygon points="${tri}"/>${rest.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="${r}"/>`).join("")}<circle cx="${fin[0]}" cy="${fin[1]}" r="${r - 10}"/><circle cx="${fin[0]}" cy="${fin[1]}" r="${r + 16}"/></g>
    <g fill="${ISOM.course}" font-family="Helvetica Neue,Arial" font-weight="700" font-size="56" text-anchor="middle">${rest.map(([x, y], i) => `<text x="${x + nums[i][0]}" y="${y + nums[i][1] + 18}">${i + 1}</text>`).join("")}</g>`;
}
/** Bendera kontrol orienteering (prisma oranye-putih) pada tiang, dengan unit punch. */
function controlFlag(x: number, y: number, s: number) {
  const face = (ox: number, sk: number, w: number, dark: boolean) => {
    const P = (u: number, v: number) => `${ox + u * w},${v * s + sk * u}`;
    return `<polygon points="${P(0, 0)} ${P(1, 0)} ${P(0, 1)}" fill="${dark ? "#d9dde3" : "#fff"}"/><polygon points="${P(1, 0)} ${P(1, 1)} ${P(0, 1)}" fill="${dark ? "#d9822b" : "#F28C1E"}"/>`;
  };
  return `<g transform="translate(${x} ${y})">
    <rect x="${-s * 0.06}" y="${-s * 0.25}" width="${s * 0.05}" height="${s * 2.3}" rx="${s * 0.02}" fill="#c3c9d2"/>
    <g transform="translate(${s * 0.02} 0)">${face(0, 0.1 * s, s * 0.82, false)}${face(s * 0.82, -0.1 * s, s * 0.42, true)}</g>
    <rect x="${-s * 0.2}" y="${s * 1.38}" width="${s * 0.32}" height="${s * 0.42}" rx="${s * 0.04}" fill="#20242c"/><rect x="${-s * 0.2}" y="${s * 1.38}" width="${s * 0.32}" height="${s * 0.1}" rx="${s * 0.03}" fill="${ORANGE}"/><circle cx="${-s * 0.04}" cy="${s * 1.64}" r="${s * 0.07}" fill="#3a404c" stroke="#8a93a3" stroke-width="${s * 0.015}"/>
  </g>`;
}
/** Kompas baseplate. */
function compass(x: number, y: number, rot: number) {
  return `<g transform="translate(${x} ${y}) rotate(${rot})">
    <rect x="-150" y="-330" width="300" height="660" rx="34" fill="#fff" fill-opacity=".38" stroke="#fff" stroke-opacity=".9" stroke-width="4"/>
    ${Array.from({ length: 18 }, (_, i) => `<line x1="-150" y1="${-300 + i * 30}" x2="${i % 5 === 0 ? -112 : -128}" y2="${-300 + i * 30}" stroke="#111" stroke-width="3"/>`).join("")}
    <path d="M0 -320 L22 -250 L-22 -250 Z" fill="#E53935"/><line x1="0" y1="-250" x2="0" y2="-150" stroke="#E53935" stroke-width="6"/>
    <circle cx="0" cy="80" r="122" fill="#fff" fill-opacity=".55" stroke="#20242c" stroke-width="10"/>
    <g transform="rotate(${-rot - 8} 0 80)"><path d="M0 -20 L18 80 L0 70 L-18 80 Z" fill="#E53935"/><path d="M0 180 L18 80 L0 90 L-18 80 Z" fill="#fff" stroke="#20242c" stroke-width="3"/></g>
    <circle cx="0" cy="80" r="9" fill="#20242c"/>
  </g>`;
}
const slashes = (x: number, y: number, n: number, w: number, h: number, gap: number, op = 1) =>
  Array.from({ length: n }, (_, i) => `<polygon points="${x + i * (w + gap)},${y + h} ${x + i * (w + gap) + h * 0.6},${y} ${x + i * (w + gap) + h * 0.6 + w},${y} ${x + i * (w + gap) + w},${y + h}" fill="${ORANGE}" fill-opacity="${op}"/>`).join("");
const bgSvg = (seed: number, inner: string) => `<svg class="art" viewBox="0 0 2100 2970" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg">
  <defs><linearGradient id="g${seed}" x1="0" y1="0" x2=".35" y2="1"><stop offset="0" stop-color="#0b1a4a"/><stop offset=".55" stop-color="${NAVY}"/><stop offset="1" stop-color="#03042a"/></linearGradient></defs>
  <rect width="2100" height="2970" fill="url(#g${seed})"/>
  ${topoG(2100, 2970, [{ x: 1550, y: 900 + seed * 40, r: 1150, rings: 16, seed: 5 + seed }, { x: 380, y: 2350, r: 820, rings: 10, seed: 9 + seed }], "#ffffff", 0.06, ORANGE, 0.16)}
  <g stroke="#7ea6ff" stroke-opacity=".07" stroke-width="3">${Array.from({ length: 8 }, (_, i) => `<line x1="${120 + i * 280}" y1="0" x2="${120 + i * 280 + 160}" y2="2970"/>`).join("")}</g>
  ${inner}</svg>`;

const ADV_CSS = `@page { size: A4; margin: 0; } html, body { margin: 0; }
  .adv { width: 210mm; height: 297mm; position: relative; overflow: hidden; color: #fff; font-family: "Avenir Next","Helvetica Neue",Arial,sans-serif; }
  .adv .art { position: absolute; inset: 0; width: 100%; height: 100%; }
  .adv .head { position: absolute; left: 20mm; right: 20mm; top: 18mm; }
  .adv .logo { background: #fff; border-radius: 3mm; padding: 3mm 4.5mm; width: 52mm; } .adv .logo img { width: 100%; display: block; }
  .adv .eyebrow { margin-top: 13mm; font-family: "DIN Condensed","Avenir Next Condensed",sans-serif; font-size: 15pt; letter-spacing: 3pt; color: ${ORANGE}; text-transform: uppercase; }
  .adv h1 { font-family: "DIN Condensed","Avenir Next Condensed",sans-serif; font-weight: 700; font-size: 60pt; line-height: .9; margin: 3mm 0 0; text-transform: uppercase; letter-spacing: .5pt; }
  .adv h1 em { font-style: normal; color: ${ORANGE}; }
  .adv .x { margin-top: 5mm; font-size: 12.5pt; font-weight: 600; color: rgba(255,255,255,.85); } .adv .x b { color: #fff; }
  .adv .to { position: absolute; left: 20mm; bottom: 31mm; } .adv .to .k { font-size: 8.5pt; letter-spacing: 2.5pt; text-transform: uppercase; color: rgba(255,255,255,.6); }
  .adv .to .v { font-family: "DIN Condensed",sans-serif; font-size: 30pt; line-height: 1; margin-top: 1.5mm; text-transform: uppercase; }
  .adv .foot { position: absolute; left: 20mm; right: 20mm; bottom: 12mm; display: flex; justify-content: space-between; font-size: 8.5pt; color: rgba(255,255,255,.7); border-top: 1px solid rgba(255,255,255,.25); padding-top: 3mm; }
  .adv .tag { position: absolute; right: 20mm; bottom: 31mm; text-align: right; font-family: "DIN Condensed",sans-serif; font-size: 13pt; letter-spacing: 2pt; color: ${ORANGE}; text-transform: uppercase; line-height: 1.25; }
  .back .mid { position: absolute; left: 20mm; right: 20mm; top: 64mm; }
  .back h2 { font-family: "DIN Condensed",sans-serif; font-size: 54pt; line-height: .92; margin: 0; text-transform: uppercase; } .back h2 em { font-style: normal; color: ${ORANGE}; }
  .back p.lead { font-size: 11.5pt; line-height: 1.55; color: rgba(255,255,255,.85); max-width: 128mm; margin: 6mm 0 0; }
  .back .stats { display: grid; grid-template-columns: repeat(4, 1fr); gap: 3mm; margin-top: 10mm; }
  .back .stats div { border-left: 3px solid ${ORANGE}; padding: 1mm 0 1mm 3.5mm; } .back .stats b { display: block; font-family: "DIN Condensed",sans-serif; font-size: 30pt; line-height: 1; } .back .stats span { font-size: 8.5pt; color: rgba(255,255,255,.7); }
  .back .legend { margin-top: 11mm; display: flex; gap: 8mm; font-size: 9pt; color: rgba(255,255,255,.8); align-items: center; } .back .legend svg { width: 7mm; height: 7mm; vertical-align: middle; margin-right: 2mm; }
  .back .contact { position: absolute; left: 20mm; right: 20mm; bottom: 14mm; display: flex; gap: 7mm; align-items: flex-end; }
  .back .contact .logo { flex: none; width: 46mm; } .back .contact .info { font-size: 9pt; line-height: 1.6; color: rgba(255,255,255,.85); } .back .contact .info b { color: #fff; font-size: 10.5pt; }`;

/** Foto kegiatan (folder gitignored) dipotong sesuai rasio bidang, disematkan sebagai data URI. */
const PHOTO_DIR = "assets/promo/rekap-praseleksi/foto/src";
/** Gaya kartun agar wajah tidak dikenali: area wajah dihaluskan kuat, lalu median + posterize + garis tinta Sobel. faces = [x, y, r] dalam piksel sumber. */
async function faceSmooth(path: string, faces: [number, number, number][]) {
  let base = await sharp(path).rotate().toBuffer();
  for (const [fx, fy, r] of faces) {
    const m = await sharp(base).metadata(), L = Math.max(0, Math.round(fx - r)), T = Math.max(0, Math.round(fy - r)), S = Math.min(Math.round(r * 2), m.width! - L, m.height! - T);
    const patch = await sharp(base).extract({ left: L, top: T, width: S, height: S }).blur(r / 5).toBuffer();
    const mask = Buffer.from(`<svg width="${S}" height="${S}"><defs><radialGradient id="g"><stop offset=".6" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient></defs><ellipse cx="${S / 2}" cy="${S / 2}" rx="${S / 2}" ry="${S / 2}" fill="url(#g)"/></svg>`);
    const soft = await sharp(patch).ensureAlpha().composite([{ input: mask, blend: "dest-in" }]).png().toBuffer();
    base = await sharp(base).composite([{ input: soft, left: L, top: T }]).toBuffer();
  }
  return base;
}
async function cartoon(base: Buffer) {
  let flat = await sharp(base).median(11).median(11).blur(1.2).toBuffer();
  flat = await sharp(await sharp(flat).png({ palette: true, colors: 12, dither: 0 }).toBuffer()).modulate({ saturation: 1.25, brightness: 1.04 }).removeAlpha().toBuffer();
  const g = await sharp(base).median(7).greyscale().blur(1.4).raw().toBuffer({ resolveWithObject: true });
  const { width, height } = g.info, d = g.data, e = Buffer.alloc(width * height, 255);
  for (let y = 1; y < height - 1; y++) for (let x = 1; x < width - 1; x++) {
    const i = y * width + x, P = (dx: number, dy: number) => d[i + dy * width + dx];
    const gx = -P(-1, -1) - 2 * P(-1, 0) - P(-1, 1) + P(1, -1) + 2 * P(1, 0) + P(1, 1), gy = -P(-1, -1) - 2 * P(0, -1) - P(1, -1) + P(-1, 1) + 2 * P(0, 1) + P(1, 1);
    const mag = Math.hypot(gx, gy); e[i] = mag > 70 ? 40 : mag > 45 ? 140 : 255;
  }
  const edges = await sharp(e, { raw: { width, height, channels: 1 } }).blur(0.6).toColourspace("srgb").png().toBuffer();
  return sharp(flat).composite([{ input: edges, blend: "multiply" }]).jpeg({ quality: 92 }).toBuffer();
}
/** Masker piksel oranye (bendera kontrol) agar tetap berwarna pada gaya monokrom. */
let FLAG_BOX: [number, number, number, number] = [0, 0, 1e9, 1e9];
async function orangeMask(base: Buffer) {
  const { data, info } = await sharp(base).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const m = Buffer.alloc(info.width * info.height);
  for (let i = 0; i < m.length; i++) { const x = i % info.width, y = Math.floor(i / info.width); if (x < FLAG_BOX[0] || y < FLAG_BOX[1] || x > FLAG_BOX[2] || y > FLAG_BOX[3]) continue; const r = data[i * 3], g = data[i * 3 + 1], b = data[i * 3 + 2]; m[i] = r > 170 && r - g > 55 && r - b > 100 && g > 40 ? 255 : 0; }
  return { m: await sharp(m, { raw: { width: info.width, height: info.height, channels: 1 } }).median(5).blur(1.5).extractChannel(0).raw().toBuffer(), w: info.width, h: info.height };
}
const hex = (c: string) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
/** Peta gradasi (gelap → terang) dengan bendera oranye dipertahankan. */
async function duotone(base: Buffer, stops: string[]) {
  const { data, info } = await sharp(base).greyscale().normalise().linear(1.15, -12).raw().toBuffer({ resolveWithObject: true });
  const O = await orangeMask(base), C = stops.map(hex), out = Buffer.alloc(info.width * info.height * 3), OR = hex("#F28C1E");
  for (let i = 0; i < data.length; i++) {
    const t = (data[i] / 255) * (C.length - 1), k = Math.min(Math.floor(t), C.length - 2), f = t - k, a = O.m[i] / 255;
    for (let c = 0; c < 3; c++) out[i * 3 + c] = Math.round((C[k][c] * (1 - f) + C[k + 1][c] * f) * (1 - a) + OR[c] * a);
  }
  return sharp(out, { raw: { width: info.width, height: info.height, channels: 3 } }).jpeg({ quality: 92 }).toBuffer();
}
/** Raster halftone (titik navy di kertas krem; titik oranye untuk bendera). */
async function halftone(base: Buffer) {
  const cell = 13, { data, info } = await sharp(base).greyscale().normalise().blur(1).raw().toBuffer({ resolveWithObject: true });
  const O = await orangeMask(base), W = info.width, H = info.height; let dots = "";
  for (let y = cell / 2, row = 0; y < H; y += cell * 0.866, row++) for (let x = (row % 2 ? cell / 2 : 0) + cell / 4; x < W; x += cell) {
    const i = Math.min(H - 1, Math.round(y)) * W + Math.min(W - 1, Math.round(x)), dark = 1 - data[i] / 255, r = (cell * 0.62) * Math.sqrt(dark);
    if (r > 0.6) dots += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r.toFixed(2)}"${O.m[i] > 120 ? ` fill="#F28C1E"` : ""}/>`;
    else if (O.m[i] > 120) dots += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${(cell * 0.45).toFixed(2)}" fill="#F28C1E"/>`;
  }
  return sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><rect width="100%" height="100%" fill="#F4EEE3"/><g fill="${NAVY}">${dots}</g></svg>`)).jpeg({ quality: 92 }).toBuffer();
}
/** Sketsa pensil (color dodge) di kertas putih; bendera tetap oranye. */
async function sketch(base: Buffer) {
  const g = await sharp(base).greyscale().raw().toBuffer({ resolveWithObject: true });
  const inv = await sharp(Buffer.from(g.data.map((v) => 255 - v)), { raw: { width: g.info.width, height: g.info.height, channels: 1 } }).blur(9).extractChannel(0).raw().toBuffer();
  const O = await orangeMask(base), n = g.data.length, out = Buffer.alloc(n * 3), OR = hex("#F28C1E"), INK = hex("#1B2160");
  for (let i = 0; i < n; i++) {
    let v = inv[i] >= 255 ? 255 : Math.min(255, (g.data[i] * 255) / (255 - inv[i])); v = Math.pow(v / 255, 2.2);
    const a = O.m[i] / 255;
    for (let c = 0; c < 3; c++) out[i * 3 + c] = Math.round((INK[c] + (255 - INK[c]) * v) * (1 - a) + OR[c] * a);
  }
  return sharp(out, { raw: { width: g.info.width, height: g.info.height, channels: 3 } }).jpeg({ quality: 92 }).toBuffer();
}
const STYLE = process.env.COVER ?? "sketch";
async function stylize(base: Buffer) {
  if (STYLE === "duotone") return duotone(base, ["#04053a", NAVY, "#3346B8", "#F4EEE3"]);
  if (STYLE === "halftone") return halftone(base);
  if (STYLE === "sketch") return sketch(base);
  return cartoon(base);
}
const FACES: Record<string, [number, number, number][]> = { "6806": [[738, 528, 95]], "6811": [[880, 240, 80]], "6835": [[608, 484, 85]], "6777": [[470, 790, 130]], "6810": [[940, 350, 80], [580, 275, 70]] };
const FLAGS: Record<string, [number, number, number, number]> = { "6806": [300, 880, 600, 1350], "6811": [400, 880, 720, 1350], "6835": [400, 1050, 650, 1350], "6777": [60, 1100, 460, 1800], "6810": [1100, 540, 1320, 880] };
async function photo(id: string, w: number, h: number, focusX = 0.5, focusY = 0.5) {
  const src = `${PHOTO_DIR}/${id}.jpg`;
  FLAG_BOX = FLAGS[id] ?? [0, 0, -1, -1];
  const img = sharp(FACES[id] ? await stylize(await faceSmooth(src, FACES[id])) : await sharp(src).rotate().toBuffer());
  const m = await img.metadata(), ar = w / h;
  let cw = m.width!, ch = Math.round(cw / ar);
  if (ch > m.height!) { ch = m.height!; cw = Math.round(ch * ar); }
  const left = Math.round(Math.min(Math.max(focusX * m.width! - cw / 2, 0), m.width! - cw)), top = Math.round(Math.min(Math.max(focusY * m.height! - ch / 2, 0), m.height! - ch));
  const buf = await img.extract({ left, top, width: cw, height: ch }).resize(w, h).jpeg({ quality: 84, mozjpeg: true }).toBuffer();
  return `data:image/jpeg;base64,${buf.toString("base64")}`;
}
const PHOTO_CSS = `
  .el { position: relative; width: 210mm; height: 297mm; overflow: hidden; background: ${NAVY}; color: #fff; font-family: "Avenir Next","Helvetica Neue",Arial,sans-serif; }
  .el .ph { position: absolute; left: 0; right: 0; top: 0; background-size: cover; background-position: center; }
  .el .rule { width: 14mm; height: 1.2mm; background: ${ORANGE}; }
  .el .k { font-size: 8.5pt; letter-spacing: 3pt; text-transform: uppercase; color: rgba(255,255,255,.6); }
  .el .logo { background: #fff; border-radius: 2mm; padding: 2.5mm 3.5mm; width: 38mm; } .el .logo img { width: 100%; display: block; }
  .el.front .ph { height: 196mm; }
  .el.front .body { position: absolute; left: 22mm; right: 22mm; top: 210mm; bottom: 18mm; display: flex; flex-direction: column; }
  .el.front h1 { font-family: "DIN Condensed",sans-serif; font-weight: 700; font-size: 40pt; line-height: .95; margin: 5mm 0 0; text-transform: uppercase; letter-spacing: .5pt; } .el.front h1 em { font-style: normal; color: ${ORANGE}; }
  .el.front .row { margin-top: auto; display: flex; justify-content: space-between; align-items: flex-end; }
  .el.front .v { font-size: 13pt; font-weight: 600; margin-top: 1.5mm; } .el.front .d { font-size: 8.5pt; color: rgba(255,255,255,.6); margin-top: 1mm; }
  .el.back .ph { height: 150mm; }
  .el.back .body { position: absolute; left: 22mm; right: 22mm; top: 168mm; bottom: 18mm; display: flex; flex-direction: column; }
  .el.back h2 { font-family: "DIN Condensed",sans-serif; font-size: 34pt; line-height: 1; margin: 5mm 0 0; text-transform: uppercase; } .el.back h2 em { font-style: normal; color: ${ORANGE}; }
  .el.back p { font-size: 10pt; line-height: 1.6; color: rgba(255,255,255,.75); max-width: 120mm; margin: 4mm 0 0; }
  .el.back .row { margin-top: auto; display: flex; gap: 7mm; align-items: center; } .el.back .info { font-size: 8.5pt; line-height: 1.65; color: rgba(255,255,255,.75); } .el.back .info b { color: #fff; }
  /* duotone: foto satu halaman penuh, teks di atas bagian bawah yang gelap */
  .s-duotone.el .ph { height: 297mm !important; } .s-duotone.el .ph::after { content: ""; position: absolute; inset: 0; background: linear-gradient(180deg, rgba(4,5,58,0) 45%, rgba(4,5,58,.92) 78%, #04053a 100%); }
  .s-duotone.front .body { top: 214mm; } .s-duotone.back .body { top: 196mm; }
  .s-duotone.back .ph::after { background: linear-gradient(180deg, rgba(4,5,58,.0) 35%, rgba(4,5,58,.9) 68%, #04053a 100%); }
  /* halftone & sketsa: kertas terang, teks navy */
  .s-halftone.el { background: #F4EEE3; } .s-sketch.el { background: #fff; }
  .s-halftone.el, .s-sketch.el { color: ${NAVY}; } .s-halftone .k, .s-sketch .k { color: rgba(8,8,89,.55); } .s-halftone .d, .s-sketch .d, .s-halftone .info, .s-sketch .info, .s-halftone.back p, .s-sketch.back p { color: rgba(8,8,89,.7) !important; }
  .s-halftone .info b, .s-sketch .info b { color: ${NAVY}; } .s-halftone h1 em, .s-sketch h1 em, .s-halftone h2 em, .s-sketch h2 em { color: #E07B12; } .s-halftone .rule, .s-sketch .rule { background: #E07B12; }
  .s-halftone .logo, .s-sketch .logo { background: transparent; padding: 0; width: 40mm; }`;

function advCover(o: { eyebrow: string; title: string; partner: string; toLabel: string; date: string; photo?: string }) {
  if (o.photo) return `<div class="el front s-${STYLE}"><div class="ph" style="background-image:url(${o.photo})"></div>
      <div class="body"><div class="rule"></div><h1>${o.title}</h1>
        <div class="row"><div><div class="k">${o.toLabel}</div><div class="v">${o.partner}</div><div class="d">${o.date}</div></div><div class="logo"><img src="${logo}"/></div></div></div></div>`;
  const art = bgSvg(0, `${slashes(1480, 0, 4, 70, 300, 46)}
    <g transform="translate(1180 1930) rotate(-7) scale(.8) translate(-625 -600)"><rect width="1250" height="1200" fill="#000" fill-opacity=".38" transform="translate(30 36)"/>${mapCard()}</g>
    ${compass(1800, 1640, 22)}
    ${controlFlag(330, 1640, 270)}
    ${slashes(-60, 2780, 9, 90, 190, 40, 0.95)}`);
  return `<div class="adv">${art}
    <div class="head"><div class="logo"><img src="${logo}"/></div><div class="eyebrow">${o.eyebrow}</div><h1>${o.title}</h1><div class="x">FONI Pengprov DKI Jakarta <span style="color:${ORANGE}">×</span> <b>${o.partner}</b></div></div>
    <div class="to"><div class="k">${o.toLabel}</div><div class="v">${o.partner}</div></div><div class="tag">${o.date}</div>
  </div>`;
}
function advBack(ph?: string) {
  const sym = (inner: string) => `<svg viewBox="0 0 40 40"><g fill="none" stroke="${ORANGE}" stroke-width="3.5">${inner}</g></svg>`;
  const art = bgSvg(3, `${slashes(1500, 0, 4, 70, 300, 46)}
    <g fill="none" stroke="${ORANGE}" stroke-opacity=".22" stroke-width="22"><circle cx="1600" cy="2170" r="320"/><circle cx="1600" cy="2170" r="220"/></g>
    ${controlFlag(1470, 1860, 240)}
    ${slashes(-40, 2890, 24, 60, 80, 34, 0.95)}`);
  if (ph) return `<div class="el back s-${STYLE}"><div class="ph" style="background-image:url(${ph})"></div>
    <div class="body"><div class="rule"></div><h2>Satu Peta, <em>Seribu Sinergi.</em></h2>
      <p>Juara Umum FORNAS tiga kali berturut-turut, kini menyiapkan atlet terbaik Jakarta menuju FORNAS IX 2027, Sulawesi Tengah.</p>
      <div class="row"><div class="logo"><img src="${logo}"/></div><div class="info"><b>FONI Pengurus Provinsi DKI Jakarta</b><br/>${ADDRESS}<br/>fonijakarta@gmail.com · www.fonijakarta.web.id</div></div></div></div>`;
  return `<div class="adv back">${art}
    <div class="head"><div class="eyebrow" style="margin-top:0">FONI Pengurus Provinsi DKI Jakarta</div></div>
    <div class="mid"><h2>Satu Peta,<br/><em>Seribu Sinergi.</em></h2>
      <p class="lead">Juara Umum FORNAS tiga kali berturut-turut. Bersama mitra, kami menyiapkan atlet terbaik Jakarta menuju <b>FORNAS IX 2027, Sulawesi Tengah</b>, sekaligus membesarkan komunitas orienteering di ibu kota.</p>
      <div class="stats"><div><b>${STAT.atlet}</b><span>atlet aktif</span></div><div><b>${STAT.klub}</b><span>klub terdaftar</span></div><div><b>${STAT.peta}</b><span>peta orienteering</span></div><div><b>3×</b><span>Juara Umum FORNAS</span></div></div>
      <div class="legend"><span>${sym('<polygon points="20,5 35,32 5,32"/>')}Start</span><span>${sym('<circle cx="20" cy="20" r="14"/>')}Kontrol</span><span>${sym('<circle cx="20" cy="20" r="9"/><circle cx="20" cy="20" r="16"/>')}Finish</span></div></div>
    <div class="contact"><div class="logo"><img src="${logo}"/></div><div class="info"><b>Sekretariat FONI Pengprov DKI Jakarta</b><br/>${ADDRESS}<br/>fonijakarta@gmail.com · www.fonijakarta.web.id · IG @foni_jakarta</div></div>
  </div>`;
}

/* =================== Tata letak dokumen =================== */
const MARGIN = { top: "25mm", bottom: "25mm", left: "25mm", right: "20mm" }; // A4 dokumen resmi (kiri lebih lebar untuk jilid)
const FONT_LATIN = `"Helvetica Neue",Helvetica,Arial,sans-serif`;
const FONT_CJK = `"Helvetica Neue","PingFang SC","Hiragino Sans GB","STHeiti",Helvetica,Arial,sans-serif`;
const BASE_CSS = (font: string) => `
  @page { size: A4; }
  * { box-sizing: border-box; } html, body { margin: 0; } body { font-family: ${font}; color: #1e293b; font-size: 10.5pt; line-height: 1.55; }
  p { margin: 0 0 2.5mm; } ul { margin: 0 0 2mm; padding-left: 5mm; } li { margin: .8mm 0; }
  h2.title { color: #080859; font-size: 16pt; margin: 0 0 6mm; padding-bottom: 2.5mm; border-bottom: 2px solid #080859; }
  h3 { color: #080859; font-size: 13pt; margin: 7mm 0 2.5mm; break-after: avoid; } h3 span { color: #d97f0f; margin-right: 2mm; }
  table.grid { width: 100%; border-collapse: collapse; font-size: 9.5pt; margin: 1mm 0 2mm; } table.grid th { background: #080859; color: #fff; text-align: left; padding: 2mm 3mm; }
  table.grid td { border-bottom: 1px solid #e2e8f0; padding: 2mm 3mm; vertical-align: top; } table.grid tr { break-inside: avoid; } table.grid thead { display: table-header-group; break-after: avoid; } table.grid tr:nth-child(even) td { background: #f8fafc; } table.grid.two td { width: 50%; }
  .brk { break-before: page; }
  table.stat td { width: 25%; text-align: center; background: #f8fafc !important; border: 2px solid #fff; padding: 3mm 2mm; } table.stat .n { font-size: 18pt; font-weight: 800; color: #080859; line-height: 1.1; } table.stat .l { font-size: 8.5pt; color: #475569; }
  table.win .sub { font-weight: 400; font-size: 8.5pt; color: #64748b; }
  /* Surat */
  .kop { display: flex; align-items: center; gap: 6mm; border-bottom: 3px double #080859; padding-bottom: 3mm; margin-bottom: 5mm; }
  .kop img { width: 34mm; } .kop1 { font-weight: 800; color: #080859; font-size: 12pt; } .kop2 { font-weight: 700; color: #080859; font-size: 10pt; } .kop3 { font-size: 8pt; color: #475569; margin-top: 1mm; }
  table.meta td { padding: 0 3mm 0 0; vertical-align: top; } .letter { font-size: 10pt; line-height: 1.45; } .letter p { text-align: justify; margin-bottom: 2.4mm; }
  .sign { display: grid; grid-template-columns: 1fr 1fr; gap: 10mm; margin-top: 3mm; text-align: center; break-inside: avoid; } .sign .space { height: 18mm; } .sign .nm { font-weight: 700; text-decoration: underline; }
  /* Daftar isi */
  .toc { list-style: none; padding: 0; margin: 0; } .toc li { display: flex; align-items: baseline; gap: 2mm; margin: 0 0 3mm; font-size: 11pt; }
  .toc .no { width: 8mm; color: #d97f0f; font-weight: 700; } .toc .dots { flex: 1; border-bottom: 1.5px dotted #94a3b8; transform: translateY(-1mm); } .toc .pg { min-width: 8mm; text-align: right; font-weight: 600; }
  .toc li.front { color: #475569; }
  /* Dwibahasa */
  .zh { margin: 2.5mm 0 1mm; padding: 3mm 3.5mm; background: #f8fafc; border-left: 3px solid #faae47; border-radius: 1.5mm; } .zh table.grid th { background: #1e293b; }
  .cols { display: grid; grid-template-columns: 1fr 1fr; gap: 6mm; } .cols p { font-size: 9pt; line-height: 1.4; margin-bottom: 1.8mm; text-align: left; } .lbl { font-size: 7.5pt; font-weight: 700; letter-spacing: 1pt; color: #94a3b8; margin-bottom: 1mm; }`;
const COVER_CSS = `@page { size: A4; margin: 0; } html, body { margin: 0; }
  .cover { width: 210mm; height: 297mm; background: #080859; color: #fff; display: flex; flex-direction: column; justify-content: space-between; padding: 28mm 25mm 25mm; position: relative; overflow: hidden; }
  .cover .bar { position: absolute; left: 25mm; top: 0; width: 18mm; height: 4mm; background: #faae47; }
  .cover .logo { background: #fff; border-radius: 5mm; padding: 4mm 6mm; width: 60mm; } .cover .logo img { width: 100%; display: block; }
  .cover h1 { font-size: 28pt; line-height: 1.15; margin: 0 0 4mm; letter-spacing: -0.5pt; } .cover h1 small, .cover h2 small { display: block; font-size: 62%; opacity: .85; margin-top: 1.5mm; }
  .cover h2 { font-size: 14pt; font-weight: 400; color: #faae47; margin: 0; } .cover .to { font-size: 9.5pt; letter-spacing: 1.5pt; text-transform: uppercase; color: rgba(255,255,255,.6); margin-bottom: 2mm; }
  .cover .partner { font-size: 19pt; font-weight: 700; } .cover .foot { font-size: 9.5pt; color: rgba(255,255,255,.75); border-top: 1px solid rgba(255,255,255,.25); padding-top: 4mm; }`;
/** Baris judul tabel dijadikan <thead> agar diulang di halaman berikutnya dan tidak tertinggal sendirian di dasar halaman. */
const theads = (html: string) => html.replace(/(<table class="grid(?! stat)[^"]*">)\s*(<tr><th[\s\S]*?<\/tr>)/g, "$1<thead>$2</thead>");
const doc = (lang: string, font: string, css: string, body: string) => `<!doctype html><html lang="${lang}"><head><meta charset="utf-8"/><style>${BASE_CSS(font)}${css}</style></head><body>${theads(body)}</body></html>`;

type Built = {
  lang: string; font: string; footer: string; pageWord: (n: number, t: number) => string;
  cover: string; back?: string; coverCss?: string; letter: string; tocTitle: string; tocLetter: string; sections: { title: string; html: string }[];
};

function buildSingle(lang: Lang, p: Partner, T: ReturnType<typeof texts> = texts(lang, p), topic?: string): Built {
  const O = ORG[lang], L = T.letter;
  const N = lang === "zh" && p.nameZh ? `${p.name}（${p.nameZh}）` : p.name;
  const font = lang === "zh" ? FONT_CJK : FONT_LATIN;
  const kop = `<div class="kop"><img src="${logo}"/><div><div class="kop1">${O.name.toUpperCase()}</div><div class="kop2">${O.unit.toUpperCase()}</div><div class="kop3">${ADDRESS}<br/>${CONTACT}</div></div></div>`;
  return {
    lang, font,
    footer: `${topic ?? (lang === "id" ? "Proposal Kerja Sama Timing System" : "Timing System Partnership Proposal")} - ${p.name}`,
    pageWord: (n, t) => (lang === "id" ? `Halaman ${n} dari ${t}` : `Page ${n} of ${t}`),
    cover: `<div class="cover"><div class="bar"></div><div class="logo"><img src="${logo}"/></div><div><h1>${T.docTitle}</h1><h2>${T.docSub}</h2></div><div><div class="to">${T.to}</div><div class="partner">${N}</div></div><div class="foot">${O.name}<br/>${O.unit} · ${T.date}</div></div>`,
    letter: `<div class="letter">${kop}
      <table class="meta"><tr><td>${L.no}</td><td>: ${L.noVal}</td></tr><tr><td>${L.att}</td><td>: ${L.attVal}</td></tr><tr><td>${L.subj}</td><td>: <b>${L.subjVal}</b></td></tr></table>
      <p style="margin-top:4mm">${L.to}</p><p style="margin-top:3mm">${L.greet}</p>${L.body.map((b) => `<p>${b}</p>`).join("")}
      <p style="margin-top:3mm">${L.place}<br/>${L.org}</p>
      <div class="sign"><div>${L.chair}<div class="space"></div><div class="nm">${SIGN.chair}</div></div><div>${L.sec}<div class="space"></div><div class="nm">${SIGN.secretary}</div></div></div></div>`,
    tocTitle: lang === "id" ? "Daftar Isi" : "Contents",
    tocLetter: lang === "id" ? "Surat Pengantar" : "Cover Letter",
    sections: assemble(lang, p.key, T.sections).map(([h, b]) => ({ title: h, html: b })),
  };
}

function buildBilingual(pEn: Partner, pZh: Partner): Built {
  const E = texts("en", pEn), Z = texts("zh", pZh), LE = E.letter, LZ = Z.letter;
  const name = `${pEn.name}（${pEn.nameZh}）`;
  const kop = `<div class="kop"><img src="${logo}"/><div><div class="kop1">${ORG.en.name.toUpperCase()}</div><div class="kop2">${ORG.en.unit.toUpperCase()} · ${ORG.zh.name.replace("（FONI）", "")}${ORG.zh.unit}</div><div class="kop3">${ADDRESS}<br/>${CONTACT}</div></div></div>`;
  return {
    lang: "en", font: FONT_CJK,
    footer: `Timing System Partnership Proposal - ${pEn.name}`,
    pageWord: (n, t) => `Page ${n} of ${t}`,
    cover: `<div class="cover"><div class="bar"></div><div class="logo"><img src="${logo}"/></div><div><h1>${E.docTitle}<small>${Z.docTitle}</small></h1><h2>${E.docSub}<small>${Z.docSub}</small></h2></div><div><div class="to">${E.to} · ${Z.to}</div><div class="partner">${name}</div></div><div class="foot">${ORG.en.name} · ${ORG.en.unit}<br/>${ORG.zh.name}${ORG.zh.unit} · ${E.date} · ${Z.date}</div></div>`,
    letter: `<div class="letter">${kop}
      <table class="meta" style="font-size:9pt"><tr><td>${LE.no} / ${LZ.no}</td><td>: ${LE.noVal}</td></tr><tr><td>${LE.att} / ${LZ.att}</td><td>: ${LE.attVal} / ${LZ.attVal}</td></tr><tr><td>${LE.subj} / ${LZ.subj}</td><td>: <b>${LE.subjVal}</b><br/>&nbsp; <b>${LZ.subjVal}</b></td></tr></table>
      <p style="margin-top:3mm;font-size:9pt">To / 致：The Management of ${name}<br/>${pEn.address}<br/>${pZh.address}</p>
      <div class="cols">
        <div><div class="lbl">ENGLISH</div><p>${LE.greet}</p>${LE.body.map((b) => `<p>${b}</p>`).join("")}<p>${LE.place}<br/>${LE.org}</p></div>
        <div><div class="lbl">中文</div><p>${LZ.greet}</p>${LZ.body.map((b) => `<p>${b}</p>`).join("")}<p>${LZ.place}<br/>${LZ.org}</p></div>
      </div>
      <div class="sign"><div>${LE.chair} / ${LZ.chair}<div class="space" style="height:14mm"></div><div class="nm">${SIGN.chair}</div></div><div>${LE.sec} / ${LZ.sec}<div class="space" style="height:14mm"></div><div class="nm">${SIGN.secretary}</div></div></div></div>`,
    tocTitle: "Contents / 目录",
    tocLetter: "Cover Letter / 合作函",
    sections: (() => { const es = assemble("en", pEn.key, E.sections), zs = assemble("zh", pZh.key, Z.sections);
      return es.map(([h, b], i) => ({ title: `${h} / ${zs[i][0]}`, html: `${b}<div class="zh">${zs[i][1]}</div>` })); })(),
  };
}

/** Badan dokumen: surat (hal. 2) → daftar isi (hal. 3) → isi. pages = nomor halaman tiap bagian (null = belum diketahui). */
function bodyHtml(b: Built, pages: (number | null)[]) {
  const toc = `<ol class="toc"><li class="front"><span class="no"></span><span>${b.tocLetter}</span><span class="dots"></span><span class="pg">2</span></li>
    ${b.sections.map((s, i) => `<li><span class="no">${i + 1}.</span><span>${s.title}</span><span class="dots"></span><span class="pg">${pages[i] ?? "00"}</span></li>`).join("")}</ol>`;
  return `${b.letter}<div class="brk"><h2 class="title">${b.tocTitle}</h2>${toc}</div>
    <div class="brk">${b.sections.map((s, i) => { const sec = `<h3 id="s${i + 1}"><span>${i + 1}.</span>${s.title}</h3>${s.html}`; return i === b.sections.length - 1 ? `<div style="break-inside:avoid">${sec}</div>` : sec; }).join("")}</div>`;
}

/** Cari halaman (1-based, dalam PDF badan) tempat judul tiap bagian muncul pertama kali, mulai setelah daftar isi. */
function findPages(pdfPath: string, titles: string[]): number[] {
  const py = `import sys,json,re
from pypdf import PdfReader
r=PdfReader(sys.argv[1]); ts=json.loads(sys.argv[2]); import unicodedata
norm=lambda s: re.sub(r"\\s+","",unicodedata.normalize("NFKC",s))
pages=[norm(p.extract_text() or "") for p in r.pages]; out=[]; start=2
for t in ts:
    key=norm(t)[:24]; found=None
    for i in range(start,len(pages)):
        if key in pages[i]: found=i+1; start=i; break
    out.append(found or 0)
print(json.dumps(out))`;
  return JSON.parse(execFileSync("python3", ["-c", py, pdfPath, JSON.stringify(titles)], { encoding: "utf8" }));
}

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PW ?? "playwright-core");
const browser = await chromium.launch({ executablePath: process.env.BIN, headless: true });
const render = async (html: string, path: string, margin: boolean) => {
  const page = await browser.newPage();
  await page.setContent(html, { waitUntil: "load" });
  await page.pdf({ path, format: "A4", printBackground: true, ...(margin ? { margin: MARGIN } : { preferCSSPageSize: true }) });
  await page.close();
};

const jobs: [string, Built][] = [
  ["Proposal-Kerja-Sama-Timing-SPORTident-Indonesia-ID", buildSingle("id", SPORTIDENT)],
  ["Partnership-Proposal-Timing-Huichang-EN-ZH", buildBilingual(HUICHANG("en"), HUICHANG("zh"))],
  ["Proposal-Kerja-Sama-Timing-Huichang-ID", buildSingle("id", HUICHANG("id"))],
  ["Partnership-Proposal-Apparel-OLAND-EN", buildSingle("en", OLAND, olandTexts(), "Official Apparel Partnership Proposal")],
  ["Partnership-Proposal-Wearable-COROS-EN", buildSingle("en", COROS, corosTexts(), "Performance Wearable Partnership Proposal")],
  ["Partnership-Proposal-Drone-Imaging-DJI-EN", buildSingle("en", DJI, djiTexts(), "Drone & Imaging Partnership Proposal")],
  ["Proposal-Kerja-Sama-Perlengkapan-Outdoor-Arei-ID", { ...buildSingle("id", AREI, areiTexts(), "Proposal Kerja Sama Perlengkapan Outdoor"),
    coverCss: ADV_CSS + PHOTO_CSS, back: advBack(STYLE === "duotone" ? await photo("6811", 2100, 2970, 0.42, 0.5) : await photo("6811", 2100, 1500, 0.55, 0.3)),
    cover: advCover({ eyebrow: "Proposal Kerja Sama Jangka Panjang", title: "Mitra Resmi<br/><em>Perlengkapan Outdoor</em>", partner: "Arei Outdoor Gear", toLabel: "Diajukan kepada", date: "Proposal Kerja Sama Jangka Panjang · Jakarta, Desember 2026", photo: STYLE === "duotone" ? await photo("6806", 2100, 2970, 0.3, 0.5) : await photo("6806", 2100, 1960, 0.33, 0.5) }) }],
  ["Proposal-Kerja-Sama-Perlengkapan-Outdoor-EIGER-ID", buildSingle("id", EIGER, eigerTexts(), "Proposal Kerja Sama Perlengkapan Outdoor")],
  ["Proposal-Kerja-Sama-Jersey-Speed-Jersey-ID", buildSingle("id", SPEED, speedTexts(), "Proposal Kerja Sama Jersey")],
  ["Proposal-Kerja-Sama-Pinnacle-Jakarta-Orienteering-Youth-Series-ID", { ...buildSingle("id", PINNACLE, pinnacleTexts(), `Proposal Kerja Sama ${JOYS}`),
    coverCss: ADV_CSS + PHOTO_CSS, back: advBack(await photo("6777", 2100, 1500, 0.5, 0.62)),
    cover: advCover({ eyebrow: "", title: "Jakarta Orienteering<br/><em>Youth Series</em>", partner: "Pinnacle Pro", toLabel: "Presenting Partner · diajukan kepada", date: "Tahap I 2027 · 4 seri wilayah + Grand Final · Jakarta, Desember 2026", photo: await photo("6810", 2100, 1960, 0.5, 0.5) }) }],
];
const PREVIEW = process.env.PREVIEW;
for (const [file, b] of jobs) {
  if (PREVIEW) {
    if (!file.includes(PREVIEW) || !b.back) continue;
    const dir = `${OUT}/preview-sampul`; mkdirSync(dir, { recursive: true });
    const a = `${dir}/.f.pdf`, z = `${dir}/.b.pdf`;
    await render(doc(b.lang, b.font, b.coverCss ?? COVER_CSS, b.cover), a, false);
    await render(doc(b.lang, b.font, b.coverCss ?? ADV_CSS, b.back), z, false);
    const pv = await PDFDocument.create();
    for (const src of [a, z]) { const d = await PDFDocument.load(readFileSync(src)); (await pv.copyPages(d, d.getPageIndices())).forEach((pg) => pv.addPage(pg)); }
    writeFileSync(`${dir}/Sampul-${PREVIEW}-${STYLE}.pdf`, await pv.save()); unlinkSync(a); unlinkSync(z);
    console.log(`${dir}/Sampul-${PREVIEW}-${STYLE}.pdf`); continue;
  }
  const tmpCover = `${OUT}/.${file}.cover.pdf`, tmpBody = `${OUT}/.${file}.body.pdf`;
  await render(doc(b.lang, b.font, b.coverCss ?? COVER_CSS, b.cover), tmpCover, false);
  const tmpBack = `${OUT}/.${file}.back.pdf`;
  if (b.back) await render(doc(b.lang, b.font, b.coverCss ?? ADV_CSS, b.back), tmpBack, false);
  // Lintasan 1: cari halaman tiap bagian; lintasan 2: isi daftar isi (halaman dokumen = halaman badan + 1 sampul)
  await render(doc(b.lang, b.font, "", bodyHtml(b, b.sections.map(() => null))), tmpBody, true);
  const found = findPages(tmpBody, b.sections.map((s) => s.title.split(" / ")[0].replace(/&amp;/g, "&").replace(/<[^>]+>/g, ""))).map((n) => (n ? n + 1 : null));
  const finalHtml = doc(b.lang, b.font, "", bodyHtml(b, found));
  writeFileSync(`${OUT}/${file}.html`, finalHtml);
  await render(finalHtml, tmpBody, true);

  // Gabung sampul + badan, lalu cap footer (nama dokumen & nomor halaman) mulai halaman 2
  const out = await PDFDocument.create();
  for (const src of [tmpCover, tmpBody, ...(b.back ? [tmpBack] : [])]) {
    const d = await PDFDocument.load(readFileSync(src));
    (await out.copyPages(d, d.getPageIndices())).forEach((pg) => out.addPage(pg));
  }
  const font = await out.embedFont(StandardFonts.Helvetica);
  const total = out.getPageCount(), mm = 72 / 25.4;
  out.getPages().forEach((pg, i) => {
    if (i === 0 || (b.back && i === out.getPageCount() - 1)) return;
    const { width } = pg.getSize(), y = 12 * mm, left = 25 * mm, right = width - 20 * mm;
    pg.drawLine({ start: { x: left, y: y + 9 }, end: { x: right, y: y + 9 }, thickness: 0.5, color: rgb(0.85, 0.87, 0.9) });
    pg.drawText(`FONI Pengprov DKI Jakarta - ${b.footer}`, { x: left, y, size: 7.5, font, color: rgb(0.39, 0.45, 0.55) });
    const label = b.pageWord(i + 1, total), w = font.widthOfTextAtSize(label, 7.5);
    pg.drawText(label, { x: right - w, y, size: 7.5, font, color: rgb(0.39, 0.45, 0.55) });
  });
  out.setTitle(`${b.footer} - FONI Pengprov DKI Jakarta`); out.setAuthor("FONI Pengurus Provinsi DKI Jakarta");
  writeFileSync(`${OUT}/${file}.pdf`, await out.save());
  unlinkSync(tmpCover); unlinkSync(tmpBody); if (b.back) unlinkSync(tmpBack);
  console.log(`${OUT}/${file}.pdf`.padEnd(66), `${total} hal`, `${Math.round(statSync(`${OUT}/${file}.pdf`).size / 1024)} KB`, "| daftar isi:", found.join(","));
}
await browser.close();
