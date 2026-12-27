/**
 * Peta Lengkap Pulau Bali & Kepulauan Nusa (skala dipadatkan).
 * Mencakup Bali Selatan, Tengah, Timur, Utara, Barat, Nusa Lembongan, Nusa Ceningan,
 * Nusa Penida, dan Pulau Menjangan. X = timur, Z = selatan, Y = tinggi, laut = 0.
 */
import type { PlaceCat } from './rules'
import { clamp, fbm, lerp, noise, smooth } from './util'

export const X0 = -3200
export const Z0 = -2800
export const CELL = 12
export const NX = 507
export const NZ = 371
export const X1 = X0 + (NX - 1) * CELL // 2872
export const Z1 = Z0 + (NZ - 1) * CELL // 1640

// ------------------------------------------------------------------ garis pantai multi-pulau
const COAST_BALI: [number, number][] = [
  // Barat Laut (Gilimanuk & TNBB) -> Utara (Buleleng) -> Timur (Karangasem)
  [-2560, -1820], [-2530, -2030], [-2280, -2090], [-1940, -2140], [-1520, -2160],
  [-1100, -2190], [-740, -2210], [-280, -2280], [220, -2190], [720, -2120],
  [1140, -1960], [1460, -1720], [1690, -1380], [1690, -1040], [1560, -820],
  [1430, -640], [1260, -470],
  // Menyambung mulus ke pesisir timur/tenggara lama (Sanur, Benoa, Nusa Dua)
  [1010, -470], [850, -330], [770, -200], [742, -60], [690, 60], [580, 130],
  // Pelabuhan Benoa, Serangan
  [470, 140], [440, 190], [365, 190], [330, 150], [230, 160], [140, 250],
  [128, 400], [120, 540], [170, 660], [300, 730],
  // Tanjung Benoa & Nusa Dua
  [470, 780], [560, 740], [562, 640], [574, 568], [610, 544], [642, 566],
  [654, 620], [680, 760], [690, 900], [630, 1060], [500, 1190],
  // Bukit Selatan (Pandawa, Melasti, Uluwatu, Padang Padang, Dreamland)
  [340, 1260], [190, 1262], [20, 1270], [-160, 1276], [-260, 1275], [-520, 1235],
  [-740, 1180], [-900, 1140], [-985, 1112], [-1010, 1070], [-930, 965], [-868, 905],
  [-790, 845], [-700, 784], [-640, 768], [-480, 700], [-350, 640], [-270, 570],
  // Teluk Jimbaran & Kedonganan
  [-262, 495], [-276, 445], [-310, 400],
  // Landasan pacu Bandara Ngurah Rai menjorok ke laut
  [-400, 346], [-720, 342], [-735, 290], [-720, 240], [-440, 236],
  // Kuta, Seminyak, Canggu, Tanah Lot
  [-420, 200], [-425, 110], [-440, -40], [-490, -190], [-600, -350], [-740, -470],
  [-866, -560], [-960, -700],
  // Pesisir Barat (Tabanan Barat & Jembrana: Balian -> Medewi -> Negara -> Gilimanuk)
  [-1160, -820], [-1380, -960], [-1640, -1120], [-1920, -1260], [-2180, -1480],
  [-2420, -1680],
]

const COAST_LEMBONGAN: [number, number][] = [
  [1350, 240], [1480, 215], [1585, 285], [1605, 395], [1555, 488],
  [1455, 495], [1345, 435], [1310, 330],
]

const COAST_CENINGAN: [number, number][] = [
  [1478, 560], [1595, 550], [1660, 615], [1645, 695], [1545, 710], [1468, 650],
]

const COAST_PENIDA: [number, number][] = [
  [1725, 420], [1860, 350], [2040, 345], [2210, 385], [2340, 480],
  [2445, 625], [2485, 790], [2425, 920], [2290, 995], [2120, 1050],
  [1960, 1055], [1835, 960], [1765, 865], [1690, 765], [1668, 620],
]

const COAST_MENJANGAN: [number, number][] = [
  [-2430, -2380], [-2370, -2455], [-2245, -2460], [-2175, -2390],
  [-2225, -2315], [-2355, -2305],
]

const ISLAND_POLYS: { poly: [number, number][]; cliff: number; peak: number; peakX: number; peakZ: number }[] = [
  { poly: COAST_BALI, cliff: 0, peak: 0, peakX: 0, peakZ: 0 },
  { poly: COAST_LEMBONGAN, cliff: 0.45, peak: 26, peakX: 1470, peakZ: 365 },
  { poly: COAST_CENINGAN, cliff: 0.65, peak: 34, peakX: 1565, peakZ: 635 },
  { poly: COAST_PENIDA, cliff: 0.85, peak: 92, peakX: 2070, peakZ: 745 },
  { poly: COAST_MENJANGAN, cliff: 0.35, peak: 14, peakX: -2300, peakZ: -2385 },
]

export const ISLAND_LABELS: { name: string; x: number; z: number }[] = [
  { name: 'PULAU BALI', x: -360, z: -1835 },
  { name: 'NUSA PENIDA', x: 2075, z: 1095 },
  { name: 'LEMBONGAN', x: 1105, z: 195 },
  { name: 'CENINGAN', x: 1245, z: 735 },
  { name: 'MENJANGAN', x: -2300, z: -2565 },
]

function polySD(poly: [number, number][], x: number, z: number) {
  let d2 = 1e12
  let inside = false
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const ax = poly[j][0], az = poly[j][1], bx = poly[i][0], bz = poly[i][1]
    const ex = bx - ax, ez = bz - az
    const t = clamp(((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez), 0, 1)
    const dx = x - ax - ex * t, dz = z - az - ez * t
    const d = dx * dx + dz * dz
    if (d < d2) d2 = d
    if (az > z !== bz > z && x < (ex * (z - az)) / ez + ax) inside = !inside
  }
  return inside ? Math.sqrt(d2) : -Math.sqrt(d2)
}

function coastSDInfo(x: number, z: number): { sd: number; idx: number } {
  let best = -1e9
  let idx = 0
  for (let k = 0; k < ISLAND_POLYS.length; k++) {
    const s = polySD(ISLAND_POLYS[k].poly, x, z)
    if (s > best) {
      best = s
      idx = k
    }
  }
  return { sd: best, idx }
}

// ------------------------------------------------------------------ lokasi wisata & fitur alam
export interface Place {
  id: string
  name: string
  short: string
  desc: string
  cat: PlaceCat
  x: number
  z: number
  r: number
  /** titik kedatangan (teleport / tujuan GPS) */
  ax: number
  az: number
  yaw: number
}

export const ISLET = { x: -972, z: -578, r: 25, h: 11 }
export const LAKE = { x: -430, z: -1310, r: 105, y: 70 }
export const LAKE_BATUR = { x: 255, z: -1520, r: 130, y: 66 }
export const LAKE_BUYAN = { x: -735, z: -1455, r: 85, y: 68 }
export const LAKE_TAMBLINGAN = { x: -945, z: -1435, r: 62, y: 68 }
export const TERRACE = { x: 228, z: -900, hx: 84, hz: 100 }
export const RUNWAY = { x: -360, z: 291, hx: 345, hz: 22 }
export const YELLOW_BRIDGE = { ax: 1525, az: 486, bx: 1540, bz: 558, y: 6.2 }

export const FERRY_LINKS: { from: string; to: string; label: string; pts: [number, number][] }[] = [
  { from: 'sanur', to: 'toyapakeh', label: 'Fast Boat Sanur–Penida', pts: [[745, -70], [1180, 140], [1540, 195], [1730, 420]] },
  { from: 'sanur', to: 'jungutbatu', label: 'Fast Boat Sanur–Lembongan', pts: [[745, -70], [1080, 120], [1340, 290]] },
  { from: 'padangbai', to: 'sampalan', label: 'Ferry Padang Bai–Penida', pts: [[1240, -430], [1580, -80], [1920, 180], [2110, 410]] },
  { from: 'goalah', to: 'sampalan', label: 'Boat Kusamba–Penida', pts: [[760, -180], [1420, 100], [2110, 410]] },
  { from: 'jungutbatu', to: 'toyapakeh', label: 'Boat Lembongan–Penida', pts: [[1565, 360], [1725, 455]] },
  { from: 'pemuteran', to: 'menjangan', label: 'Perahu Menjangan', pts: [[-1940, -2140], [-2160, -2280], [-2275, -2365]] },
]

