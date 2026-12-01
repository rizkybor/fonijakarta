/**
 * Proposal kerja sama jangka panjang Timing System (PDF A4).
 *  - SPORTident Indonesia: Bahasa Indonesia
 *  - Huichang Technology: satu dokumen dwibahasa English + 中文
 *  - OLAND (teamwear orienteering): English — mitra apparel resmi
 *  - COROS (jam GPS & Training Hub): English — mitra wearable performa resmi
 *  - DJI (drone pemetaan & kamera): English — mitra drone & imaging resmi
 *  - Arei Outdoor Gear: Bahasa Indonesia — mitra resmi perlengkapan outdoor
 *  - Speed Jersey (PT SAB Indo Industries): Bahasa Indonesia — mitra resmi jersey
 * Halaman 1 sampul, halaman 2 surat pengantar resmi, halaman 3+ isi proposal.
 * Keluaran: assets/kerjasama/ (gitignored)
 * Jalankan: PW=/path/ke/node_modules/playwright-core BIN=/path/ke/chrome npx tsx scripts/proposal-timing.mts
 */
import sharp from "sharp";
import { mkdirSync, writeFileSync, statSync, readFileSync, unlinkSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { createRequire } from "node:module";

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
      ["Latar Belakang", `<p>Kejuaraan provinsi, seleksi atlet, latihan bersama, dan kegiatan sekolah membutuhkan pencatatan waktu elektronik yang akurat dan konsisten. Saat ini perangkat masih disewa per kegiatan, sehingga standar, ketersediaan, dan kesiapan operator belum terjamin sepanjang tahun. Kemitraan jangka panjang dengan penyedia timing system akan memberi kepastian perangkat, biaya yang terencana, serta kapasitas teknis yang berkelanjutan.</p>`],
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
    hibah: ["30 race kits for the provincial team (O-shirt, O-pants or shorts, gaiters)", "30 team jackets (year 1, then replaced every 2 years)", "40 officials' shirts or vests for provincial championships", "Design work at no cost; shipping and import duties for granted items borne by the partner (DDP)"],
    syarat: ["A 10% share of Jakarta collection sales for athlete development", "Phased grant: 20 additional race kits in years 2 and 3 when success indicators are met", "Merchandise for 1 provincial championship per year on consignment"],
    beli: ["Club teamwear at a discount of at least 25% through consolidated orders", "Additional kits and merchandise at federation pricing"],
    pendukung: "A discount of at least 30% plus 10 granted race kits per year", spot: "the provincial team kit (chest)" }),
  coros: () => ({
    hibah: ["12 GPS watches (8 core athletes and 4 coaches)", "12 heart-rate monitors", "Training Hub coach access and onboarding", "2 online coach education workshops per year", "Shipping and import duties for granted items borne by the partner (DDP)"],
    syarat: ["Loan of 10 additional watches for training camps", "Phased grant: 8 additional watches in year 2 when success indicators are met", "Prizes for category winners at 2 provincial championships per year"],
    beli: ["Watches and accessories for athletes, coaches and club members at a discount of at least 20%"],
    pendukung: "A discount of at least 30%, loan of watches for training camps and free coach workshops", spot: "team apparel" }),
  dji: () => ({
    hibah: ["1 RTK-capable enterprise mapping drone with spare batteries", "1 DJI Terra licence (renewed annually)", "Drone and photogrammetry training for 2 pilots/mappers", "Media kit: 2 action cameras, 1 360° camera, 1 pocket gimbal camera and 1 wireless microphone set", "Delivered through DJI's authorised dealer in Indonesia"],
    syarat: ["If a grant is not possible: loan of the mapping drone and DJI Terra licence for mapping projects", "Loan of a drone for aerial coverage at provincial championships", "Phased grant: further media equipment in year 2 when success indicators are met"],
    beli: ["Equipment for member clubs and mappers at a discount of at least 15% through authorised dealers"],
    pendukung: "Loan of the mapping kit, the media kit as a grant and free pilot training", spot: "map credits and video content" }),
  arei: () => ({
    hibah: ["30 jaket, 30 kaos, dan 30 topi kontingen", "10 tas kontingen", "40 kaos atau rompi panitia kejuaraan provinsi", "Perlengkapan pemetaan: 4 carrier/daypack, 4 rainwear, 2 tenda, dan 6 lampu kepala"],
    syarat: ["Porsi 10% penjualan merchandise kolaborasi untuk pembinaan atlet", "Hadiah dan perlengkapan pada kegiatan bersama", "Hibah bertahap: tambahan perlengkapan pada tahun ke-2 dan ke-3 bila indikator keberhasilan tercapai"],
    beli: ["Potongan program anggota minimal 15% di toko dan situs Arei", "Pesanan tambahan melalui corporate order dengan harga khusus"],
    pendukung: "Potongan harga minimal 30% dan hibah 15 jaket kontingen per tahun", spot: "jaket kontingen" }),
  speed: () => ({
    hibah: ["30 set jersey lomba kontingen (jersey, celana lomba, baselayer)", "40 jersey atau polo pengurus dan panitia", "200 jersey peserta untuk 1 kejuaraan provinsi per tahun", "Jasa desain tanpa biaya"],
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
/** Sisipkan bagian dukungan setelah "Usulan Bentuk Kerja Sama" (indeks 3). */
const withSupport = <T,>(xs: T[], x: T) => [...xs.slice(0, 4), x, ...xs.slice(4)];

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
  table.grid td { border-bottom: 1px solid #e2e8f0; padding: 2mm 3mm; vertical-align: top; } table.grid tr { break-inside: avoid; } table.grid tr:nth-child(even) td { background: #f8fafc; } table.grid.two td { width: 50%; }
  .brk { break-before: page; }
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
const doc = (lang: string, font: string, css: string, body: string) => `<!doctype html><html lang="${lang}"><head><meta charset="utf-8"/><style>${BASE_CSS(font)}${css}</style></head><body>${body}</body></html>`;

type Built = {
  lang: string; font: string; footer: string; pageWord: (n: number, t: number) => string;
  cover: string; letter: string; tocTitle: string; tocLetter: string; sections: { title: string; html: string }[];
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
    sections: withSupport(T.sections, supportSection(lang, p.key)).map(([h, b]) => ({ title: h, html: b })),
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
    sections: (() => { const es = withSupport(E.sections, supportSection("en", pEn.key)), zs = withSupport(Z.sections, supportSection("zh", pZh.key));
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
  ["Partnership-Proposal-Apparel-OLAND-EN", buildSingle("en", OLAND, olandTexts(), "Official Apparel Partnership Proposal")],
  ["Partnership-Proposal-Wearable-COROS-EN", buildSingle("en", COROS, corosTexts(), "Performance Wearable Partnership Proposal")],
  ["Partnership-Proposal-Drone-Imaging-DJI-EN", buildSingle("en", DJI, djiTexts(), "Drone & Imaging Partnership Proposal")],
  ["Proposal-Kerja-Sama-Perlengkapan-Outdoor-Arei-ID", buildSingle("id", AREI, areiTexts(), "Proposal Kerja Sama Perlengkapan Outdoor")],
  ["Proposal-Kerja-Sama-Jersey-Speed-Jersey-ID", buildSingle("id", SPEED, speedTexts(), "Proposal Kerja Sama Jersey")],
];
for (const [file, b] of jobs) {
  const tmpCover = `${OUT}/.${file}.cover.pdf`, tmpBody = `${OUT}/.${file}.body.pdf`;
  await render(doc(b.lang, b.font, COVER_CSS, b.cover), tmpCover, false);
  // Lintasan 1: cari halaman tiap bagian; lintasan 2: isi daftar isi (halaman dokumen = halaman badan + 1 sampul)
  await render(doc(b.lang, b.font, "", bodyHtml(b, b.sections.map(() => null))), tmpBody, true);
  const found = findPages(tmpBody, b.sections.map((s) => s.title.split(" / ")[0].replace(/&amp;/g, "&").replace(/<[^>]+>/g, ""))).map((n) => (n ? n + 1 : null));
  const finalHtml = doc(b.lang, b.font, "", bodyHtml(b, found));
  writeFileSync(`${OUT}/${file}.html`, finalHtml);
  await render(finalHtml, tmpBody, true);

  // Gabung sampul + badan, lalu cap footer (nama dokumen & nomor halaman) mulai halaman 2
  const out = await PDFDocument.create();
  for (const src of [tmpCover, tmpBody]) {
    const d = await PDFDocument.load(readFileSync(src));
    (await out.copyPages(d, d.getPageIndices())).forEach((pg) => out.addPage(pg));
  }
  const font = await out.embedFont(StandardFonts.Helvetica);
  const total = out.getPageCount(), mm = 72 / 25.4;
  out.getPages().forEach((pg, i) => {
    if (i === 0) return;
    const { width } = pg.getSize(), y = 12 * mm, left = 25 * mm, right = width - 20 * mm;
    pg.drawLine({ start: { x: left, y: y + 9 }, end: { x: right, y: y + 9 }, thickness: 0.5, color: rgb(0.85, 0.87, 0.9) });
    pg.drawText(`FONI Pengprov DKI Jakarta - ${b.footer}`, { x: left, y, size: 7.5, font, color: rgb(0.39, 0.45, 0.55) });
    const label = b.pageWord(i + 1, total), w = font.widthOfTextAtSize(label, 7.5);
    pg.drawText(label, { x: right - w, y, size: 7.5, font, color: rgb(0.39, 0.45, 0.55) });
  });
  out.setTitle(`${b.footer} - FONI Pengprov DKI Jakarta`); out.setAuthor("FONI Pengurus Provinsi DKI Jakarta");
  writeFileSync(`${OUT}/${file}.pdf`, await out.save());
  unlinkSync(tmpCover); unlinkSync(tmpBody);
  console.log(`${OUT}/${file}.pdf`.padEnd(66), `${total} hal`, `${Math.round(statSync(`${OUT}/${file}.pdf`).size / 1024)} KB`, "| daftar isi:", found.join(","));
}
await browser.close();