export const PLACES: Place[] = [
  // ---- 38 destinasi original Bali Selatan & Tengah (koordinat tetap 100% kompatibel)
  { id: 'kuta', name: 'Pantai Kuta', short: 'Kuta', cat: 'pantai', desc: 'Pasir panjang, ombak ramah pemula, dan matahari terbenam yang selalu ramai ditunggu.', x: -410, z: 40, r: 90, ax: -372.4, az: 46.4, yaw: -1.57 },
  { id: 'bandara', name: 'Bandara I Gusti Ngurah Rai', short: 'Bandara', cat: 'kota', desc: 'Gerbang udara Bali. Naik pesawat dari apron atau landasan pacu di atas laut.', x: -190, z: 215, r: 130, ax: -120, az: 146, yaw: -0.6 },
  { id: 'tol', name: 'Tol Bali Mandara', short: 'Tol Laut', cat: 'kota', desc: 'Jalan tol di atas Teluk Benoa, dengan lajur khusus sepeda motor di sisi luar.', x: 330, z: 420, r: 120, ax: 160, az: 395, yaw: 1.4 },
  { id: 'miekopies', name: 'Warung MieKopiEs', short: 'MieKopiEs', cat: 'wisata', desc: 'Warung sembako, galon, gas LPG, mie hangat, kopi Bali, dan es segar di pintu keluar Tol Nusa Dua.', x: 472, z: 838, r: 28, ax: 484, az: 838, yaw: -1.57 },
  { id: 'tanjungbenoa', name: 'Tanjung Benoa Watersport', short: 'Tanjung Benoa', cat: 'pantai', desc: 'Pusat olahraga air di semenanjung Benoa dengan dermaga dan perahu cepat.', x: 616, z: 590, r: 75, ax: 602, az: 584, yaw: 1.2 },
  { id: 'nusadua', name: 'Nusa Dua', short: 'Nusa Dua', cat: 'pantai', desc: 'Kawasan resor dengan pantai tenang dan taman yang rapi.', x: 640, z: 930, r: 90, ax: 566, az: 930, yaw: 1.57 },
  { id: 'pujamandala', name: 'Puja Mandala Nusa Dua', short: 'Puja Mandala', cat: 'pura', desc: 'Kompleks kerukunan lima tempat ibadah berdampingan di perbukitan Kampial.', x: 230, z: 1005, r: 65, ax: 230, az: 966, yaw: 0 },
  { id: 'pandawa', name: 'Pantai Pandawa', short: 'Pandawa', cat: 'pantai', desc: 'Pantai tersembunyi di balik tebing kapur, dijaga patung Panca Pandawa.', x: 190, z: 1225, r: 85, ax: 186, az: 1196, yaw: 0 },
  { id: 'melasti', name: 'Pantai Melasti Ungasan', short: 'Melasti', cat: 'pantai', desc: 'Jalan berliku membelah tebing kapur menjulang menuju pantai berpasir putih jernih.', x: -160, z: 1244, r: 80, ax: -152, az: 1230, yaw: 0 },
  { id: 'gwk', name: 'Garuda Wisnu Kencana', short: 'GWK', cat: 'wisata', desc: 'Patung Dewa Wisnu menunggang Garuda di puncak bukit Ungasan.', x: -225, z: 912, r: 100, ax: -225, az: 850, yaw: 0 },
  { id: 'uluwatu', name: 'Pura Luhur Uluwatu', short: 'Uluwatu', cat: 'pura', desc: 'Pura di bibir tebing. Tari Kecak dipentaskan di sini saat senja.', x: -940, z: 1068, r: 85, ax: -884, az: 1052, yaw: -1.3 },
  { id: 'padangpadang', name: 'Pantai Padang Padang', short: 'Padang Padang', cat: 'pantai', desc: 'Pantai teluk karang tersembunyi dengan jembatan batu dan ombak peselancar.', x: -835, z: 920, r: 65, ax: -818, az: 924, yaw: -1.2 },
  { id: 'dreamland', name: 'Pantai Dreamland', short: 'Dreamland', cat: 'pantai', desc: 'Pantai pasir putih di kawasan Pecatu yang digemari peselancar dunia.', x: -676, z: 800, r: 72, ax: -664, az: 806, yaw: -0.9 },
  { id: 'jimbaran', name: 'Pantai Jimbaran', short: 'Jimbaran', cat: 'pantai', desc: 'Makan ikan bakar di meja pasir dengan lampu temaram.', x: -245, z: 520, r: 70, ax: -227, az: 502, yaw: -1.57 },
  { id: 'kedonganan', name: 'Pasar Ikan Kedonganan', short: 'Kedonganan', cat: 'wisata', desc: 'Pasar ikan tradisional dan deretan perahu jukung di pesisir utara Jimbaran.', x: -252, z: 432, r: 62, ax: -228, az: 436, yaw: -1.57 },
  { id: 'tanahlot', name: 'Pura Tanah Lot', short: 'Tanah Lot', cat: 'pura', desc: 'Pura di atas batu karang di tengah laut. Saat surut bisa didatangi berjalan kaki.', x: -950, z: -595, r: 90, ax: -868, az: -640, yaw: -0.95 },
  { id: 'sanur', name: 'Pantai Sanur', short: 'Sanur', cat: 'pantai', desc: 'Tempat terbaik melihat matahari terbit, dengan deretan perahu jukung & dermaga fast boat ke Nusa Penida.', x: 735, z: -90, r: 80, ax: 690, az: -90, yaw: 1.57 },
  { id: 'bajra', name: 'Monumen Bajra Sandhi', short: 'Bajra Sandhi', cat: 'kota', desc: 'Monumen perjuangan rakyat Bali berbentuk genta di Renon, Denpasar.', x: 240, z: -330, r: 85, ax: 240, az: -258, yaw: Math.PI },
  { id: 'ubud', name: 'Puri Saren Ubud', short: 'Ubud', cat: 'wisata', desc: 'Istana Ubud, pusat seni tari dan lukis Bali.', x: -60, z: -790, r: 62, ax: -56, az: -748, yaw: Math.PI },
  { id: 'tegallalang', name: 'Sawah Terasering Tegallalang', short: 'Tegallalang', cat: 'alam', desc: 'Sawah berundak dengan sistem irigasi subak.', x: 190, z: -900, r: 100, ax: 138, az: -900, yaw: 1.57 },
  { id: 'ulundanu', name: 'Pura Ulun Danu Beratan', short: 'Ulun Danu', cat: 'pura', desc: 'Pura meru yang seolah terapung di Danau Beratan, Bedugul.', x: -400, z: -1260, r: 90, ax: -362, az: -1214, yaw: -2.7 },
  { id: 'tamanayun', name: 'Pura Taman Ayun', short: 'Taman Ayun', cat: 'pura', desc: 'Pura kerajaan Mengwi yang dikelilingi kolam dan deretan meru.', x: -330, z: -790, r: 75, ax: -330, az: -722, yaw: Math.PI },
  { id: 'lempuyang', name: 'Pura Lempuyang', short: 'Lempuyang', cat: 'pura', desc: 'Gerbang Surga: candi bentar yang membingkai Gunung Agung.', x: 820, z: -950, r: 75, ax: 820, az: -902, yaw: Math.PI },
  { id: 'dealer', name: 'Dealer Mobil Sport Bali', short: 'Dealer Sport', cat: 'kota', desc: 'Showroom mobil sport di Sunset Road dengan puluhan mobil sport yang bisa langsung dinaiki.', x: -320, z: 80, r: 55, ax: -320, az: 80, yaw: -1.57 },
  { id: 'canggu', name: 'Pantai Canggu', short: 'Canggu', cat: 'pantai', desc: 'Pantai peselancar dengan kafe dan hotel butik di pesisir barat Bali.', x: -560, z: -500, r: 70, ax: -560, az: -500, yaw: 0.8 },
  { id: 'kerobokan', name: 'Kerobokan', short: 'Kerobokan', cat: 'kota', desc: 'Kawasan peselancar dan desa di utara Canggu.', x: -520, z: -420, r: 60, ax: -520, az: -420, yaw: 0.8 },
  { id: 'seminyak', name: 'Seminyak', short: 'Seminyak', cat: 'pantai', desc: 'Area butik, restoran, dan beach club yang ramai di tepi pantai.', x: -440, z: -120, r: 55, ax: -440, az: -120, yaw: -1.2 },
  { id: 'legian', name: 'Legian', short: 'Legian', cat: 'pantai', desc: 'Pantai dengan jalur pejalan kaki dan deretan warung di antara Kuta dan Seminyak.', x: -400, z: -30, r: 50, ax: -400, az: -30, yaw: -1.2 },
  { id: 'geger', name: 'Pantai Geger', short: 'Geger', cat: 'pantai', desc: 'Pantai tenang dengan pasir dan ombak yang bersahabat.', x: -400, z: 170, r: 55, ax: -400, az: 170, yaw: -1.2 },
  { id: 'kintamani', name: 'Kintamani', short: 'Kintamani', cat: 'alam', desc: 'Dataran tinggi dengan perkebunan kopi dan pemandangan kaldera Gunung Batur.', x: -330, z: -1150, r: 85, ax: -330, az: -1200, yaw: 0 },
  { id: 'tirtaempul', name: 'Pura Tirta Empul', short: 'Tirta Empul', cat: 'pura', desc: 'Pura mata air suci dengan kolam pemandian di Tampaksiring.', x: 40, z: -800, r: 60, ax: 40, az: -800, yaw: 0 },
  { id: 'goagajah', name: 'Goa Gajah', short: 'Goa Gajah', cat: 'pura', desc: 'Gua bersejarah dengan arca dan kolam pemandian di dekat Ubud.', x: -150, z: -760, r: 50, ax: -150, az: -760, yaw: 0.5 },
  { id: 'gunungkawi', name: 'Candi Gunung Kawi', short: 'Gunung Kawi', cat: 'pura', desc: 'Candi batu kuno di lembah sungai yang tenang.', x: 90, z: -830, r: 55, ax: 90, az: -830, yaw: -1.2 },
  { id: 'tirtagangga', name: 'Tirta Gangga', short: 'Tirta Gangga', cat: 'wisata', desc: 'Taman air kerajaan dengan kolam, patung, dan meru di Karangasem.', x: 980, z: -560, r: 70, ax: 980, az: -560, yaw: -1.2 },
  { id: 'goalah', name: 'Goa Lawah', short: 'Goa Lawah', cat: 'pura', desc: 'Pura Goa Lawah dengan gua kelelawar raksasa di pesisir timur & dermaga Kusamba.', x: 700, z: -180, r: 55, ax: 700, az: -180, yaw: 1.2 },
  { id: 'kertagosa', name: 'Kerta Gosa', short: 'Kerta Gosa', cat: 'wisata', desc: 'Bale Kerta Gosa dengan langit-langit lukis tradisional di Klungkung.', x: 600, z: 100, r: 55, ax: 600, az: 100, yaw: -1.2 },
  { id: 'besakih', name: 'Pura Besakih', short: 'Besakih', cat: 'pura', desc: 'Pura terbesar dan tersuci di Bali di lereng Gunung Agung.', x: 700, z: -1000, r: 85, ax: 700, az: -1000, yaw: Math.PI },
  { id: 'gunungagung', name: 'Gunung Agung', short: 'Gunung Agung', cat: 'alam', desc: 'Gunung tertinggi di Bali dengan pemandangan spektakuler seluruh pulau dan Selat Lombok.', x: 720, z: -1150, r: 90, ax: 720, az: -1150, yaw: Math.PI },

  // ---- Bali Timur (Karangasem)
  { id: 'padangbai', name: 'Pelabuhan Padang Bai', short: 'Padang Bai', cat: 'pantai', desc: 'Pelabuhan penyeberangan ferry ke Lombok & Nusa Penida dengan teluk Blue Lagoon.', x: 1180, z: -435, r: 80, ax: 1165, az: -435, yaw: 1.4 },
  { id: 'candidasa', name: 'Pantai Candidasa', short: 'Candidasa', cat: 'pantai', desc: 'Kawasan pesisir tenang di Karangasem dengan laguna teratai dan perbukitan hijau.', x: 1335, z: -610, r: 75, ax: 1320, az: -600, yaw: 1.1 },
  { id: 'tamanujung', name: 'Taman Ujung Sukasada', short: 'Taman Ujung', cat: 'wisata', desc: 'Istana air bersejarah Kerajaan Karangasem berlatar laut dan Gunung Agung.', x: 1470, z: -870, r: 80, ax: 1445, az: -865, yaw: 1.5 },
  { id: 'amed', name: 'Pantai Amed', short: 'Amed', cat: 'pantai', desc: 'Desa nelayan eksotis dengan pasir hitam vulkanik, perahu jukung, dan taman karang.', x: 1620, z: -1275, r: 80, ax: 1590, az: -1270, yaw: 1.5 },
  { id: 'tulamben', name: 'Tulamben USAT Liberty', short: 'Tulamben', cat: 'pantai', desc: 'Spot menyelam terkenal di pesisir timur laut dengan bangkai kapal bersejarah.', x: 1380, z: -1620, r: 80, ax: 1365, az: -1605, yaw: 0.9 },

  // ---- Bali Utara (Buleleng) & Kaldera Tengah
  { id: 'batur', name: 'Gunung & Danau Batur', short: 'Batur', cat: 'alam', desc: 'Kaldera gunung berapi aktif dengan danau luas dan jalur sunrise terbaik.', x: 195, z: -1490, r: 105, ax: 120, az: -1430, yaw: 0.6 },
  { id: 'tejakula', name: 'Pantai Tejakula', short: 'Tejakula', cat: 'pantai', desc: 'Pesisir utara yang damai terkenal dengan kebun jeruk dan garam laut alami.', x: 685, z: -2025, r: 85, ax: 680, az: -2000, yaw: 0 },
  { id: 'sekumpul', name: 'Air Terjun Sekumpul', short: 'Sekumpul', cat: 'alam', desc: 'Deretan air terjun kembar tinggi di lembah hutan tropis Buleleng.', x: 55, z: -1830, r: 85, ax: 55, az: -1815, yaw: 0 },
  { id: 'singaraja', name: 'Kota Singaraja', short: 'Singaraja', cat: 'kota', desc: 'Ibu kota Kabupaten Buleleng yang bersejarah di pesisir utara Bali.', x: -260, z: -2140, r: 95, ax: -260, az: -2120, yaw: -1.57 },
  { id: 'lovina', name: 'Pantai Lovina', short: 'Lovina', cat: 'pantai', desc: 'Pantai tenang berombak lembut dengan monumen lumba-lumba dan perahu pagi.', x: -690, z: -2075, r: 90, ax: -690, az: -2050, yaw: 0 },
  { id: 'danaubuyan', name: 'Danau Buyan & Tamblingan', short: 'Danau Kembar', cat: 'alam', desc: 'Dua danau pegunungan sejuk yang dikelilingi hutan lindung Wanagiri.', x: -740, z: -1460, r: 95, ax: -700, az: -1355, yaw: -0.4 },
  { id: 'pemuteran', name: 'Pantai Pemuteran', short: 'Pemuteran', cat: 'pantai', desc: 'Teluk tenang dengan konservasi terumbu karang dan dermaga ke Pulau Menjangan.', x: -1790, z: -2030, r: 90, ax: -1790, az: -2010, yaw: 0 },

  // ---- Bali Barat (Jembrana & Tabanan Barat)
  { id: 'tnbb', name: 'Taman Nasional Bali Barat', short: 'Bali Barat', cat: 'alam', desc: 'Hutan hujan, sabana, dan habitat asli Jalak Bali di ujung barat pulau.', x: -2120, z: -1910, r: 100, ax: -2120, az: -1895, yaw: -1.5 },
  { id: 'gilimanuk', name: 'Pelabuhan Gilimanuk', short: 'Gilimanuk', cat: 'kota', desc: 'Gerbang barat Bali di tepi Selat Bali menuju Banyuwangi, Jawa Timur.', x: -2420, z: -1845, r: 95, ax: -2395, az: -1845, yaw: -1.57 },
  { id: 'menjangan', name: 'Pulau Menjangan', short: 'Menjangan', cat: 'nusa', desc: 'Pulau kecil suci di Taman Nasional Bali Barat dengan dinding karang dan rusa liar.', x: -2300, z: -2385, r: 95, ax: -2295, az: -2335, yaw: 0 },
  { id: 'negara', name: 'Kota Negara', short: 'Negara', cat: 'kota', desc: 'Pusat Kabupaten Jembrana yang terkenal dengan tradisi balap kerbau Makepung.', x: -1940, z: -1370, r: 95, ax: -1930, az: -1360, yaw: 0.7 },
  { id: 'medewi', name: 'Pantai Medewi', short: 'Medewi', cat: 'pantai', desc: 'Ombak panjang favorit peselancar di jalur selatan Jembrana.', x: -1580, z: -1090, r: 80, ax: -1570, az: -1080, yaw: -0.9 },
  { id: 'balian', name: 'Pantai Balian', short: 'Balian', cat: 'pantai', desc: 'Muara sungai dan pantai tebing tenang di pesisir barat Tabanan.', x: -1275, z: -875, r: 80, ax: -1265, az: -865, yaw: -0.9 },
  { id: 'jatiluwih', name: 'Sawah Jatiluwih', short: 'Jatiluwih', cat: 'alam', desc: 'Hamparan sawah terasering raksasa warisan dunia UNESCO di kaki Gunung Batukaru.', x: -670, z: -1080, r: 95, ax: -660, az: -1060, yaw: 0.3 },

  // ---- Nusa Lembongan, Nusa Ceningan & Nusa Penida
  { id: 'jungutbatu', name: 'Jungut Batu (Lembongan)', short: 'Jungut Batu', cat: 'nusa', desc: 'Pantai dermaga utama Nusa Lembongan dengan pemandangan langsung ke Gunung Agung.', x: 1410, z: 310, r: 75, ax: 1415, az: 315, yaw: -1.3 },
  { id: 'devilstear', name: "Devil's Tear (Lembongan)", short: 'Devils Tear', cat: 'nusa', desc: 'Tebing karang dramatic tempat ombak menghantam dan menyemburkan kabut pelangi.', x: 1380, z: 420, r: 65, ax: 1405, az: 415, yaw: -1.5 },
  { id: 'bluelagoon', name: 'Blue Lagoon (Ceningan)', short: 'Ceningan', cat: 'nusa', desc: 'Tebing biru toska di Nusa Ceningan, terhubung ke Lembongan lewat Jembatan Kuning.', x: 1585, z: 645, r: 70, ax: 1570, az: 635, yaw: 1.1 },
  { id: 'toyapakeh', name: 'Pelabuhan Toyapakeh', short: 'Toyapakeh', cat: 'nusa', desc: 'Dermaga utama Nusa Penida untuk fast boat dari Sanur dan Nusa Lembongan.', x: 1785, z: 470, r: 80, ax: 1785, az: 475, yaw: -1.2 },
  { id: 'crystalbay', name: 'Crystal Bay (Penida)', short: 'Crystal Bay', cat: 'nusa', desc: 'Teluk berair sebening kristal di barat Nusa Penida, favorit snorkeling dan sunset.', x: 1745, z: 635, r: 75, ax: 1765, az: 630, yaw: -1.57 },
  { id: 'brokenbeach', name: 'Broken Beach (Penida)', short: 'Broken Beach', cat: 'nusa', desc: 'Lengkung tebing batu alami di atas laut biru dan kolam Angel’s Billabong.', x: 1790, z: 770, r: 75, ax: 1810, az: 765, yaw: -1.5 },
  { id: 'kelingking', name: 'Pantai Kelingking', short: 'Kelingking', cat: 'nusa', desc: 'Ikon Nusa Penida: tebing kapur menyerupai T-Rex dengan pasir putih di bawahnya.', x: 1885, z: 905, r: 85, ax: 1900, az: 885, yaw: -2.4 },
  { id: 'goagiriputri', name: 'Pura Goa Giri Putri', short: 'Goa Giri Putri', cat: 'nusa', desc: 'Pura suci di dalam gua kapur raksasa di pesisir timur Nusa Penida.', x: 2240, z: 590, r: 75, ax: 2225, az: 585, yaw: 1.3 },
  { id: 'teletubbies', name: 'Bukit Teletubbies', short: 'Teletubbies', cat: 'nusa', desc: 'Perbukitan hijau bergelombang di pedalaman Nusa Penida yang sangat fotogenik.', x: 2190, z: 855, r: 85, ax: 2180, az: 845, yaw: 0.4 },
  { id: 'atuh', name: 'Pantai Atuh & Diamond', short: 'Diamond Beach', cat: 'nusa', desc: 'Tebing karang menjulang dan teluk pasir putih zamrud di ujung timur Nusa Penida.', x: 2350, z: 785, r: 85, ax: 2325, az: 780, yaw: 1.5 },
  { id: 'sampalan', name: 'Pelabuhan Sampalan', short: 'Sampalan', cat: 'nusa', desc: 'Pelabuhan ferry utara Nusa Penida yang terhubung ke Padang Bai dan Kusamba.', x: 2115, z: 440, r: 80, ax: 2115, az: 455, yaw: 0 },
]

export const placeById = (id: string) => PLACES.find((p) => p.id === id)!

// ------------------------------------------------------------------ dataran yang diratakan
interface Pad { x: number; z: number; hx: number; hz: number; blend: number; h?: number }
const PADS: Pad[] = [
  // Pad original
  { x: RUNWAY.x, z: RUNWAY.z, hx: 366, hz: 44, blend: 26, h: 4.2 },
  { x: -200, z: 205, hx: 165, hz: 62, blend: 24, h: 4.2 },
  { x: -225, z: 912, hx: 78, hz: 72, blend: 50, h: 62 },
  { x: -948, z: 1070, hx: 34, hz: 26, blend: 26, h: 46 },
  { x: -880, z: 1097, hx: 26, hz: 25, blend: 24, h: 45 },
  { x: -896, z: 1061, hx: 26, hz: 13, blend: 18, h: 45.7 },
  { x: 240, z: -330, hx: 78, hz: 78, blend: 30, h: 7 },
  { x: -60, z: -790, hx: 43, hz: 38, blend: 34, h: 25.4 },
  { x: -330, z: -790, hx: 64, hz: 60, blend: 36, h: 22.2 },
  { x: 820, z: -950, hx: 40, hz: 40, blend: 50, h: 92 },
  { x: -400, z: -1232, hx: 60, hz: 34, blend: 30, h: 71.5 },
  { x: 610, z: 930, hx: 40, hz: 80, blend: 30, h: 4 },
  { x: 610, z: 590, hx: 22, hz: 32, blend: 20, h: 3.6 },
  { x: 472, z: 838, hx: 18, hz: 16, blend: 18, h: 4.5 },
  { x: 230, z: 1005, hx: 48, hz: 28, blend: 24 },
  { x: -160, z: 1244, hx: 36, hz: 14, blend: 18, h: 2.8 },
  { x: -656, z: 814, hx: 22, hz: 22, blend: 30, h: 12.5 },
  { x: -810, z: 930, hx: 20, hz: 20, blend: 26, h: 18.0 },
  { x: 390, z: -120, hx: 46, hz: 36, blend: 20, h: 6 },
  { x: 90, z: -160, hx: 55, hz: 42, blend: 20, h: 6 },
  // Pad baru kota/pelabuhan Full Bali & Nusa
  { x: -260, z: -2140, hx: 65, hz: 45, blend: 30, h: 6 },
  { x: -690, z: -2060, hx: 55, hz: 38, blend: 26, h: 5 },
  { x: -2400, z: -1845, hx: 55, hz: 45, blend: 26, h: 4.5 },
  { x: -1940, z: -1360, hx: 60, hz: 45, blend: 30, h: 8 },
  { x: 1180, z: -435, hx: 45, hz: 36, blend: 22, h: 4.2 },
  { x: 1470, z: -870, hx: 50, hz: 42, blend: 24, h: 6 },
  { x: 1785, z: 470, hx: 36, hz: 30, blend: 20, h: 4.5 },
  { x: 2115, z: 440, hx: 36, hz: 30, blend: 20, h: 4.5 },
  { x: 1410, z: 310, hx: 32, hz: 28, blend: 20, h: 4.2 },
]

function elevation(x: number, z: number, islandIdx: number) {
  if (islandIdx === 1) {
    // Nusa Lembongan
    const d = Math.hypot((x - 1475) / 115, (z - 365) / 110)
    return 5 + Math.max(0, 1 - d) * 24 + fbm(x / 110, z / 110) * 5
  }
  if (islandIdx === 2) {
    // Nusa Ceningan
    const d = Math.hypot((x - 1565) / 80, (z - 630) / 65)
    return 7 + Math.max(0, 1 - d) * 28 + fbm(x / 90, z / 90) * 5
  }
  if (islandIdx === 3) {
    // Nusa Penida: dataran kapur tinggi bergelombang (Bukit Teletubbies & tebing selatan)
    const d = Math.hypot((x - 2070) / 360, (z - 720) / 290)
    let e = 22 + Math.max(0, 1 - d * 0.85) * 62
    e += 18 * Math.exp(-((x - 2190) ** 2 + (z - 855) ** 2) / (2 * 95 * 95)) // Teletubbies
    e += 14 * Math.exp(-((x - 1885) ** 2 + (z - 905) ** 2) / (2 * 60 * 60)) // Kelingking ridge
    e += fbm(x / 120, z / 120) * 14
    return e
  }
  if (islandIdx === 4) {
    // Pulau Menjangan
    const d = Math.hypot((x + 2300) / 100, (z + 2385) / 65)
    return 4 + Math.max(0, 1 - d) * 12 + fbm(x / 80, z / 80) * 2.5
  }

  // Pulau utama Bali
  let e = 4.4
  // Semenanjung Bukit (lama)
  const ex = (x + 300) / 760, ez = (z - 1010) / 380
  let bukit = 1 - smooth(0.55, 1.0, Math.hypot(ex, ez))
  bukit *= 1 - smooth(300, 500, x)
  e += bukit * 38
  e += 24 * Math.exp(-((x + 225) ** 2 + (z - 912) ** 2) / (2 * 120 * 120))
  // Punggung pegunungan tengah (Barat–Timur) melandai kembali ke pantai utara!
  const northRidge = smooth(-430, -1300, z) * (1 - smooth(-1580, -2100, z))
  e += northRidge * 68
  // Gunung Agung (kerucut vulkanik ikonik Bali Timur)
  e += 118 * Math.exp(-((x - 980) ** 2 + (z + 1290) ** 2) / (2 * 240 * 240))
  // Gunung Batur & Kaldera
  e += 65 * Math.exp(-((x - 135) ** 2 + (z + 1480) ** 2) / (2 * 165 * 165))
  // Perbukitan timur (Lempuyang)
  e += 56 * Math.exp(-((x - 840) ** 2 + (z + 980) ** 2) / (2 * 210 * 210))
  // Gunung Batukaru (Tabanan Tengah-Barat)
  e += 84 * Math.exp(-((x + 740) ** 2 + (z + 1220) ** 2) / (2 * 220 * 220))
  // Perbukitan Bali Barat (Jembrana)
  e += 52 * Math.exp(-((x + 1580) ** 2 + (z + 1560) ** 2) / (2 * 300 * 300))
  e += 26 * Math.exp(-((x + 2060) ** 2 + (z + 1780) ** 2) / (2 * 220 * 220))
  // Ujung tebing Uluwatu
  e += 20 * Math.exp(-((x + 930) ** 2 + (z - 1060) ** 2) / (2 * 130 * 130))
  // Tebing rendah Tanah Lot
  e -= 5 * Math.exp(-((x + 860) ** 2 + (z + 640) ** 2) / (2 * 120 * 120))
  // Dataran rendah pantai utara (Singaraja/Lovina/Pemuteran) & barat (Negara)
  const northCoast = smooth(-1850, -2120, z)
  const westCoast = smooth(-1750, -2120, x) * smooth(-1100, -1450, z)
  e = lerp(e, 7.5, clamp(northCoast * 0.65, 0, 0.72))
  e = lerp(e, 6.5, clamp(westCoast * 0.5, 0, 0.55))
  // Tekstur bukit
  e += fbm(x / 170, z / 170) * (bukit * 7 + northRidge * 22 + 5)
  return e
}

function cliffness(x: number, z: number, islandIdx: number) {
  if (islandIdx === 3) {
    // Tebing curam di selatan & barat Nusa Penida (Kelingking, Broken Beach, Atuh)
    const harborGap =
      Math.exp(-((x - 1765) ** 2 + (z - 455) ** 2) / (2 * 70 * 70)) +
      Math.exp(-((x - 2115) ** 2 + (z - 425) ** 2) / (2 * 70 * 70)) +
      Math.exp(-((x - 1735) ** 2 + (z - 630) ** 2) / (2 * 55 * 55))
    return clamp(0.88 - harborGap * 0.85, 0.1, 0.92)
  }
  if (islandIdx === 1) {
    // Devil's Tear bertebing, pantai utara landai
    return clamp(smooth(340, 440, z) * 0.8, 0.05, 0.85)
  }
  if (islandIdx === 2) return 0.68
  if (islandIdx === 4) return 0.25

  let west = smooth(690, 800, z) * (1 - smooth(-420, -330, x))
  west *= 1 - 0.85 * Math.exp(-((x + 685) ** 2 + (z - 796) ** 2) / (2 * 48 * 48))
  west *= 1 - 0.8 * Math.exp(-((x + 840) ** 2 + (z - 915) ** 2) / (2 * 44 * 44))
  const south = smooth(1080, 1150, z) * (1 - smooth(380, 520, x))
  const tl = Math.exp(-((x + 890) ** 2 + (z + 640) ** 2) / (2 * 110 * 110))
  return clamp(Math.max(west, south, tl * 1.4), 0, 1)
}

function baseHeight(x: number, z: number) {
  const { sd, idx } = coastSDInfo(x, z)
  const cl = cliffness(x, z, idx)
  const d = sd + noise(x / 55, z / 55) * (6 + cl * 8) + noise(x / 19, z / 19) * (1.5 + cl * 3)
  const e = elevation(x, z, idx)
  let h: number
  if (d < 0) {
    h = lerp(Math.max(-15, d * 0.075), Math.max(-15, -1.2 + d * 0.2), cl)
  } else {
    const beach = d < 30 ? d * 0.085 : lerp(2.55, e, smooth(30, 210, d))
    const cliff = lerp(-0.6, e, smooth(0, 17, d))
    h = lerp(beach, cliff, cl)
    // Pandawa: hamparan pasir lalu dinding tebing
    if (idx === 0) {
      const p = Math.exp(-(((x - 190) / 120) ** 4))
      if (z > 1080 && p > 0.02) {
        const pan = d < 62 ? Math.min(2.8, d * 0.07) : lerp(2.8, e, smooth(62, 80, d))
        h = lerp(h, pan, p)
      }
      // Melasti: koridor tebing kapur membelah turun ke pantai berpasir
      const pm = Math.exp(-(((x + 160) / 30) ** 4))
      if (z > 1130 && pm > 0.02) {
        const mel = d < 58 ? Math.min(2.8, d * 0.065) : lerp(2.8, e, smooth(58, 92, d))
        h = lerp(h, mel, pm)
      }
    }
  }
  // Batu karang Tanah Lot + jalur pasir saat surut
  const ir = Math.hypot(x - ISLET.x, z - ISLET.z)
  if (ir < 60) h = Math.max(h, lerp(ISLET.h, -3, smooth(ISLET.r - 7, ISLET.r + 4, ir)))
  const cx = -906, cz = -628
  const t = clamp(((x - ISLET.x) * (cx - ISLET.x) + (z - ISLET.z) * (cz - ISLET.z)) / ((cx - ISLET.x) ** 2 + (cz - ISLET.z) ** 2), 0, 1)
  const cd = Math.hypot(x - lerp(ISLET.x, cx, t), z - lerp(ISLET.z, cz, t))
  if (cd < 26) h = Math.max(h, lerp(0.55, -3, smooth(9, 26, cd)))
  // Jalan turun dari parkiran Tanah Lot ke pantai
  {
    const ax = -866, az = -641
    const u = clamp(((x - ax) * (cx - ax) + (z - az) * (cz - az)) / ((cx - ax) ** 2 + (cz - az) ** 2), 0, 1)
    const pd = Math.hypot(x - lerp(ax, cx, u), z - lerp(az, cz, u))
    if (pd < 24 && u > 0.02) h = lerp(lerp(elevation(ax, az, 0), 0.55, u), h, smooth(7, 24, pd))
  }
  // Danau-danau vulkanik Bali
  const lakes = [LAKE, LAKE_BATUR, LAKE_BUYAN, LAKE_TAMBLINGAN]
  for (const lk of lakes) {
    const lr = Math.hypot(x - lk.x, z - lk.z)
    if (lr < lk.r + 90) {
      const bowl = lr < lk.r ? lerp(lk.y - 7, lk.y - 0.4, smooth(lk.r - 45, lk.r, lr)) : lk.y - 0.4 + (lr - lk.r) * 0.12
      h = lerp(bowl, h, smooth(lk.r + 20, lk.r + 90, lr))
    }
  }
  return h
}
for (const p of PADS) if (p.h === undefined) p.h = elevation(p.x, p.z, 0)

function paddedHeight(x: number, z: number) {
  let h = baseHeight(x, z)
  for (const p of PADS) {
    const dx = Math.max(0, Math.abs(x - p.x) - p.hx)
    const dz = Math.max(0, Math.abs(z - p.z) - p.hz)
    if (dx > p.blend || dz > p.blend) continue
    const d = Math.hypot(dx, dz)
    if (d < p.blend) h = lerp(p.h!, h, smooth(0, p.blend, d))
  }
  return h
}

// ------------------------------------------------------------------ jaringan jalan
export type RoadKind = 'raya' | 'jalan' | 'tol'
export const HALF: Record<RoadKind, number> = { raya: 8, jalan: 4.6, tol: 12.4 }
export type Zone = 'kota' | 'desa' | 'wisata' | 'sawah' | 'bukit' | 'none'

const NODES: Record<string, [number, number]> = {
  // Node original Bali Selatan & Tengah
  TL: [-836, -664], CGU: [-560, -500], SEM: [-372, -250], KUT: [-330, 40], SIM: [-110, 50],
  DPS: [240, -215], UJ: [200, -520], UBD: [0, -740], TGL: [112, -900], BDG: [-330, -1200],
  MGW: [-330, -690], SAN: [640, -120], BNH: [402, 92], NR: [60, 110], APT: [-110, 130],
  TW: [66, 400], KDG: [-216, 438], JB: [-60, 580], GWK: [-120, 800], PDT: [-560, 880],
  DRM: [-656, 814], PDG: [-810, 930], ULU: [-840, 1040], MLT: [-160, 1126], MLB: [-160, 1222],
  KMP: [165, 965], PND: [186, 1184], SWG: [415, 1110], NSD: [510, 920], TJB: [610, 640], TBN: [602, 584],
  TC: [330, 424], TN: [402, 206], TS: [490, 806],
  LPY: [820, -860], EST: [900, -520],
  MIN: [-440, -120], LEG: [-400, -30], GEG: [-400, 170],
  TEP: [40, -800], GGA: [-150, -760], GKW: [90, -830],
  TGA: [980, -560], GOL: [700, -180], KRT: [600, 100],
  BES: [700, -1000], AGG: [720, -1150],

  // Node baru Bali Timur (Karangasem)
  PBY: [1165, -435], CDS: [1320, -605], AML: [1380, -860], TMU: [1455, -865],
  AMD: [1590, -1270], TLB: [1365, -1605],

  // Node baru Bali Utara (Buleleng) & Kaldera Tengah
  BTR: [120, -1430], TJK: [680, -2005], SKP: [55, -1815], SGR: [-260, -2125],
  LVN: [-690, -2055], SRR: [-1140, -2000], PMT: [-1790, -2015], BYN: [-695, -1355],

  // Node baru Bali Barat (Jembrana & Tabanan Barat)
  TNBB: [-2120, -1895], GLM: [-2395, -1845], NGR: [-1930, -1360], MDW: [-1570, -1080],
  BLN: [-1265, -865], JTL: [-660, -1060],

  // Node baru Nusa Lembongan & Nusa Ceningan (terhubung Jembatan Kuning!)
  LMB_J: [1415, 315], LMB_D: [1410, 415], LMB_N: [1525, 486],
  CNG_N: [1540, 558], CNG_B: [1575, 635],

  // Node baru Nusa Penida (lingkar penuh pulau!)
  PNP_T: [1785, 475], PNP_S: [2115, 455], PNP_G: [2225, 585],
  PNP_A: [2325, 780], PNP_TL: [2180, 845], PNP_K: [1900, 885],
  PNP_BR: [1810, 765], PNP_C: [1765, 630],
}

type EdgeDef = [string, string, RoadKind, Zone, string, ...[number, number][]]
const EDGES: EdgeDef[] = [
  // ---- Bali Selatan & Tengah (duplikat lama sudah dibersihkan!)
  ['TL', 'CGU', 'jalan', 'sawah', 'Jl. Raya Tanah Lot', [-740, -640], [-650, -560]],
  ['CGU', 'SEM', 'jalan', 'wisata', 'Jl. Raya Canggu', [-500, -400], [-430, -330]],
  ['SEM', 'KUT', 'jalan', 'wisata', 'Jl. Pantai Kuta', [-352, -150], [-338, -60]],
  ['KUT', 'SIM', 'raya', 'kota', 'Jl. Sunset Road', [-220, 20]],
  ['SEM', 'DPS', 'raya', 'kota', 'Jl. Gatot Subroto', [-200, -230], [40, -270]],
  ['SIM', 'DPS', 'raya', 'kota', 'Jl. Teuku Umar', [-20, -60], [110, -90], [210, -140]],
  ['DPS', 'SAN', 'raya', 'kota', 'Jl. Hang Tuah', [400, -200], [540, -170]],
  ['SAN', 'BNH', 'raya', 'kota', 'Bypass Ngurah Rai', [610, -10], [510, 60]],
  ['BNH', 'NR', 'raya', 'kota', 'Bypass Ngurah Rai', [290, 70], [160, 80]],
  ['NR', 'SIM', 'raya', 'kota', 'Bypass Ngurah Rai', [-20, 100]],
  ['NR', 'TW', 'raya', 'none', 'Bypass Ngurah Rai', [70, 200], [72, 300]],
  ['NR', 'APT', 'raya', 'none', 'Jl. Airport Ngurah Rai', [-20, 140]],
  ['APT', 'KUT', 'jalan', 'kota', 'Jl. Raya Tuban', [-210, 120], [-300, 100]],
  ['TW', 'JB', 'raya', 'kota', 'Jl. Raya Jimbaran', [40, 480]],
  ['JB', 'KDG', 'jalan', 'wisata', 'Jl. Pantai Kedonganan', [-136, 568], [-192, 508]],
  ['KDG', 'TW', 'jalan', 'wisata', 'Jl. Pantai Kedonganan', [-140, 418], [-30, 398]],
  ['JB', 'GWK', 'raya', 'desa', 'Jl. Raya Uluwatu', [-120, 660], [-90, 730]],
  ['JB', 'DRM', 'jalan', 'desa', 'Jl. Raya Pecatu', [-260, 660], [-470, 750]],
  ['GWK', 'PDT', 'jalan', 'bukit', 'Jl. Raya Uluwatu', [-250, 790], [-400, 840]],
  ['PDT', 'DRM', 'jalan', 'wisata', 'Jl. New Kuta Raya', [-565, 815]],
  ['DRM', 'PDG', 'jalan', 'wisata', 'Jl. Labuan Sait', [-736, 862]],
  ['PDG', 'ULU', 'jalan', 'wisata', 'Jl. Labuan Sait', [-870, 976]],
  ['PDT', 'ULU', 'jalan', 'bukit', 'Jl. Raya Uluwatu', [-690, 960]],
  ['ULU', 'MLT', 'jalan', 'bukit', 'Jl. Pantai Selatan', [-690, 1090], [-420, 1122]],
  ['MLT', 'PND', 'jalan', 'bukit', 'Jl. Pantai Selatan', [-20, 1120], [120, 1142]],
  ['GWK', 'MLT', 'jalan', 'desa', 'Jl. Melasti Ungasan', [-145, 960]],
  ['MLT', 'MLB', 'jalan', 'wisata', 'Jl. Pantai Melasti', [-126, 1152], [-192, 1184], [-150, 1212]],
  ['GWK', 'KMP', 'jalan', 'desa', 'Jl. Raya Kampial', [30, 910]],
  ['KMP', 'PND', 'jalan', 'bukit', 'Jl. Dharmawangsa', [178, 1080]],
  ['KMP', 'NSD', 'jalan', 'desa', 'Jl. Dharmawangsa', [350, 955]],
  ['PND', 'SWG', 'jalan', 'bukit', 'Jl. Pantai Pandawa', [300, 1158]],
  ['SWG', 'NSD', 'jalan', 'wisata', 'Jl. Nusa Dua Selatan', [482, 1020]],
  ['GWK', 'NSD', 'raya', 'desa', 'Bypass Nusa Dua', [-40, 812], [60, 820], [270, 860]],
  ['NSD', 'TJB', 'jalan', 'wisata', 'Jl. Pratama', [580, 860], [616, 760]],
  ['TJB', 'TBN', 'jalan', 'wisata', 'Jl. Pratama Utara', [612, 610]],
  ['TW', 'TC', 'tol', 'none', 'Tol Bali Mandara', [150, 398], [240, 420]],
  ['TC', 'TN', 'tol', 'none', 'Tol Bali Mandara', [390, 370], [404, 290]],
  ['TN', 'BNH', 'raya', 'none', 'Jl. Pelabuhan Benoa', [402, 150]],
  ['TC', 'TS', 'tol', 'none', 'Tol Bali Mandara', [350, 520], [420, 660], [470, 740]],
  ['TS', 'NSD', 'raya', 'none', 'Bypass Nusa Dua', [500, 860]],
  ['DPS', 'UJ', 'raya', 'kota', 'Jl. Raya Batubulan', [338, -226], [382, -310], [318, -430]],
  ['UJ', 'UBD', 'jalan', 'desa', 'Jl. Raya Mas', [130, -600], [50, -680]],
  ['UBD', 'TGL', 'jalan', 'desa', 'Jl. Raya Tegallalang', [70, -800]],
  ['TGL', 'BDG', 'jalan', 'sawah', 'Jl. Raya Kintamani', [70, -1010], [-60, -1120], [-200, -1170]],
  ['BDG', 'MGW', 'jalan', 'sawah', 'Jl. Raya Bedugul', [-420, -1080], [-450, -920], [-430, -770]],
  ['MGW', 'UBD', 'jalan', 'desa', 'Jl. Raya Sayan', [-220, -670], [-110, -720]],
  ['MGW', 'CGU', 'jalan', 'sawah', 'Jl. Raya Mengwi', [-420, -630], [-490, -560]],
  ['MGW', 'SEM', 'raya', 'desa', 'Jl. Raya Kapal', [-300, -560], [-330, -400]],
  ['UJ', 'LPY', 'jalan', 'sawah', 'Jl. Raya Gianyar', [360, -590], [520, -700], [680, -770]],
  ['LPY', 'EST', 'jalan', 'sawah', 'Jl. Raya Karangasem', [930, -790], [960, -650]],
  ['EST', 'SAN', 'raya', 'desa', 'Bypass IB Mantra', [800, -430], [700, -290]],
  ['SEM', 'MIN', 'jalan', 'wisata', 'Jl. Raya Seminyak', [-500, -220], [-470, -170]],
  ['MIN', 'LEG', 'jalan', 'wisata', 'Jl. Pantai Seminyak', [-420, -80]],
  ['KUT', 'LEG', 'jalan', 'kota', 'Jl. Legian', [-360, -10]],
  ['KUT', 'GEG', 'jalan', 'kota', 'Jl. Raya Geger', [-360, 110]],
  ['UBD', 'TEP', 'jalan', 'desa', 'Jl. Raya Tampaksiring', [20, -770]],
  ['TEP', 'GKW', 'jalan', 'desa', 'Jl. Raya Gunung Kawi', [70, -815]],
  ['MGW', 'GGA', 'jalan', 'desa', 'Jl. Raya Goa Gajah', [-220, -730]],
  ['UBD', 'GGA', 'jalan', 'desa', 'Jl. Raya Ubud–Goa Gajah', [-80, -750]],
  ['EST', 'TGA', 'jalan', 'desa', 'Jl. Raya Karangasem', [940, -540]],
  ['SAN', 'GOL', 'jalan', 'desa', 'Jl. Raya Goa Lawah', [680, -150]],
  ['SAN', 'KRT', 'jalan', 'desa', 'Jl. Raya Klungkung', [630, 0]],
  ['LPY', 'BES', 'jalan', 'sawah', 'Jl. Raya Besakih', [780, -930], [740, -970]],
  ['BES', 'AGG', 'jalan', 'sawah', 'Jl. Raya Gunung Agung', [710, -1080]],

  // ---- Lingkar Bali Timur (Karangasem)
  ['GOL', 'PBY', 'raya', 'desa', 'Bypass Kusamba–Padang Bai', [920, -280], [1080, -390]],
  ['EST', 'PBY', 'raya', 'desa', 'Jl. Raya Manggis', [1040, -490]],
  ['PBY', 'CDS', 'raya', 'wisata', 'Jl. Raya Candidasa', [1240, -520]],
  ['CDS', 'AML', 'raya', 'kota', 'Jl. Raya Amlapura', [1355, -735]],
  ['AML', 'TMU', 'jalan', 'wisata', 'Jl. Taman Ujung', [1420, -865]],
  ['TGA', 'AML', 'jalan', 'desa', 'Jl. Raya Tirta Gangga–Amlapura', [1180, -710]],
  ['LPY', 'TGA', 'jalan', 'sawah', 'Jl. Raya Abang', [920, -710]],
  ['AML', 'AMD', 'jalan', 'wisata', 'Jl. Raya Seraya–Amed', [1510, -1050], [1565, -1160]],
  ['TGA', 'AMD', 'jalan', 'sawah', 'Jl. Raya Culik–Amed', [1280, -990], [1460, -1160]],
  ['AMD', 'TLB', 'jalan', 'desa', 'Jl. Raya Tulamben', [1530, -1460]],
  ['TLB', 'TJK', 'raya', 'desa', 'Jl. Raya Kubu–Tejakula', [1110, -1840], [880, -1960]],
  ['BES', 'AML', 'jalan', 'desa', 'Jl. Raya Rendang–Sidemen', [1020, -980], [1200, -920]],

  // ---- Bali Utara (Buleleng) & Lintas Pegunungan Tengah
  ['TGL', 'BTR', 'jalan', 'bukit', 'Jl. Raya Penelokan Kintamani', [120, -1170]],
  ['BTR', 'TJK', 'jalan', 'bukit', 'Jl. Raya Kintamani–Tejakula', [360, -1690], [540, -1880]],
  ['TJK', 'SKP', 'jalan', 'desa', 'Jl. Raya Buleleng Timur', [420, -1940], [220, -1870]],
  ['SKP', 'SGR', 'jalan', 'desa', 'Jl. Raya Sekumpul–Singaraja', [-60, -1980]],
  ['TJK', 'SGR', 'raya', 'kota', 'Jl. Raya Singaraja–Amlapura', [340, -2100], [40, -2150]],
  ['SGR', 'LVN', 'raya', 'wisata', 'Jl. Raya Lovina', [-475, -2110]],
  ['LVN', 'SRR', 'raya', 'kota', 'Jl. Raya Seririt', [-920, -2035]],
  ['SRR', 'PMT', 'raya', 'wisata', 'Jl. Raya Pemuteran', [-1460, -2010]],
  ['PMT', 'TNBB', 'raya', 'none', 'Jl. Raya Bali Barat', [-1955, -1955]],
  ['TNBB', 'GLM', 'raya', 'kota', 'Jl. Raya Cekik–Gilimanuk', [-2260, -1870]],

  // ---- Lintas Pegunungan Danau Kembar & Jatiluwih
  ['BDG', 'BYN', 'jalan', 'sawah', 'Jl. Raya Bedugul–Wanagiri', [-515, -1300]],
  ['BYN', 'LVN', 'jalan', 'bukit', 'Jl. Raya Munduk–Lovina', [-710, -1720]],
  ['BYN', 'SGR', 'jalan', 'bukit', 'Jl. Raya Gitgit–Singaraja', [-480, -1690], [-360, -1940]],
  ['BTR', 'BYN', 'jalan', 'bukit', 'Jl. Raya Catur–Bedugul', [-260, -1420]],
  ['BYN', 'JTL', 'jalan', 'sawah', 'Jl. Raya Batukaru–Jatiluwih', [-680, -1210]],
  ['MGW', 'JTL', 'jalan', 'sawah', 'Jl. Raya Jatiluwih', [-510, -880]],
  ['JTL', 'BLN', 'jalan', 'sawah', 'Jl. Raya Tabanan Barat', [-980, -960]],

  // ---- Bali Barat (Jembrana: Gilimanuk -> Negara -> Medewi -> Balian -> Tanah Lot)
  ['TL', 'BLN', 'raya', 'sawah', 'Jl. Raya Denpasar–Gilimanuk', [-1050, -765]],
  ['BLN', 'MDW', 'raya', 'desa', 'Jl. Raya Pekutatan–Medewi', [-1420, -975]],
  ['MDW', 'NGR', 'raya', 'kota', 'Jl. Raya Negara', [-1755, -1220]],
  ['NGR', 'GLM', 'raya', 'desa', 'Jl. Raya Gilimanuk', [-2175, -1600]],
  ['SRR', 'MDW', 'jalan', 'bukit', 'Jl. Raya Pupuan', [-1320, -1580], [-1460, -1320]],
  ['SRR', 'NGR', 'jalan', 'bukit', 'Jl. Raya Busungbiu–Negara', [-1530, -1720], [-1740, -1540]],

  // ---- Pulau Nusa Lembongan & Nusa Ceningan (+ Jembatan Kuning!)
  ['LMB_J', 'LMB_D', 'jalan', 'wisata', 'Jl. Jungut Batu–Devil Tear', [1395, 365]],
  ['LMB_D', 'LMB_N', 'jalan', 'wisata', 'Jl. Mushroom Bay', [1465, 455]],
  ['LMB_N', 'LMB_J', 'jalan', 'wisata', 'Jl. Raya Lembongan Timur', [1515, 395]],
  ['LMB_N', 'CNG_N', 'jalan', 'wisata', 'Jembatan Kuning (Yellow Bridge)'],
  ['CNG_N', 'CNG_B', 'jalan', 'wisata', 'Jl. Nusa Ceningan', [1555, 598]],

  // ---- Lingkar Penuh Pulau Nusa Penida
  ['PNP_T', 'PNP_S', 'jalan', 'desa', 'Jl. Raya Nusa Penida Utara', [1950, 435]],
  ['PNP_S', 'PNP_G', 'jalan', 'wisata', 'Jl. Raya Goa Giri Putri', [2190, 515]],
  ['PNP_G', 'PNP_A', 'jalan', 'bukit', 'Jl. Raya Pejukutan–Atuh', [2295, 685]],
  ['PNP_A', 'PNP_TL', 'jalan', 'bukit', 'Jl. Bukit Teletubbies', [2260, 825]],
  ['PNP_TL', 'PNP_K', 'jalan', 'bukit', 'Jl. Raya Nusa Penida Selatan', [2045, 895]],
  ['PNP_K', 'PNP_BR', 'jalan', 'wisata', 'Jl. Kelingking–Broken Beach', [1840, 830]],
  ['PNP_BR', 'PNP_C', 'jalan', 'wisata', 'Jl. Broken Beach–Crystal Bay', [1770, 700]],
  ['PNP_C', 'PNP_T', 'jalan', 'wisata', 'Jl. Crystal Bay–Toyapakeh', [1768, 550]],
  // Jalan pintas tengah Nusa Penida
  ['PNP_S', 'PNP_TL', 'jalan', 'desa', 'Jl. Tanglad–Teletubbies', [2145, 650]],
  ['PNP_T', 'PNP_K', 'jalan', 'desa', 'Jl. Sakti–Kelingking', [1855, 680]],
]

export interface Edge {
  id: number
  a: string
  b: string
  kind: RoadKind
  zone: Zone
  name: string
  n: number
  x: Float32Array
  y: Float32Array
  z: Float32Array
  tx: Float32Array
  tz: Float32Array
  s: Float32Array
  len: number
}
export interface RNode { id: string; x: number; y: number; z: number; r: number; edges: Edge[] }
export const nodes: Record<string, RNode> = {}
export const edges: Edge[] = []
const STEP = 5

function catmull(p0: number, p1: number, p2: number, p3: number, t: number) {
  return 0.5 * (2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (3 * p1 - p0 - 3 * p2 + p3) * t * t * t)
}

const TOLL_Y = 9
function isYellowBridge(a: string, b: string) {
  return (a === 'LMB_N' && b === 'CNG_N') || (a === 'CNG_N' && b === 'LMB_N')
}

function buildRoads() {
  for (const id in NODES) {
    const [x, z] = NODES[id]
    let y = Math.max(3.4, paddedHeight(x, z))
    if (id === 'TC') y = TOLL_Y
    if (id === 'PND') y = 7
    if (id === 'MLB') y = 3.1
    if (id === 'TBN') y = 3.6
    if (id === 'TN' || id === 'TS') y = 4.6
    if (id === 'LMB_N' || id === 'CNG_N') y = YELLOW_BRIDGE.y
    nodes[id] = { id, x, y, z, r: 0, edges: [] }
  }
  EDGES.forEach(([a, b, kind, zone, name, ...via], id) => {
    const pts = [NODES[a], ...via, NODES[b]]
    const dense: [number, number][] = []
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[i - 1] ?? [2 * pts[i][0] - pts[i + 1][0], 2 * pts[i][1] - pts[i + 1][1]]
      const p3 = pts[i + 2] ?? [2 * pts[i + 1][0] - pts[i][0], 2 * pts[i + 1][1] - pts[i][1]]
      for (let k = 0; k < 40; k++) {
        dense.push([
          catmull(p0[0], pts[i][0], pts[i + 1][0], p3[0], k / 40),
          catmull(p0[1], pts[i][1], pts[i + 1][1], p3[1], k / 40),
        ])
      }
    }
    dense.push([...NODES[b]])
    const cum = [0]
    for (let i = 1; i < dense.length; i++) cum.push(cum[i - 1] + Math.hypot(dense[i][0] - dense[i - 1][0], dense[i][1] - dense[i - 1][1]))
    const len = cum[cum.length - 1]
    const n = Math.max(4, Math.round(len / STEP) + 1)
    const e: Edge = {
      id, a, b, kind, zone, name, n, len,
      x: new Float32Array(n), y: new Float32Array(n), z: new Float32Array(n),
      tx: new Float32Array(n), tz: new Float32Array(n), s: new Float32Array(n),
    }
    let k = 0
    for (let i = 0; i < n; i++) {
      const s = (len * i) / (n - 1)
      while (k < cum.length - 2 && cum[k + 1] < s) k++
      const t = clamp((s - cum[k]) / (cum[k + 1] - cum[k] || 1), 0, 1)
      e.x[i] = lerp(dense[k][0], dense[k + 1][0], t)
      e.z[i] = lerp(dense[k][1], dense[k + 1][1], t)
      e.s[i] = s
    }
    for (let i = 0; i < n; i++) {
      const i0 = Math.max(0, i - 1), i1 = Math.min(n - 1, i + 1)
      const dx = e.x[i1] - e.x[i0], dz = e.z[i1] - e.z[i0], l = Math.hypot(dx, dz) || 1
      e.tx[i] = dx / l
      e.tz[i] = dz / l
    }
    const ya = nodes[a].y, yb = nodes[b].y
    const bridge = isYellowBridge(a, b)
    let y = Array.from({ length: n }, (_, i) => {
      if (bridge) return YELLOW_BRIDGE.y + Math.sin((i / (n - 1)) * Math.PI) * 0.9
      if (kind === 'tol') {
        const fa = a === 'TC' ? 1 : smooth(40, 150, e.s[i])
        const fb = b === 'TC' ? 1 : smooth(40, 150, len - e.s[i])
        return lerp(lerp(ya, TOLL_Y, fa), yb, 1 - fb)
      }
      return Math.max(3.4, paddedHeight(e.x[i], e.z[i]))
    })
    if (kind !== 'tol' && !bridge) {
      y[0] = ya
      y[n - 1] = yb
      for (let it = 0; it < 90; it++) {
        const y2 = y.slice()
        for (let i = 1; i < n - 1; i++) y2[i] = (y[i - 1] + y[i] * 1.2 + y[i + 1]) / 3.2
        y = y2
      }
      y[0] = ya
      y[n - 1] = yb
      const g = Math.max(0.13, (Math.abs(yb - ya) / len) * 1.15) * STEP
      for (let it = 0; it < 2; it++) {
        for (let i = 1; i < n - 1; i++) y[i] = clamp(y[i], y[i - 1] - g, y[i - 1] + g)
        for (let i = n - 2; i > 0; i--) y[i] = clamp(y[i], y[i + 1] - g, y[i + 1] + g)
      }
      for (let it = 0; it < 6; it++) for (let i = 1; i < n - 1; i++) y[i] = (y[i - 1] + y[i] + y[i + 1]) / 3
    }
    y[0] = ya
    y[n - 1] = yb
    e.y.set(y)
    edges.push(e)
    nodes[a].edges.push(e)
    nodes[b].edges.push(e)
  })
  for (const id in nodes) {
    const es = nodes[id].edges
    nodes[id].r = es.length ? Math.max(...es.map((e) => HALF[e.kind])) * 1.28 : 5
  }
}

// ------------------------------------------------------------------ pencarian jalan terdekat (hash spasial)
const HC = 40
const segHash = new Map<number, number[]>()
const hkey = (cx: number, cz: number) => (cx + 1000) * 10000 + (cz + 1000)
export interface RoadHit { edge: Edge; i: number; t: number; dist: number; side: number; y: number; s: number }
const _hit: RoadHit = { edge: null as unknown as Edge, i: 0, t: 0, dist: 0, side: 0, y: 0, s: 0 }
export function nearestRoad(x: number, z: number, maxR = 38): RoadHit | null {
  const cx = Math.floor(x / HC), cz = Math.floor(z / HC)
  let best = maxR * maxR
  let found = false
  for (let ix = cx - 1; ix <= cx + 1; ix++)
    for (let iz = cz - 1; iz <= cz + 1; iz++) {
      const l = segHash.get(hkey(ix, iz))
      if (!l) continue
      for (const v of l) {
        const e = edges[(v / 4096) | 0]
        const i = v % 4096
        const ax = e.x[i], az = e.z[i], ex = e.x[i + 1] - ax, ez = e.z[i + 1] - az
        const denom = ex * ex + ez * ez || 1
        const t = clamp(((x - ax) * ex + (z - az) * ez) / denom, 0, 1)
        const dx = x - ax - ex * t, dz = z - az - ez * t
        const d = dx * dx + dz * dz
        if (d < best) {
          best = d
          found = true
          _hit.edge = e
          _hit.i = i
          _hit.t = t
          _hit.side = Math.sign(dx * ez - dz * ex)
        }
      }
    }
  if (!found) return null
  const e = _hit.edge
  _hit.dist = Math.sqrt(best)
  _hit.y = lerp(e.y[_hit.i], e.y[_hit.i + 1], _hit.t)
  _hit.s = lerp(e.s[_hit.i], e.s[_hit.i + 1], _hit.t)
  return _hit
}

// ------------------------------------------------------------------ grid ketinggian
export const H = new Float32Array(NX * NZ)
/** bobot tekstur: rumput dihitung sisanya; r=pasir g=batu b=sawah a=tanah/paving */
export const splat = new Uint8Array(NX * NZ * 4)

export function terrainAt(x: number, z: number) {
  const gx = clamp((x - X0) / CELL, 0, NX - 1.001), gz = clamp((z - Z0) / CELL, 0, NZ - 1.001)
  const i = Math.floor(gx), j = Math.floor(gz)
  const fx = gx - i, fz = gz - j
  const a = H[j * NX + i], b = H[j * NX + i + 1], c = H[(j + 1) * NX + i], d = H[(j + 1) * NX + i + 1]
  return fx + fz <= 1 ? a + (b - a) * fx + (c - a) * fz : d + (c - d) * (1 - fx) + (b - d) * (1 - fz)
}

let terTop = 0
export function terraceHeight(x: number, z: number) {
  const u = (x - (TERRACE.x - TERRACE.hx)) / (TERRACE.hx * 2)
  const wob = noise(x / 34, z / 34) * 0.13 + noise(x / 90 + 5, z / 60) * 0.16
  const v = 1 - Math.pow(Math.abs(clamp(u + wob * 0.6, 0, 1) - 0.62) / 0.62, 1.15)
  const depth = clamp(v, 0, 1) * 25
  const q = depth / 1.9
  const f = q - Math.floor(q)
  const stepped = (Math.floor(q) + smooth(0.8, 1, f)) * 1.9
  const edge = Math.min(1, Math.min(TERRACE.hx - Math.abs(x - TERRACE.x), TERRACE.hz - Math.abs(z - TERRACE.z)) / 15)
  const natural = terTop
  return lerp(terrainAt(x, z), natural - stepped, smooth(0, 1, edge))
}
export const inTerrace = (x: number, z: number, pad = 0) => Math.abs(x - TERRACE.x) < TERRACE.hx + pad && Math.abs(z - TERRACE.z) < TERRACE.hz + pad

export const hasWalk = (e: Edge) => e.kind !== 'tol' && !isYellowBridge(e.a, e.b) && (e.zone === 'kota' || e.zone === 'wisata' || e.zone === 'desa' || (e.zone === 'none' && e.kind === 'raya'))

export function groundAt(x: number, z: number, refY = 1e9) {
  let h = inTerrace(x, z) ? terraceHeight(x, z) : terrainAt(x, z)
  const r = nearestRoad(x, z, 15)
  if (r) {
    const hw = HALF[r.edge.kind]
    if (r.edge.kind === 'tol' || isYellowBridge(r.edge.a, r.edge.b)) {
      if (r.dist < hw + 0.5 && refY > r.y - 3) h = Math.max(h, r.y)
    } else if (r.dist < hw + 2.4) {
      h = Math.max(h, r.y + (r.dist > hw ? (hasWalk(r.edge) ? 0.17 : -(r.dist - hw) * 0.25) : 0))
    }
  }
  const tc = nodes.TC
  if (tc && refY > tc.y - 3 && Math.hypot(x - tc.x, z - tc.z) < tc.r) h = Math.max(h, tc.y)
  return h
}

export function zoneAt(x: number, z: number): Zone {
  const r = nearestRoad(x, z, 39)
  return r ? r.edge.zone : 'none'
}

export function reserved(x: number, z: number, pad = 0) {
  for (const p of PADS) if (Math.abs(x - p.x) < p.hx + pad + 4 && Math.abs(z - p.z) < p.hz + pad + 4) return true
  if (inTerrace(x, z, pad + 6)) return true
  for (const lk of [LAKE, LAKE_BATUR, LAKE_BUYAN, LAKE_TAMBLINGAN]) {
    if (Math.hypot(x - lk.x, z - lk.z) < lk.r + 14 + pad) return true
  }
  if (Math.hypot(x - ISLET.x, z - ISLET.z) < 60) return true
  for (const p of PLACES) if (Math.hypot(x - p.ax, z - p.az) < 14 + pad) return true
  return false
}

export function buildMap() {
  if (edges.length) return
  buildRoads()
  edges.forEach((e, ei) => {
    for (let i = 0; i < e.n - 1; i++) {
      const k = hkey(Math.floor((e.x[i] + e.x[i + 1]) / 2 / HC), Math.floor((e.z[i] + e.z[i + 1]) / 2 / HC))
      let l = segHash.get(k)
      if (!l) segHash.set(k, (l = []))
      l.push(ei * 4096 + i)
    }
  })
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) H[j * NX + i] = paddedHeight(X0 + i * CELL, Z0 + j * CELL)
  // ratakan tanah mengikuti badan jalan (kecuali tol laut & jembatan kuning)
  const bd = new Float32Array(NX * NZ).fill(1e9)
  const bh = new Float32Array(NX * NZ)
  const bw = new Float32Array(NX * NZ)
  for (const e of edges) {
    if (e.kind === 'tol' || isYellowBridge(e.a, e.b)) continue
    const hw = HALF[e.kind]
    const R = hw + 38
    for (let k = 0; k < e.n - 1; k++) {
      const ax = e.x[k], az = e.z[k], ex = e.x[k + 1] - ax, ez = e.z[k + 1] - az, l2 = ex * ex + ez * ez || 1
      const i0 = Math.max(0, Math.floor((Math.min(ax, ax + ex) - R - X0) / CELL)), i1 = Math.min(NX - 1, Math.ceil((Math.max(ax, ax + ex) + R - X0) / CELL))
      const j0 = Math.max(0, Math.floor((Math.min(az, az + ez) - R - Z0) / CELL)), j1 = Math.min(NZ - 1, Math.ceil((Math.max(az, az + ez) + R - Z0) / CELL))
      for (let j = j0; j <= j1; j++)
        for (let i = i0; i <= i1; i++) {
          const x = X0 + i * CELL, z = Z0 + j * CELL
          const t = clamp(((x - ax) * ex + (z - az) * ez) / l2, 0, 1)
          const d = Math.hypot(x - ax - ex * t, z - az - ez * t) - hw
          const q = j * NX + i
          if (d < bd[q]) {
            bd[q] = d
            bh[q] = lerp(e.y[k], e.y[k + 1], t) - 0.32
            bw[q] = 1 - smooth(10, 38, d)
          }
        }
    }
  }
  for (let q = 0; q < H.length; q++) if (bd[q] < 38) H[q] = lerp(H[q], bh[q], bw[q])
  terTop = nodes.TGL.y - 0.6
  // bobot tekstur
  for (let j = 0; j < NZ; j++)
    for (let i = 0; i < NX; i++) {
      const q = j * NX + i
      const x = X0 + i * CELL, z = Z0 + j * CELL
      const h = H[q]
      const hx = H[j * NX + Math.min(NX - 1, i + 1)] - H[j * NX + Math.max(0, i - 1)]
      const hz = H[Math.min(NZ - 1, j + 1) * NX + i] - H[Math.max(0, j - 1) * NX + i]
      const slope = Math.hypot(hx, hz) / (2 * CELL)
      const pdw = x > 84 && x < 316 && z > 1196 ? 1.7 : 0
      const sand = 1 - smooth(2.4 + pdw, 3.5 + pdw, h + noise(x / 13, z / 13) * 0.5)
      const rock = smooth(0.58, 1.05, slope)
      let paddy = 0
      if (h > 3.4 && slope < 0.22 && !reserved(x, z, 0)) {
        const rd = nearestRoad(x, z, 39)
        const zone: Zone = rd ? rd.edge.zone : (z < -420 && z > -1350 && x > -950 && x < 900) ? 'sawah' : 'none'
        if (zone === 'sawah') {
          paddy = smooth(-0.25, 0.0, noise(x / 140 + 3, z / 140)) *
            (rd ? smooth(HALF[rd.edge.kind] + 5, HALF[rd.edge.kind] + 11, rd.dist) : 1) *
            (1 - smooth(0.12, 0.22, slope))
        }
        // Sawah Jatiluwih hijau membentang
        if (Math.hypot(x + 660, z + 1080) < 160 && slope < 0.25) paddy = Math.max(paddy, 0.85)
        if (z < -1750) paddy *= 0.25
      }
      const dirt = clamp(noise(x / 23 + 9, z / 23) * 0.9 - 0.25, 0, 0.55) * (1 - paddy)
      // Lereng hitam vulkanik Gunung Agung & Batur
      const volcanic = Math.max(
        Math.exp(-((x - 980) ** 2 + (z + 1290) ** 2) / (2 * 130 * 130)),
        Math.exp(-((x - 135) ** 2 + (z + 1480) ** 2) / (2 * 95 * 95)),
      )
      const rEff = clamp(Math.max(rock, volcanic * 0.85), 0, 1)
      splat[q * 4] = sand * (1 - rEff) * 255
      splat[q * 4 + 1] = rEff * 255
      splat[q * 4 + 2] = paddy * (1 - rEff) * 255
      splat[q * 4 + 3] = dirt * 255
    }
}

export function splatAt(x: number, z: number, ch: number) {
  const i = clamp(Math.round((x - X0) / CELL), 0, NX - 1), j = clamp(Math.round((z - Z0) / CELL), 0, NZ - 1)
  return splat[(j * NX + i) * 4 + ch] / 255
}

// ------------------------------------------------------------------ rute GPS (Dijkstra + fallback laut lintas pulau)
export function findRoute(sx: number, sz: number, tx: number, tz: number): [number, number][] {
  if (!edges.length) return [[sx, sz], [tx, tz]]
  const near = (x: number, z: number) => {
    let best: { e: Edge; i: number; d: number } | null = null
    for (const e of edges) {
      for (let i = 0; i < e.n; i += 2) {
        const d = (e.x[i] - x) ** 2 + (e.z[i] - z) ** 2
        if (!best || d < best.d) best = { e, i, d }
      }
    }
    return best!
  }
  const A = near(sx, sz), B = near(tx, tz)
  // Jika titik awal atau tujuan di Pulau Menjangan (tanpa jalan), tarik garis perahu langsung
  const farA = Math.hypot(A.e.x[A.i] - sx, A.e.z[A.i] - sz) > 220
  const farB = Math.hypot(B.e.x[B.i] - tx, B.e.z[B.i] - tz) > 220
  if (farA || farB) return [[sx, sz], [tx, tz]]

  const dist: Record<string, number> = {}
  const prev: Record<string, Edge | null> = {}
  const open = new Set<string>()
  for (const id in nodes) dist[id] = Infinity
  dist[A.e.a] = A.e.s[A.i]
  dist[A.e.b] = Math.min(dist[A.e.b], A.e.len - A.e.s[A.i])
  prev[A.e.a] = prev[A.e.b] = null
  open.add(A.e.a).add(A.e.b)
  const done = new Set<string>()
  while (open.size) {
    let u = ''
    for (const o of open) if (!u || dist[o] < dist[u]) u = o
    open.delete(u)
    done.add(u)
    for (const e of nodes[u].edges) {
      const v = e.a === u ? e.b : e.a
      if (done.has(v)) continue
      const nd = dist[u] + e.len * (e.kind === 'jalan' ? 1.15 : e.kind === 'tol' ? 0.8 : 1)
      if (nd < dist[v]) {
        dist[v] = nd
        prev[v] = e
        open.add(v)
      }
    }
  }
  const out: [number, number][] = []
  const push = (e: Edge, i0: number, i1: number) => {
    const st = i1 >= i0 ? 1 : -1
    for (let i = i0; i !== i1 + st; i += st) out.push([e.x[i], e.z[i]])
  }
  if (A.e === B.e) {
    push(A.e, A.i, B.i)
    return out
  }
  const viaA = dist[B.e.a] + B.e.s[B.i]
  const viaB = dist[B.e.b] + B.e.len - B.e.s[B.i]
  // Jika beda pulau (tidak terhubung jalan darat), arahkan jalur laut langsung
  if (!Number.isFinite(viaA) && !Number.isFinite(viaB)) {
    return [[sx, sz], [tx, tz]]
  }
  let cur = viaA < viaB ? B.e.a : B.e.b
  const last = cur
  const chain: { e: Edge; from: string }[] = []
  while (prev[cur]) {
    const e = prev[cur]!
    const p = e.a === cur ? e.b : e.a
    chain.unshift({ e, from: p })
    cur = p
  }
  push(A.e, A.i, cur === A.e.a ? 0 : A.e.n - 1)
  for (const c of chain) c.e.a === c.from ? push(c.e, 0, c.e.n - 1) : push(c.e, c.e.n - 1, 0)
  push(B.e, last === B.e.a ? 0 : B.e.n - 1, B.i)
  return out
}
