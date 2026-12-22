/**
 * Skema input Audit Manajemen Keselamatan Kebakaran Gedung (MKKG)
 * dokumen 1–11 berurutan, diekstrak dari 11 dokumen acuan unggahan
 * pengguna (2026-12-22): 1 Data Bangunan, 2 Akses Pemadam Kebakaran,
 * 3 Sarana Penyelamatan Jiwa, 4 Sistem Pipa Tegak & Selang Kebakaran,
 * 5 Sistem Pemercik Otomatis (Sprinkler), 6 Sistem Alarm Kebakaran,
 * 7 Sistem Pengendalian Asap, 8 Sistem Transportasi Vertikal,
 * 9 Sistem Pemadam Khusus, 10 Sistem Proteksi Pasif,
 * 11 Manajemen Keselamatan Kebakaran Gedung.
 * Nilai bawaan field/grid adalah isian pada dokumen acuan itu sendiri
 * dan dapat diubah saat input. Penandatangan tiap dokumen acuan:
 * Jakarta, <tanggal> — Fire Safety Manager (nama pada dokumen 1 & 11:
 * Dedi Handoko).
 */

export type MkkgBlock =
  | { kind: 'heading'; text: string }
  | { kind: 'para'; text: string }
  | { kind: 'field'; id: string; label: string; defaultValue: string; indent?: boolean }
  | { kind: 'grid'; id: string; defaultRows: string[][] };

export interface MkkgDocument {
  no: number;
  title: string;
  blocks: MkkgBlock[];
}

export const MKKG_DOCUMENTS: MkkgDocument[] = [
 {
  "no": 1,
  "title": "1. DATA BANGUNAN",
  "blocks": [
   {
    "kind": "field",
    "label": "Nama Bangunan",
    "id": "d1f1",
    "defaultValue": "MAYAPADA HOSPITAL KUNINGAN"
   },
   {
    "kind": "para",
    "text": "Klasifikasi Bangunan berdasarkan ketinggian dan jumlah lantai serta luas bangunan"
   },
   {
    "kind": "para",
    "text": "Bangunan Gedung Mayapada Hospital Kuningan adalah Bangunan Tinggi yang terdiri dari 9 lantai, 1 basement dengan ketinggian ± 50 Meter dan luas bangunan, sbb:"
   },
   {
    "kind": "field",
    "label": "Basement 1",
    "id": "d1f2",
    "defaultValue": "3.473 m2"
   },
   {
    "kind": "field",
    "label": "Lantai 1",
    "id": "d1f3",
    "defaultValue": "1.706 m2"
   },
   {
    "kind": "field",
    "label": "Lantai 2 s.d 9",
    "id": "d1f4",
    "defaultValue": "8 x 1.536 m2 = 13.429 m2"
   },
   {
    "kind": "field",
    "label": "Luas Total",
    "id": "d1f5",
    "defaultValue": "18.608 m2"
   },
   {
    "kind": "field",
    "label": "Penggunaan Bangunan",
    "id": "d1f6",
    "defaultValue": "Rumah Sakit dan Fasilitasnya"
   },
   {
    "kind": "heading",
    "text": "Konstruksi Bangunan"
   },
   {
    "kind": "para",
    "text": "Untuk struktur bangunan gedung Menara BCA terdiri dari :"
   },
   {
    "kind": "field",
    "label": "Kerangka",
    "id": "d1f7",
    "defaultValue": "Beton Bertulang"
   },
   {
    "kind": "field",
    "label": "Dinding",
    "id": "d1f8",
    "defaultValue": "Tembok dan Kaca"
   },
   {
    "kind": "field",
    "label": "Atap",
    "id": "d1f9",
    "defaultValue": "Dak Beton"
   },
   {
    "kind": "heading",
    "text": "Sumber Daya Listrik"
   },
   {
    "kind": "para",
    "text": "Untuk sumber daya listrik bangunan gedung Mayapada Hospital Kuningan terdiri dari :"
   },
   {
    "kind": "field",
    "label": "PLN",
    "id": "d1f10",
    "defaultValue": "1500 KVA"
   },
   {
    "kind": "field",
    "label": "Genset",
    "id": "d1f11",
    "defaultValue": "2 x 1030 KVA (Star Automatis)"
   },
   {
    "kind": "heading",
    "text": "Rekomendasi/Perizinan"
   },
   {
    "kind": "para",
    "text": "Untuk perizinan bangunan gedung Mayapada Hospital Kuningan yang dimiliki terdiri dari :"
   },
   {
    "kind": "field",
    "label": "Nomer IMB",
    "id": "d1f12",
    "defaultValue": "No. 17/C.37b/31.74/-1.785.51/2019, tanggal 22-01-2019"
   },
   {
    "kind": "field",
    "label": "Rekomendasi IPB",
    "id": "d1f13",
    "defaultValue": "-"
   },
   {
    "kind": "field",
    "label": "Sertifikat Laik Fungsi",
    "id": "d1f14",
    "defaultValue": "No. 7/C.39b/31.74.02.1003.01.K.1.a.b/1/-1.784, 1/2020, tanggal 13-02-2020"
   },
   {
    "kind": "field",
    "label": "Sertifikat Keselamat Kebakaran",
    "id": "d1f15",
    "defaultValue": "No. 3/E.1b/31.74.02.1003.31.K-1.b.d/1/TM 33.09/e/2025, tanggal 02-01-2025"
   }
  ]
 },
 {
  "no": 2,
  "title": "2. AKSES PEMADAM KEBAKARAN",
  "blocks": [
   {
    "kind": "heading",
    "text": "Akses Mencapai Bangunan Gedung"
   },
   {
    "kind": "field",
    "label": "Jumlah Lokasi Akses Masuk",
    "id": "d2f1",
    "defaultValue": "2 Titik"
   },
   {
    "kind": "field",
    "label": "Lokasi akses masuk",
    "id": "d2f2",
    "defaultValue": "Jl. HR Rasuna Said"
   },
   {
    "kind": "field",
    "label": "Lebar Pintu Gerbang",
    "id": "d2f3",
    "defaultValue": "6 (Enam) Meter"
   },
   {
    "kind": "field",
    "label": "Tinggi Portal",
    "id": "d2f4",
    "defaultValue": "Tidak ada portal"
   },
   {
    "kind": "field",
    "label": "Radius Putar akses masuk",
    "id": "d2f5",
    "defaultValue": "8 Meter"
   },
   {
    "kind": "heading",
    "text": "Jalan Masuk Lingkungan Bangunan Gedung"
   },
   {
    "kind": "field",
    "label": "Lebar jalan Masuk",
    "id": "d2f6",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Radius putar belokan",
    "id": "d2f7",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Lokasi lapisan perkerasan",
    "id": "d2f8",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Tanda atau tulisan lapisan perkerasan",
    "id": "d2f9",
    "defaultValue": "Tidak Ada"
   },
   {
    "kind": "field",
    "label": "Panjang lapisan perkerasan",
    "id": "d2f10",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Lebar lapisan perkerasan",
    "id": "d2f11",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Konstruksi pendukung Lapisan perkerasan",
    "id": "d2f12",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Panjang Jalan buntu",
    "id": "d2f13",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Manuver Mobil kebakaran",
    "id": "d2f14",
    "defaultValue": ""
   },
   {
    "kind": "heading",
    "text": "Akses Masuk Kedalam Bangunan Gedung"
   },
   {
    "kind": "heading",
    "text": "a. Pintu Masuk ke dalam gedung"
   },
   {
    "kind": "field",
    "label": "Jumlah pintu masuk",
    "indent": true,
    "id": "d2f15",
    "defaultValue": "2 pintu"
   },
   {
    "kind": "field",
    "label": "Lokasi pintu masuk",
    "indent": true,
    "id": "d2f16",
    "defaultValue": "Sisi Jl. MH Thamrin"
   },
   {
    "kind": "field",
    "label": "Ukuran (lebarXtinggi)",
    "indent": true,
    "id": "d2f17",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Bahan Konstruksi",
    "indent": true,
    "id": "d2f18",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Arah membuka",
    "indent": true,
    "id": "d2f19",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Perlu akses atau password?",
    "indent": true,
    "id": "d2f20",
    "defaultValue": "Tidak"
   },
   {
    "kind": "heading",
    "text": "b. Pintu masuk melalui bukaan dinding luar"
   },
   {
    "kind": "field",
    "label": "Bukaan akses pada dinding luar",
    "indent": true,
    "id": "d2f21",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Jumlah bukaan Bukaan dinding luar sejajar dengan jalan",
    "indent": true,
    "id": "d2f22",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Bahan bukaan mudah dipecahkan",
    "indent": true,
    "id": "d2f23",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Bukaan terpasang ditiap lantai",
    "indent": true,
    "id": "d2f24",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Lebar dan tinggi bukaan dinding luar",
    "indent": true,
    "id": "d2f25",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Dilengkapi tanda segitiga warna merah atau kuning",
    "indent": true,
    "id": "d2f26",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Tulisan “akses pemadam Kebakaran”",
    "indent": true,
    "id": "d2f27",
    "defaultValue": ""
   },
   {
    "kind": "heading",
    "text": "c. Shaft pemadam Kebakaran"
   },
   {
    "kind": "field",
    "label": "Tersedia shaft untuk pemadam kebakaran",
    "indent": true,
    "id": "d2f28",
    "defaultValue": "Ya"
   },
   {
    "kind": "field",
    "label": "Shaft Pemadam kebakaran",
    "indent": true,
    "id": "d2f29",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Lift Kebakaran",
    "indent": true,
    "id": "d2f30",
    "defaultValue": "Ya"
   },
   {
    "kind": "field",
    "label": "Tangga kebakaran",
    "indent": true,
    "id": "d2f31",
    "defaultValue": "Ya"
   },
   {
    "kind": "field",
    "label": "Lobby tahan api dan kedap asap",
    "indent": true,
    "id": "d2f32",
    "defaultValue": "Tidak"
   },
   {
    "kind": "field",
    "label": "Jumlah shaft Pemadam kebakaran",
    "indent": true,
    "id": "d2f33",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Lokasi penempatan shaft pemadam kebakaran",
    "indent": true,
    "id": "d2f34",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Jarak antar shaft pemadam kebakaran",
    "indent": true,
    "id": "d2f35",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Shaft Pemadam kebakaran dilengkapi fasilitas",
    "indent": true,
    "id": "d2f36",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Landing valve",
    "indent": true,
    "id": "d2f37",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Sistem pengendali asap",
    "indent": true,
    "id": "d2f38",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Lampu penerangan darurat",
    "indent": true,
    "id": "d2f39",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Alat komunikasi darurat",
    "indent": true,
    "id": "d2f40",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Sistem alarm kebakaran",
    "indent": true,
    "id": "d2f41",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Pintu akses dari bahan tahan api kedap asap",
    "indent": true,
    "id": "d2f42",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Arah membuka pintu shaft pemadam kebakaran",
    "indent": true,
    "id": "d2f43",
    "defaultValue": ""
   },
   {
    "kind": "heading",
    "text": "d. Area Operasional"
   },
   {
    "kind": "field",
    "label": "Lebar dan sudut belokan",
    "indent": true,
    "id": "d2f44",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Lebar jalan utk area operasional mobil pemadam",
    "indent": true,
    "id": "d2f45",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Radius putaran pada setiap belokan jalan atau persimpangan",
    "indent": true,
    "id": "d2f46",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Perkerasan",
    "indent": true,
    "id": "d2f47",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Kemampuan perkerasan menahan beban mobil kebakaran",
    "indent": true,
    "id": "d2f48",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Jumlah lokasi penempatan perkerasan",
    "indent": true,
    "id": "d2f49",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Panjang dan lebar perkerasan",
    "indent": true,
    "id": "d2f50",
    "defaultValue": ""
   },
   {
    "kind": "heading",
    "text": "Data pendukung"
   },
   {
    "kind": "heading",
    "text": "Jalur perkerasan disekeling bangunan"
   },
   {
    "kind": "grid",
    "id": "d2g1",
    "defaultRows": [
     [
      "Jarak Jangkauan mobil pemadam kebakaran",
      "Lebar jalan perkerasan"
     ],
     [
      "Penempatan kendaraan Pemadam kebakaran",
      "Akses bukaan ke gedung"
     ],
     [
      "2 Akses Shaft/Lift pemadam Kebakaran",
      "Landing valve"
     ]
    ]
   }
  ]
 },
 {
  "no": 3,
  "title": "3. SARANA PENYELAMATAN JIWA",
  "blocks": [
   {
    "kind": "heading",
    "text": "Sarana jalan Keluar"
   },
   {
    "kind": "heading",
    "text": "Pintu Ruangan"
   },
   {
    "kind": "field",
    "label": "Jarak tempuh terjauh dari ruangan menuju pintu",
    "id": "d3f1",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Luas ruangan",
    "id": "d3f2",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Jumlah pintu yang tersedia",
    "id": "d3f3",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Lebar pintu yang tersedia",
    "id": "d3f4",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Jarak antar pintu pada setiap ruangan",
    "id": "d3f5",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Catat arah mebuka pintu",
    "id": "d3f6",
    "defaultValue": ""
   },
   {
    "kind": "heading",
    "text": "Koridor"
   },
   {
    "kind": "field",
    "label": "Lebar dan tinggi bebas koridor",
    "id": "d3f7",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Jarak tempuh dari ruangan melalui koridor menuju pintu kebakaran",
    "id": "d3f8",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Bahan pelapis lantai, dinding dan langit-langit koridor",
    "id": "d3f9",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Panjang koridor buntu",
    "id": "d3f10",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Tulisan peringatan koridor buntu",
    "id": "d3f11",
    "defaultValue": "Tidak ada"
   },
   {
    "kind": "field",
    "label": "Koridor dilengkapi lampu EXIT dan lampu penerangan darurat",
    "id": "d3f12",
    "defaultValue": ""
   },
   {
    "kind": "heading",
    "text": "Pintu Kebakaran"
   },
   {
    "kind": "field",
    "label": "Bahan pintu kebakaran dan tingkat ketahan api",
    "id": "d3f13",
    "defaultValue": "Besi dengan tingkat ketahanan 2 jam"
   },
   {
    "kind": "field",
    "label": "Lebar, tinggi dan ketebalan pintu kebakaran",
    "id": "d3f14",
    "defaultValue": "L : 100 cm"
   },
   {
    "kind": "field",
    "label": "Pintu dilengkapi dengan batang panic",
    "id": "d3f15",
    "defaultValue": "Ya"
   },
   {
    "kind": "field",
    "label": "Pintu dilengkapi dengan penutup otomatis",
    "id": "d3f16",
    "defaultValue": "Ya"
   },
   {
    "kind": "field",
    "label": "Pintu kebakaran dilengkapi dengan kaca intip",
    "id": "d3f17",
    "defaultValue": "Tidak"
   },
   {
    "kind": "field",
    "label": "Arah membuka pintu kebakaran",
    "id": "d3f18",
    "defaultValue": "Kedalam"
   },
   {
    "kind": "field",
    "label": "Sertifikat uji mutu pintu kebakaran",
    "id": "d3f19",
    "defaultValue": ""
   },
   {
    "kind": "heading",
    "text": "Tangga Kebakaran"
   },
   {
    "kind": "field",
    "label": "Jumlah tangga kebakaran",
    "id": "d3f20",
    "defaultValue": "Tersedia/terpasang 2 (dua) unit tangga darurat kebakaran yang menghubungan setiap lantai"
   },
   {
    "kind": "field",
    "label": "Jarak antar tangga dalam satu lantai",
    "id": "d3f21",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Lebar tangga",
    "id": "d3f22",
    "defaultValue": "120 cm"
   },
   {
    "kind": "field",
    "label": "Tinggi bebas tangga",
    "id": "d3f23",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Lebar anak tangga",
    "id": "d3f24",
    "defaultValue": "26 cm"
   },
   {
    "kind": "field",
    "label": "Tinggi anak tangga",
    "id": "d3f25",
    "defaultValue": "18 cm"
   },
   {
    "kind": "field",
    "label": "Tinggi Railing",
    "id": "d3f26",
    "defaultValue": "90 cm"
   },
   {
    "kind": "field",
    "label": "Jumlah anak tangga",
    "id": "d3f27",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Railing kedua sisi tangga",
    "id": "d3f28",
    "defaultValue": "Tidak"
   },
   {
    "kind": "field",
    "label": "Sistem pengendali asap sumur tangga kebakaran",
    "id": "d3f29",
    "defaultValue": "Pressurize Fan"
   },
   {
    "kind": "field",
    "label": "Luas lobi penghambat asap",
    "id": "d3f30",
    "defaultValue": ""
   },
   {
    "kind": "heading",
    "text": "Tempat Berhimpun Sementara"
   },
   {
    "kind": "field",
    "label": "Lokasi lantai tempat berhimpun sementara",
    "id": "d3f31",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Luasa Ruangan",
    "id": "d3f32",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Ruangan dilindungi pemercik otomatis",
    "id": "d3f33",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Jumlah dan kapasitas ruangan",
    "id": "d3f34",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Ruang dilengkapi :",
    "id": "d3f35",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Petunjuk arah keluar",
    "indent": true,
    "id": "d3f36",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Sarana Komunikasi darurat",
    "indent": true,
    "id": "d3f37",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Lampu penerangan darurat",
    "indent": true,
    "id": "d3f38",
    "defaultValue": ""
   },
   {
    "kind": "heading",
    "text": "Jalan Landai"
   },
   {
    "kind": "field",
    "label": "Lebar dan kemingan jalan landai",
    "id": "d3f39",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Kerataan permukaan lantai",
    "id": "d3f40",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Sistem Pengaman pada jalan landai",
    "id": "d3f41",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Mauara jalan landai",
    "id": "d3f42",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Jalan Landai dilengkapi",
    "id": "d3f43",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Petunjuk arah keluar",
    "indent": true,
    "id": "d3f44",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Sarana Komunikasi darurat",
    "indent": true,
    "id": "d3f45",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Lampu penerangan darurat",
    "indent": true,
    "id": "d3f46",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Akses menuju lantai lantai tidak terhalang",
    "id": "d3f47",
    "defaultValue": ""
   },
   {
    "kind": "heading",
    "text": "Lampu Penerangan Darurat"
   },
   {
    "kind": "field",
    "label": "Jumlah lampu penerangan darurat",
    "id": "d3f48",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Lokasi penempatan lampu penerangan darurat",
    "id": "d3f49",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Sumber daya darurat",
    "id": "d3f50",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Apakah sumber daya darurat berfungsi",
    "id": "d3f51",
    "defaultValue": ""
   },
   {
    "kind": "heading",
    "text": "Tanda petunjuk Arah Jalan keluar"
   },
   {
    "kind": "field",
    "label": "Jumlah tanda petunjuk arah jalan keluar",
    "id": "d3f52",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Lokasi penempatan tanda petunjuk arah jalan keluar",
    "id": "d3f53",
    "defaultValue": "Diatas setiap pintu tangga kebakaran dan koridor"
   },
   {
    "kind": "field",
    "label": "Tanda petunjuk arah jalan keluar mudah dilihat",
    "id": "d3f54",
    "defaultValue": "Ya"
   },
   {
    "kind": "field",
    "label": "Tanda petunjuh arah keluar dilengkapi dengan lampu",
    "id": "d3f55",
    "defaultValue": "Ya"
   },
   {
    "kind": "field",
    "label": "Lampu tersebut dilengkapi dengan sumber daya darurat",
    "id": "d3f56",
    "defaultValue": "Ya"
   },
   {
    "kind": "field",
    "label": "Apakah sumber daya darurat berfungsi",
    "id": "d3f57",
    "defaultValue": "Ya"
   },
   {
    "kind": "field",
    "label": "Ukuran tanda petunjuk arah jalan keluar",
    "id": "d3f58",
    "defaultValue": "10 cm"
   },
   {
    "kind": "field",
    "label": "Warna tanda petunjuk arah jalan keluar",
    "id": "d3f59",
    "defaultValue": "Tulisan Putih dengan warna dasar Hijau"
   },
   {
    "kind": "field",
    "label": "Tulisan tanda petunjuk arah",
    "id": "d3f60",
    "defaultValue": "Baik dan Terbaca jelas"
   },
   {
    "kind": "heading",
    "text": "Data pendukung"
   },
   {
    "kind": "heading",
    "text": "Penampang atau Layout Lantai"
   },
   {
    "kind": "grid",
    "id": "d3g1",
    "defaultRows": [
     [
      "Koridor lantai",
      "Koridor menuju tangga darurat"
     ],
     [
      "Tanda atau petunjuk ke pintu darurat",
      "Pintu darurat"
     ],
     [
      "Tangga darurat",
      "Petunjuk di tiap lantai tangga darurat"
     ],
     [
      "EXIT Signage",
      "Assembly Area"
     ]
    ]
   }
  ]
 },
 {
  "no": 4,
  "title": "4. SISTEM PIPA TEGAK & SELANG KEBAKARAN",
  "blocks": [
   {
    "kind": "heading",
    "text": "Fisik Peralatan"
   },
   {
    "kind": "heading",
    "text": "Sumber Air"
   },
   {
    "kind": "field",
    "label": "Volume reservoir bawah",
    "id": "d4f1",
    "defaultValue": "173 m3"
   },
   {
    "kind": "field",
    "label": "Volume reservoir atas",
    "id": "d4f2",
    "defaultValue": "173 m3"
   },
   {
    "kind": "field",
    "label": "Posisi WLC (Water Level Control)",
    "id": "d4f3",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Persedian air untuk kebakaran",
    "id": "d4f4",
    "defaultValue": "Di bawah : 150 m3 Di Lt. 27 : 43 m3"
   },
   {
    "kind": "field",
    "label": "Priming Tank",
    "id": "d4f5",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Priming tang bisa memancar air (Ya/tidak)",
    "id": "d4f6",
    "defaultValue": ""
   },
   {
    "kind": "heading",
    "text": "Ruang pompa"
   },
   {
    "kind": "field",
    "label": "Apakah ruang mudah dicapai (tidak becek dan bebas banjir)",
    "id": "d4f7",
    "defaultValue": "Ya"
   },
   {
    "kind": "field",
    "label": "Cukup ruang gerak untuk pemeriksaan , pengujian dan bebas dari penempatan bahan yg mudah terbakar",
    "id": "d4f8",
    "defaultValue": "Ya"
   },
   {
    "kind": "field",
    "label": "Tersedia APD",
    "id": "d4f9",
    "defaultValue": "Ya"
   },
   {
    "kind": "field",
    "label": "Ventilasi yang cukup",
    "id": "d4f10",
    "defaultValue": "Ya"
   },
   {
    "kind": "field",
    "label": "Tersedianya penerangan darurat",
    "id": "d4f11",
    "defaultValue": "Ya"
   },
   {
    "kind": "field",
    "label": "Knalpot Diesel Engine",
    "id": "d4f12",
    "defaultValue": "Ya"
   },
   {
    "kind": "heading",
    "text": "Pompa Kebakaran"
   },
   {
    "kind": "field",
    "label": "Pompa Pacu",
    "id": "d4f13",
    "defaultValue": "Ya, 2 unit (Lt. Basement )"
   },
   {
    "kind": "field",
    "label": "Pompa Utama",
    "id": "d4f14",
    "defaultValue": "Ya, 2 unit (Lt. Basement )"
   },
   {
    "kind": "field",
    "label": "Pompa Cadangan (Diesel)",
    "id": "d4f15",
    "defaultValue": "Ya, 2 unit (Lt. Basement )"
   },
   {
    "kind": "field",
    "label": "Apakah digabung dengan sistem sprinkler",
    "id": "d4f16",
    "defaultValue": "Tidak"
   },
   {
    "kind": "field",
    "label": "Terbagi dalam zona (low, med, high)",
    "id": "d4f17",
    "defaultValue": "Low dan Med"
   },
   {
    "kind": "field",
    "label": "Posisi selector pompa (Auto/manual)",
    "id": "d4f18",
    "defaultValue": "Auto"
   },
   {
    "kind": "field",
    "label": "Data masing-masing Pompa",
    "id": "d4f19",
    "defaultValue": "Lantai Basement"
   },
   {
    "kind": "grid",
    "id": "d4g1",
    "defaultRows": [
     [
      "",
      "",
      "Pompa Pacu",
      "Pompa Utama",
      "Pompa cadangan"
     ],
     [
      "",
      "Merk/Type",
      "Joslyn Pumps",
      "750 US GPM",
      "National"
     ],
     [
      "",
      "Kapasitas",
      "96 ltr/mnt",
      "120 Mtr",
      "750 US GPM"
     ],
     [
      "",
      "Total Head",
      "130 mtr",
      "2.900 RPM",
      "120 Mtr"
     ],
     [
      "",
      "Putaran",
      "2.900 RPM",
      "150 HP",
      "2900 RPM"
     ],
     [
      "",
      "Daya Motor",
      "4 KW",
      "Positif",
      "170 HP"
     ],
     [
      "",
      "Hisapan",
      "Positif",
      "750 US GPM",
      "Positif"
     ]
    ]
   },
   {
    "kind": "field",
    "label": "Data masing-masing Pompa",
    "id": "d4f20",
    "defaultValue": "Lantai Basement"
   },
   {
    "kind": "grid",
    "id": "d4g2",
    "defaultRows": [
     [
      "",
      "Pompa Pacu",
      "Pompa Utama",
      "Pompa cadangan"
     ],
     [
      "Merk/Type",
      "Joslyn Pumps",
      "National",
      "National"
     ],
     [
      "Kapasitas",
      "96 ltr/mnt",
      "750 US GPM",
      "750 US GPM"
     ],
     [
      "Total Head",
      "130 mtr",
      "120 Mtr",
      "120 Mtr"
     ],
     [
      "Putaran",
      "2.900 RPM",
      "2.900 RPM",
      "2900 RPM"
     ],
     [
      "Daya Motor",
      "4 KW",
      "150 HP",
      "170 HP"
     ],
     [
      "Hisapan",
      "Positif",
      "Positif",
      "Positif"
     ]
    ]
   },
   {
    "kind": "heading",
    "text": "Kelengkapan Pompa Kebakaran"
   },
   {
    "kind": "field",
    "label": "Panel Kontrol",
    "id": "d4f21",
    "defaultValue": "Ya"
   },
   {
    "kind": "field",
    "label": "Pipa Penguji",
    "id": "d4f22",
    "defaultValue": "Ya"
   },
   {
    "kind": "field",
    "label": "Flow meter",
    "id": "d4f23",
    "defaultValue": "Ya"
   },
   {
    "kind": "field",
    "label": "Katup Penguji",
    "id": "d4f24",
    "defaultValue": "Ya"
   },
   {
    "kind": "field",
    "label": "Air Release Valve",
    "id": "d4f25",
    "defaultValue": "Ya"
   },
   {
    "kind": "field",
    "label": "Pressure Switch",
    "id": "d4f26",
    "defaultValue": "Ya"
   },
   {
    "kind": "field",
    "label": "Manometer tekan",
    "id": "d4f27",
    "defaultValue": "Ya"
   },
   {
    "kind": "field",
    "label": "Pressure tank",
    "id": "d4f28",
    "defaultValue": "Ya"
   },
   {
    "kind": "field",
    "label": "Panel control setiap pompa",
    "id": "d4f29",
    "defaultValue": "Ya"
   },
   {
    "kind": "field",
    "label": "Manometer hisap",
    "id": "d4f30",
    "defaultValue": "Ya"
   },
   {
    "kind": "field",
    "label": "Fleksibel Join",
    "id": "d4f31",
    "defaultValue": "Ya"
   },
   {
    "kind": "field",
    "label": "Kabel sumber daya tahan api, benturan dan pancaran air",
    "id": "d4f32",
    "defaultValue": "Ya"
   },
   {
    "kind": "field",
    "label": "Priming tank bila pompa isapan negatif",
    "id": "d4f33",
    "defaultValue": "Ya"
   },
   {
    "kind": "heading",
    "text": "Pemipaan"
   },
   {
    "kind": "field",
    "label": "Apakah setiap pompa terhubung langsung dengan reservoir dengan pipa",
    "id": "d4f34",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Apakah pipa hisap dilengkapi foot valve (untuk isapan negative)",
    "id": "d4f35",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Apapah pemipaan dari dan ke pompa menggunakan sambungan eksentrik",
    "id": "d4f36",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Jumlah pipa tegak",
    "id": "d4f37",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Low Zone (lt…sd lt….)",
    "indent": true,
    "id": "d4f38",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Mid Zone (lt…sd lt….)",
    "indent": true,
    "id": "d4f39",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "High Zone (lt…sd lt….)",
    "indent": true,
    "id": "d4f40",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Diameter pemipaan dalam Inch",
    "id": "d4f41",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Pipa hisap",
    "indent": true,
    "id": "d4f42",
    "defaultValue": "6”"
   },
   {
    "kind": "field",
    "label": "Pipa Pengeluaran",
    "indent": true,
    "id": "d4f43",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Pipa Penyalur",
    "indent": true,
    "id": "d4f44",
    "defaultValue": "6”"
   },
   {
    "kind": "field",
    "label": "Pipa Tegak",
    "indent": true,
    "id": "d4f45",
    "defaultValue": "6”"
   },
   {
    "kind": "heading",
    "text": "Katup-katup pada Pipa"
   },
   {
    "kind": "grid",
    "id": "d4g3",
    "defaultRows": [
     [
      "",
      "Jenis Valve",
      "Penempatan",
      "Kondisi",
      "Diameter"
     ],
     [
      "-",
      "Gate Valve",
      "",
      "",
      ""
     ],
     [
      "-",
      "Check valve",
      "",
      "",
      ""
     ],
     [
      "-",
      "Safety valve",
      "",
      "",
      ""
     ],
     [
      "-",
      "Indicating valve",
      "",
      "",
      ""
     ],
     [
      "-",
      "Air Release Valve",
      "",
      "",
      ""
     ],
     [
      "-",
      "Pressure Reducing",
      "",
      "",
      ""
     ],
     [
      "",
      "Low Zone",
      "",
      "",
      ""
     ],
     [
      "",
      "Mid Zone",
      "",
      "",
      ""
     ],
     [
      "",
      "High Zone",
      "",
      "",
      ""
     ]
    ]
   },
   {
    "kind": "heading",
    "text": "Hidran Halaman"
   },
   {
    "kind": "field",
    "label": "Kondisi hidran Halaman",
    "id": "d4f46",
    "defaultValue": "Baik"
   },
   {
    "kind": "field",
    "label": "Jumlah dan lokasi penempatan",
    "id": "d4f47",
    "defaultValue": "2 buah, sisi jl samping gedung arah ke IGD dan sisi jl samping genset pintu keluar"
   },
   {
    "kind": "field",
    "label": "Kelangkapan standard an pengoperasian hidran",
    "id": "d4f48",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Selang pancar",
    "indent": true,
    "id": "d4f49",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Kunci Hidran",
    "indent": true,
    "id": "d4f50",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Box Hidran",
    "indent": true,
    "id": "d4f51",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Katup utama / Katup butterfly",
    "indent": true,
    "id": "d4f52",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Diameter Keluaran",
    "indent": true,
    "id": "d4f53",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Jenis Kopling",
    "indent": true,
    "id": "d4f54",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Diameter pemipaan",
    "indent": true,
    "id": "d4f55",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Jalur pemipaan",
    "indent": true,
    "id": "d4f56",
    "defaultValue": ""
   },
   {
    "kind": "heading",
    "text": "Hidran Gedung & Landing Valve"
   },
   {
    "kind": "field",
    "label": "Kelas hidran yang dipasang",
    "id": "d4f57",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Kondisi hidran gedung",
    "id": "d4f58",
    "defaultValue": "Baik dan mudah dijangkau"
   },
   {
    "kind": "field",
    "label": "Jumlah keseluruhan hidran gedung",
    "id": "d4f59",
    "defaultValue": "20 titik"
   },
   {
    "kind": "field",
    "label": "Lokasi penempatan disetiap lantai",
    "id": "d4f60",
    "defaultValue": "2 titik/lantai"
   },
   {
    "kind": "field",
    "label": "Jumlah setiap lantai",
    "id": "d4f61",
    "defaultValue": "2 titik/lantai"
   },
   {
    "kind": "field",
    "label": "Kelangkapan standar hidran gedung",
    "id": "d4f62",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Selang",
    "indent": true,
    "id": "d4f63",
    "defaultValue": "Ya"
   },
   {
    "kind": "field",
    "label": "Pemancar/nozel",
    "indent": true,
    "id": "d4f64",
    "defaultValue": "Ya"
   },
   {
    "kind": "field",
    "label": "Box hidran",
    "indent": true,
    "id": "d4f65",
    "defaultValue": "Ya"
   },
   {
    "kind": "field",
    "label": "Gate valve (landing valve)",
    "indent": true,
    "id": "d4f66",
    "defaultValue": "Ya"
   },
   {
    "kind": "field",
    "label": "Diameter outlet",
    "indent": true,
    "id": "d4f67",
    "defaultValue": "1 ½ “"
   },
   {
    "kind": "field",
    "label": "Diameter pemipaan",
    "indent": true,
    "id": "d4f68",
    "defaultValue": "1 ½ “ & 2 ½ “"
   },
   {
    "kind": "field",
    "label": "Jenis Kopling Landing valve",
    "indent": true,
    "id": "d4f69",
    "defaultValue": "Machino, Van der Hyde"
   },
   {
    "kind": "field",
    "label": "Diameter outlet landing valve",
    "indent": true,
    "id": "d4f70",
    "defaultValue": "2 ½ “"
   },
   {
    "kind": "heading",
    "text": "Siamese Connection"
   },
   {
    "kind": "field",
    "label": "Kondisi",
    "id": "d4f71",
    "defaultValue": "Baik dan mudah dijangkau"
   },
   {
    "kind": "field",
    "label": "Mudah dijangkau mobil unit pemadam kebakaran",
    "id": "d4f72",
    "defaultValue": "ya"
   },
   {
    "kind": "field",
    "label": "Jumlah",
    "id": "d4f73",
    "defaultValue": "1 titik 2 type masukan"
   },
   {
    "kind": "field",
    "label": "Lokasi penempatan",
    "id": "d4f74",
    "defaultValue": "Di halaman depan bangunan gedung"
   },
   {
    "kind": "field",
    "label": "Diameter outlet",
    "indent": true,
    "id": "d4f75",
    "defaultValue": "2 ½ “"
   },
   {
    "kind": "field",
    "label": "Diameter pemipaan",
    "indent": true,
    "id": "d4f76",
    "defaultValue": "2 ½ “"
   },
   {
    "kind": "field",
    "label": "Jenis Kopling",
    "indent": true,
    "id": "d4f77",
    "defaultValue": "Van der hyde"
   },
   {
    "kind": "field",
    "label": "Type Outlet",
    "indent": true,
    "id": "d4f78",
    "defaultValue": ""
   },
   {
    "kind": "heading",
    "text": "Uji Kinerja Sistem"
   },
   {
    "kind": "heading",
    "text": "a. Pengujian tekanan statis berdasarkan ketinggan bangunan diruang pompa"
   },
   {
    "kind": "field",
    "label": "Tekanan statis di ruang pompa",
    "indent": true,
    "id": "d4f79",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Pengujian kurva standar pompa kebakaran",
    "indent": true,
    "id": "d4f80",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Rated pressure di brosur pompa",
    "indent": true,
    "id": "d4f81",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Rated capacity pompa di brosur pompa",
    "indent": true,
    "id": "d4f82",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Tekanan uji pada 100% rated capacity",
    "indent": true,
    "id": "d4f83",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Tekanan uji pada 150% rated capacity",
    "indent": true,
    "id": "d4f84",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Tekanan uji pada saat shut off pompa",
    "indent": true,
    "id": "d4f85",
    "defaultValue": ""
   },
   {
    "kind": "heading",
    "text": "b. Pengujian Operasi start /stop pompa :"
   },
   {
    "kind": "field",
    "label": "Tekanan stand by pompa joki",
    "indent": true,
    "id": "d4f86",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Tekanan start pompa joki",
    "indent": true,
    "id": "d4f87",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Tekanan stop pompa joki",
    "indent": true,
    "id": "d4f88",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Tekanan start pompa utama",
    "indent": true,
    "id": "d4f89",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Tekanan start pompa diesel",
    "indent": true,
    "id": "d4f90",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Stop pompa Utama",
    "indent": true,
    "id": "d4f91",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Stop Pompa Cadangan",
    "indent": true,
    "id": "d4f92",
    "defaultValue": ""
   },
   {
    "kind": "heading",
    "text": "c. Pengujian tekanan sisa dititik terlemah dan terberat"
   },
   {
    "kind": "field",
    "label": "Dengan pompa utama lemah/berat",
    "indent": true,
    "id": "d4f93",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Dengan Pompa cadangan lemah/berat",
    "indent": true,
    "id": "d4f94",
    "defaultValue": ""
   },
   {
    "kind": "heading",
    "text": "d. Pengujian Siamese Connection"
   },
   {
    "kind": "field",
    "label": "Air keluar dari pemancar titik terlemah",
    "indent": true,
    "id": "d4f95",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Tekanan sisa pada pada pemancar dititik",
    "indent": true,
    "id": "d4f96",
    "defaultValue": ""
   },
   {
    "kind": "heading",
    "text": "Data pendukung"
   },
   {
    "kind": "heading",
    "text": "Lay Out pembagian zona pemipapaan sistem pemipaan Hidran Gedung"
   },
   {
    "kind": "grid",
    "id": "d4g4",
    "defaultRows": [
     [
      "Ruang Pompa",
      "Pompa Joki"
     ],
     [
      "Pompa Utama",
      "Pompa Cadangan"
     ],
     [
      "Valve jaringan Hidran Pilar",
      "Test Siamese"
     ],
     [
      "Hidran Gedung",
      "Landing Valve Hidran Box"
     ],
     [
      "Siamese Connection",
      "Hidran Halaman"
     ],
     [
      "Uji Tekanan Hidran",
      "Uji Pancaran air"
     ]
    ]
   }
  ]
 },
 {
  "no": 5,
  "title": "5. SISTEM PEMERCIK OTOMATIS (SPRINKLER)",
  "blocks": [
   {
    "kind": "heading",
    "text": "Fisik Peralatan"
   },
   {
    "kind": "heading",
    "text": "Sumber Air"
   },
   {
    "kind": "field",
    "label": "Volume reservoir bawah",
    "id": "d5f1",
    "defaultValue": "200 m3"
   },
   {
    "kind": "field",
    "label": "Volume reservoir atas",
    "id": "d5f2",
    "defaultValue": "300 m3"
   },
   {
    "kind": "field",
    "label": "Posisi WLC",
    "id": "d5f3",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Persedian air untuk kebakaran",
    "id": "d5f4",
    "defaultValue": "Di bawah : 150 m3 Di Lt. 27 : 43 m3"
   },
   {
    "kind": "field",
    "label": "Priming Tank",
    "id": "d5f5",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Sumber air lain (PDAM,Sungai, Kolam, dll)",
    "id": "d5f6",
    "defaultValue": "PDAM, Deep Weel, Kolam"
   },
   {
    "kind": "field",
    "label": "Priming tang bisa memancar air (Ya/tidak)",
    "id": "d5f7",
    "defaultValue": ""
   },
   {
    "kind": "heading",
    "text": "Ruang pompa"
   },
   {
    "kind": "field",
    "label": "Apakah ruang mudah dicapai (tidak becek dan bebas banjir)",
    "id": "d5f8",
    "defaultValue": "Ya"
   },
   {
    "kind": "field",
    "label": "Cukup ruang gerak untuk pemeriksaan , pengujian dan bebas dari penempatan bahan yg mudah terbakar",
    "id": "d5f9",
    "defaultValue": "Ya"
   },
   {
    "kind": "field",
    "label": "Tersedia APD",
    "id": "d5f10",
    "defaultValue": "Ya"
   },
   {
    "kind": "field",
    "label": "Ventilasi mekanik",
    "id": "d5f11",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Ventilasi alami",
    "id": "d5f12",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Tersedianya penerangan darurat",
    "id": "d5f13",
    "defaultValue": "Ya"
   },
   {
    "kind": "field",
    "label": "Sarana Komunikasi",
    "id": "d5f14",
    "defaultValue": "Ya"
   },
   {
    "kind": "field",
    "label": "Knalpot Diesel Engine menerus ke udara bebas",
    "id": "d5f15",
    "defaultValue": "Ya"
   },
   {
    "kind": "heading",
    "text": "Pompa Kebakaran"
   },
   {
    "kind": "field",
    "label": "Pompa Pacu",
    "id": "d5f16",
    "defaultValue": "Ya, 2 unit (Lt. Basement dan 28)"
   },
   {
    "kind": "field",
    "label": "Pompa Utama",
    "id": "d5f17",
    "defaultValue": "Ya, 2 unit (Lt. Basement dan 28)"
   },
   {
    "kind": "field",
    "label": "Pompa Cadangan (Diesel)",
    "id": "d5f18",
    "defaultValue": "Ya, 2 unit (Lt. Basement dan 28)"
   },
   {
    "kind": "field",
    "label": "Apakah digabung dengan sistem hidran",
    "id": "d5f19",
    "defaultValue": "Tidak"
   },
   {
    "kind": "field",
    "label": "Terbagi dalam zona (low, med, high)",
    "id": "d5f20",
    "defaultValue": "Low dan high"
   },
   {
    "kind": "field",
    "label": "Waktu pertukaran ke sumber daya cadangan",
    "id": "d5f21",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Posisi selector pompa (Auto/manual)",
    "id": "d5f22",
    "defaultValue": "Auto"
   },
   {
    "kind": "field",
    "label": "Data masing-masing Pompa",
    "id": "d5f23",
    "defaultValue": "Lantai Basement"
   },
   {
    "kind": "grid",
    "id": "d5g1",
    "defaultRows": [
     [
      "",
      "",
      "Pompa Pacu",
      "Pompa Utama",
      "Pompa cadangan"
     ],
     [
      "",
      "Merk/Type",
      "Grundfos /CR 5-29",
      "Aurora/6-485-12",
      "Aurora/6-485-12 YU 6N-UF 52"
     ],
     [
      "",
      "Kapasitas",
      "90 ltr/mnt",
      "2.850 ltr/mnt",
      "2.850 ltr/mnt"
     ],
     [
      "",
      "Total Head",
      "173 mtr",
      "163 Mtr",
      "163 Mtr"
     ],
     [
      "",
      "Putaran",
      "2.900 RPM",
      "2.950 RPM",
      "2950 RPM"
     ],
     [
      "",
      "Daya Motor",
      "4 KW",
      "178 KW",
      "195 KW"
     ],
     [
      "",
      "Hisapan",
      "Positif",
      "Negatif",
      "Negatif"
     ]
    ]
   },
   {
    "kind": "field",
    "label": "Data masing-masing Pompa",
    "id": "d5f24",
    "defaultValue": "Lantai 28"
   },
   {
    "kind": "grid",
    "id": "d5g2",
    "defaultRows": [
     [
      "",
      "",
      "Pompa Pacu",
      "Pompa Utama",
      "Pompa cadangan"
     ],
     [
      "",
      "Merk/Type",
      "Grundfos /CR 5-29",
      "Aurora/6-485-14 HH",
      "Aurora/5-491-18 AU-JW6H-UF60"
     ],
     [
      "",
      "Kapasitas",
      "60 ltr/mnt",
      "3.850 ltr/mnt",
      "3.800 ltr/mnt"
     ],
     [
      "",
      "Total Head",
      "177 mtr",
      "167 Mtr",
      "167 Mtr"
     ],
     [
      "",
      "Putaran",
      "2.900 RPM",
      "2.950 RPM",
      "2950 RPM"
     ],
     [
      "",
      "Daya Motor",
      "4 KW",
      "223 KW",
      "268 KW"
     ],
     [
      "",
      "Hisapan",
      "Positif",
      "Negatif",
      "Negatif"
     ]
    ]
   },
   {
    "kind": "heading",
    "text": "Kelangkapan Pompa Kebakaran"
   },
   {
    "kind": "field",
    "label": "Panel Kontrol",
    "id": "d5f25",
    "defaultValue": "Ya"
   },
   {
    "kind": "field",
    "label": "Pipa Penguji",
    "id": "d5f26",
    "defaultValue": "Ya"
   },
   {
    "kind": "field",
    "label": "Flow meter",
    "id": "d5f27",
    "defaultValue": "Ya"
   },
   {
    "kind": "field",
    "label": "Katup Penguji",
    "id": "d5f28",
    "defaultValue": "Ya"
   },
   {
    "kind": "field",
    "label": "Air Realease Valve",
    "id": "d5f29",
    "defaultValue": "Ya"
   },
   {
    "kind": "field",
    "label": "Pressure Switch",
    "id": "d5f30",
    "defaultValue": "Ya"
   },
   {
    "kind": "field",
    "label": "Manometer tekan",
    "id": "d5f31",
    "defaultValue": "Ya"
   },
   {
    "kind": "field",
    "label": "Pressure tank",
    "id": "d5f32",
    "defaultValue": "Ya"
   },
   {
    "kind": "field",
    "label": "Manometer hisap",
    "id": "d5f33",
    "defaultValue": "Ya"
   },
   {
    "kind": "field",
    "label": "Fleksibel Join",
    "id": "d5f34",
    "defaultValue": "Ya"
   },
   {
    "kind": "field",
    "label": "Kabel sumber daya tahan api, benturan dan pancaran air",
    "id": "d5f35",
    "defaultValue": "Ya"
   },
   {
    "kind": "field",
    "label": "Priming tank bila pompa isapan negatif",
    "id": "d5f36",
    "defaultValue": "Ya"
   },
   {
    "kind": "heading",
    "text": "Pemipaan"
   },
   {
    "kind": "field",
    "label": "Apakah setiap pompa terhubung langsung dengan reservoir dengan pipa",
    "id": "d5f37",
    "defaultValue": "Ya"
   },
   {
    "kind": "field",
    "label": "Apapak pipa hisap dilengkapi foot valve (untuk isapan negative)",
    "id": "d5f38",
    "defaultValue": "Ya"
   },
   {
    "kind": "field",
    "label": "Apapah pemipaan dari dan ke pompa menggunakan sambungan eksentrik",
    "id": "d5f39",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Jumlah pipa tegak",
    "id": "d5f40",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Low Zone (lt…sd lt….)",
    "indent": true,
    "id": "d5f41",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Mid Zone (lt…sd lt….)",
    "indent": true,
    "id": "d5f42",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "High Zone (lt…sd lt….)",
    "indent": true,
    "id": "d5f43",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Diameter pemipaan dalam Inch",
    "id": "d5f44",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Pipa hisap",
    "indent": true,
    "id": "d5f45",
    "defaultValue": "Pompa Pacu : Pompa Utama : 6” Pompa cadangan : 6”"
   },
   {
    "kind": "field",
    "label": "Pipa Pembagi utama",
    "indent": true,
    "id": "d5f46",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Pipa Penyalur",
    "indent": true,
    "id": "d5f47",
    "defaultValue": "4” dan 2”"
   },
   {
    "kind": "field",
    "label": "Pipa Tegak",
    "indent": true,
    "id": "d5f48",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Pipa pembagi",
    "indent": true,
    "id": "d5f49",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Pipa cabang",
    "indent": true,
    "id": "d5f50",
    "defaultValue": ""
   },
   {
    "kind": "heading",
    "text": "Katup-katup pada Pipa"
   },
   {
    "kind": "grid",
    "id": "d5g3",
    "defaultRows": [
     [
      "",
      "Jenis Valve",
      "Penempatan",
      "Jumlah",
      "Kondisi",
      "Diameter"
     ],
     [
      "-",
      "Gate Valve",
      "",
      "",
      "",
      ""
     ],
     [
      "-",
      "Check valve",
      "",
      "",
      "",
      ""
     ],
     [
      "-",
      "Safety valve",
      "",
      "",
      "",
      ""
     ],
     [
      "-",
      "Indicating valve",
      "",
      "",
      "",
      ""
     ],
     [
      "-",
      "Air Release Valve",
      "",
      "",
      "",
      ""
     ],
     [
      "-",
      "PRV",
      "",
      "",
      "",
      ""
     ],
     [
      "-",
      "MCV",
      "Di ruang AHU Lt. 3, 10, 17, 22, 25, 29, 33, 37, 41, 45, 49, 52",
      "12 Buah",
      "Baik",
      "4”"
     ],
     [
      "-",
      "BCV",
      "1 titik/lantai",
      "55 buah",
      "Baik",
      ""
     ],
     [
      "-",
      "Flow Switch",
      "1 titik/lantai",
      "55 buah",
      "Baik",
      ""
     ]
    ]
   },
   {
    "kind": "heading",
    "text": "Kepala Sprinkler"
   },
   {
    "kind": "field",
    "label": "Jenis",
    "indent": true,
    "id": "d5f51",
    "defaultValue": "Victaulic"
   },
   {
    "kind": "field",
    "label": "Jumlah",
    "indent": true,
    "id": "d5f52",
    "defaultValue": "1.300 titik"
   },
   {
    "kind": "field",
    "label": "Lokasi",
    "indent": true,
    "id": "d5f53",
    "defaultValue": "Dibawah langit-langit disetiap lantai"
   },
   {
    "kind": "field",
    "label": "Temperatur Kerja",
    "indent": true,
    "id": "d5f54",
    "defaultValue": "68°C"
   },
   {
    "kind": "field",
    "label": "Diameter Keluaran",
    "indent": true,
    "id": "d5f55",
    "defaultValue": "15 mm"
   },
   {
    "kind": "field",
    "label": "Jarak Antar Titik",
    "indent": true,
    "id": "d5f56",
    "defaultValue": "3 – 4 Meter"
   },
   {
    "kind": "field",
    "label": "Kondisi",
    "indent": true,
    "id": "d5f57",
    "defaultValue": "Baik"
   },
   {
    "kind": "heading",
    "text": "Siamese Connection"
   },
   {
    "kind": "field",
    "label": "Kondisi",
    "id": "d5f58",
    "defaultValue": "Baik dan mudah dijangkau"
   },
   {
    "kind": "field",
    "label": "Mudah dijangkau mobil unit pemadam kebakaran",
    "id": "d5f59",
    "defaultValue": "ya"
   },
   {
    "kind": "field",
    "label": "Jumlah",
    "id": "d5f60",
    "defaultValue": "1 titik 2 type masukan"
   },
   {
    "kind": "field",
    "label": "Lokasi penempatan",
    "id": "d5f61",
    "defaultValue": "Di halaman depan bangunan"
   },
   {
    "kind": "field",
    "label": "Diameter outlet",
    "indent": true,
    "id": "d5f62",
    "defaultValue": "2 ½ “"
   },
   {
    "kind": "field",
    "label": "Diameter pemipaan",
    "indent": true,
    "id": "d5f63",
    "defaultValue": "2 ½ “"
   },
   {
    "kind": "field",
    "label": "Jenis Kopling",
    "indent": true,
    "id": "d5f64",
    "defaultValue": "Van der hyde"
   },
   {
    "kind": "field",
    "label": "Type Outlet",
    "indent": true,
    "id": "d5f65",
    "defaultValue": ""
   },
   {
    "kind": "heading",
    "text": "Uji Kinerja Sistem"
   },
   {
    "kind": "heading",
    "text": "a. Pengujian tekanan statis berdasarkan ketinggan bangunan diruang pompa"
   },
   {
    "kind": "field",
    "label": "Pengujian kurva standar pompa kebakaran",
    "indent": true,
    "id": "d5f66",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Rated pressure di brosur pompa",
    "indent": true,
    "id": "d5f67",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Rated capacity pompa di brosur pompa",
    "indent": true,
    "id": "d5f68",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Tekanan uji pada 100% rated capacity",
    "indent": true,
    "id": "d5f69",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Tekanan uji pada 150 rated capacity",
    "indent": true,
    "id": "d5f70",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Tekanan uji pada saat shut off pompa",
    "indent": true,
    "id": "d5f71",
    "defaultValue": ""
   },
   {
    "kind": "heading",
    "text": "b. Pengujian Operasi start /stop pompa :"
   },
   {
    "kind": "field",
    "label": "Tekanan stand by pompa joki",
    "indent": true,
    "id": "d5f72",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Tekanan start pompa joki",
    "indent": true,
    "id": "d5f73",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Tekanan stop pompa joki",
    "indent": true,
    "id": "d5f74",
    "defaultValue": ""
   },
   {
    "kind": "heading",
    "text": "c. Pengujian Flow switch"
   },
   {
    "kind": "field",
    "label": "Dibuatkan form terpisah",
    "indent": true,
    "id": "d5f75",
    "defaultValue": ""
   },
   {
    "kind": "heading",
    "text": "d. Pengujian Kepala Sprinkler"
   },
   {
    "kind": "field",
    "label": "Tekanan system dilantai yang di uji",
    "id": "d5f76",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Apakah pancaran air dari kepala sprinkler menjangkau area cakupannya?",
    "id": "d5f77",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Alarm aktif saat kepala sprinkler pecah",
    "id": "d5f78",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Sinyal aktifasi BCV teramati di panel control alarm",
    "id": "d5f79",
    "defaultValue": ""
   },
   {
    "kind": "heading",
    "text": "Data pendukung"
   },
   {
    "kind": "grid",
    "id": "d5g4",
    "defaultRows": [
     [
      "Ruang Pompa",
      "Pompa Joki"
     ],
     [
      "Pompa Utama",
      "Pompa Cadangan"
     ],
     [
      "Flow Switch",
      "BCV"
     ]
    ]
   },
   {
    "kind": "heading",
    "text": "Test Sprinkler"
   }
  ]
 },
 {
  "no": 6,
  "title": "6. SISTEM ALARM KEBAKARAN",
  "blocks": [
   {
    "kind": "heading",
    "text": "Fisik Peralatan"
   },
   {
    "kind": "heading",
    "text": "Pemeriksaan visual"
   },
   {
    "kind": "field",
    "label": "Sistem Kerja Zonasi",
    "id": "d6f1",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Type Sistem Alarm",
    "indent": true,
    "id": "d6f2",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Jumlah zone setiap lantai (semi addressable)",
    "indent": true,
    "id": "d6f3",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Indikasi flow switch tersendiri (Ya/tidak)",
    "indent": true,
    "id": "d6f4",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Ruang Pusat Pengendali Kabakaran",
    "id": "d6f5",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Lokasi Pusat pengendali kebakaran",
    "indent": true,
    "id": "d6f6",
    "defaultValue": "Lantai 1"
   },
   {
    "kind": "field",
    "label": "Ukuran ruang pusat pengendali kebakaran",
    "indent": true,
    "id": "d6f7",
    "defaultValue": "50 m2"
   },
   {
    "kind": "field",
    "label": "Instrumen dan peralatan didalam pusat pengendali :",
    "indent": true,
    "id": "d6f8",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Phone jack",
    "indent": true,
    "id": "d6f9",
    "defaultValue": "Ada"
   },
   {
    "kind": "field",
    "label": "Supervisory panel",
    "indent": true,
    "id": "d6f10",
    "defaultValue": "Ada"
   },
   {
    "kind": "field",
    "label": "PC Graphic MCFA",
    "indent": true,
    "id": "d6f11",
    "defaultValue": "Ada"
   },
   {
    "kind": "field",
    "label": "Paging system",
    "indent": true,
    "id": "d6f12",
    "defaultValue": "Ada"
   },
   {
    "kind": "field",
    "label": "CCTV",
    "indent": true,
    "id": "d6f13",
    "defaultValue": "Ada"
   },
   {
    "kind": "field",
    "label": "Emergency Evacuation Tool",
    "indent": true,
    "id": "d6f14",
    "defaultValue": "Ada"
   },
   {
    "kind": "field",
    "label": "Fire Trolley",
    "indent": true,
    "id": "d6f15",
    "defaultValue": "Ada"
   },
   {
    "kind": "field",
    "label": "Data Panel Kontrol Alarm",
    "indent": true,
    "id": "d6f16",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Jumlah",
    "indent": true,
    "id": "d6f17",
    "defaultValue": "2 buah"
   },
   {
    "kind": "field",
    "label": "Merek",
    "indent": true,
    "id": "d6f18",
    "defaultValue": "Hochiki"
   },
   {
    "kind": "field",
    "label": "Type",
    "indent": true,
    "id": "d6f19",
    "defaultValue": "NFS 2-3030"
   },
   {
    "kind": "field",
    "label": "Penempatan",
    "indent": true,
    "id": "d6f20",
    "defaultValue": "Lantai 1"
   },
   {
    "kind": "field",
    "label": "Kelengkapan",
    "indent": true,
    "id": "d6f21",
    "defaultValue": "Battery Ni-Cad 24 volt Layar Penunjuk Power Layar penunjuk lantai/zone Lampu penunjuk trouble Lampu penunjuk alarm Switch silence Switch reset Buzzer"
   },
   {
    "kind": "field",
    "label": "Interkoneksi",
    "id": "d6f22",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Sistem Lift",
    "indent": true,
    "id": "d6f23",
    "defaultValue": "Ada"
   },
   {
    "kind": "field",
    "label": "Pressurized fan",
    "indent": true,
    "id": "d6f24",
    "defaultValue": "Ada"
   },
   {
    "kind": "field",
    "label": "Tata Udara AHU",
    "indent": true,
    "id": "d6f25",
    "defaultValue": "Ada"
   },
   {
    "kind": "field",
    "label": "Jenis detector di setiap lantai",
    "id": "d6f26",
    "defaultValue": "ROR, Ionisasi, Fixed Temperature"
   },
   {
    "kind": "field",
    "label": "Jarak antar titik-titik detector",
    "id": "d6f27",
    "defaultValue": "4-5 meter"
   },
   {
    "kind": "field",
    "label": "Data Detektor Panas (ROR)",
    "id": "d6f28",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Jumlah",
    "indent": true,
    "id": "d6f29",
    "defaultValue": "36 titik"
   },
   {
    "kind": "field",
    "label": "Jenis",
    "indent": true,
    "id": "d6f30",
    "defaultValue": "ROR"
   },
   {
    "kind": "field",
    "label": "Merek",
    "indent": true,
    "id": "d6f31",
    "defaultValue": "Hochiki"
   },
   {
    "kind": "field",
    "label": "Type",
    "indent": true,
    "id": "d6f32",
    "defaultValue": "Hochiki"
   },
   {
    "kind": "field",
    "label": "Penempatan",
    "indent": true,
    "id": "d6f33",
    "defaultValue": "Area dapur dan ruang panel"
   },
   {
    "kind": "field",
    "label": "Jarak antar detektor",
    "indent": true,
    "id": "d6f34",
    "defaultValue": "4-5 meter"
   },
   {
    "kind": "field",
    "label": "Kepekaan Temperatur Kerja",
    "indent": true,
    "id": "d6f35",
    "defaultValue": "Pengembangan suhu 10°-15° /menit"
   },
   {
    "kind": "field",
    "label": "Data Detektor Asap (Ionisasi)",
    "id": "d6f36",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Jumlah",
    "indent": true,
    "id": "d6f37",
    "defaultValue": "516 titik"
   },
   {
    "kind": "field",
    "label": "Jenis",
    "indent": true,
    "id": "d6f38",
    "defaultValue": "Ionisasi"
   },
   {
    "kind": "field",
    "label": "Merek",
    "indent": true,
    "id": "d6f39",
    "defaultValue": "Hochiki"
   },
   {
    "kind": "field",
    "label": "Type",
    "indent": true,
    "id": "d6f40",
    "defaultValue": "Hochiki"
   },
   {
    "kind": "field",
    "label": "Penempatan",
    "indent": true,
    "id": "d6f41",
    "defaultValue": "Dibawah langit-langit pada setiap lantai"
   },
   {
    "kind": "field",
    "label": "Jarak antar detektor",
    "indent": true,
    "id": "d6f42",
    "defaultValue": "4-5 meter"
   },
   {
    "kind": "field",
    "label": "Data Detektor Panas (Fixed Temperature)",
    "id": "d6f43",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Jumlah",
    "indent": true,
    "id": "d6f44",
    "defaultValue": "10 titik"
   },
   {
    "kind": "field",
    "label": "Jenis",
    "indent": true,
    "id": "d6f45",
    "defaultValue": "Fixed Temperature"
   },
   {
    "kind": "field",
    "label": "Merek",
    "indent": true,
    "id": "d6f46",
    "defaultValue": "Hochiki"
   },
   {
    "kind": "field",
    "label": "Type",
    "indent": true,
    "id": "d6f47",
    "defaultValue": "Hochiki"
   },
   {
    "kind": "field",
    "label": "Penempatan",
    "indent": true,
    "id": "d6f48",
    "defaultValue": "Di area dapur dan ruang panel"
   },
   {
    "kind": "field",
    "label": "Jarak antar detektor",
    "indent": true,
    "id": "d6f49",
    "defaultValue": "4-5 meter"
   },
   {
    "kind": "field",
    "label": "Kepekaan Temperatur Kerja",
    "indent": true,
    "id": "d6f50",
    "defaultValue": "57° C"
   },
   {
    "kind": "field",
    "label": "Titik Panggil manual",
    "id": "d6f51",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Jumlah titik panggil manual",
    "indent": true,
    "id": "d6f52",
    "defaultValue": "20 titik"
   },
   {
    "kind": "field",
    "label": "Penempatan titik panggil manual",
    "indent": true,
    "id": "d6f53",
    "defaultValue": "Pada setiap kotak hidran"
   },
   {
    "kind": "field",
    "label": "Jenis titik panggil manual",
    "indent": true,
    "id": "d6f54",
    "defaultValue": "Break Glass"
   },
   {
    "kind": "field",
    "label": "Bel alarm dan lampu peringatan (strobe light)",
    "id": "d6f55",
    "defaultValue": "Ada, 20 titik pada setiap box hydrant gedung"
   },
   {
    "kind": "field",
    "label": "Telepon darurat",
    "id": "d6f56",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Jumlah telepon darurat",
    "indent": true,
    "id": "d6f57",
    "defaultValue": "20 titik"
   },
   {
    "kind": "field",
    "label": "Penempatan telepon darurat",
    "indent": true,
    "id": "d6f58",
    "defaultValue": "Pada setiap box hydrant gedung"
   },
   {
    "kind": "heading",
    "text": "Uji Kinerja Sistem"
   },
   {
    "kind": "heading",
    "text": "a. Pengujian detector, titik panggil manual, bel alarm dan strobe light, telepon darurat"
   },
   {
    "kind": "field",
    "label": "Pengujian general Alarm",
    "indent": true,
    "id": "d6f59",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Selang waktu antara aktivasi sampai local alarm",
    "indent": true,
    "id": "d6f60",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Selang local alarm sampai general alarm",
    "indent": true,
    "id": "d6f61",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Sistem tata suara berfungsi",
    "indent": true,
    "id": "d6f62",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Semua lift turun ke lantai dasar dengan pintu membuka",
    "indent": true,
    "id": "d6f63",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Pressurized fan bekerja",
    "indent": true,
    "id": "d6f64",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Exhaust fan bekerja",
    "indent": true,
    "id": "d6f65",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Smoke Extraxt fan bekerja",
    "indent": true,
    "id": "d6f66",
    "defaultValue": ""
   },
   {
    "kind": "heading",
    "text": "Data pendukung"
   },
   {
    "kind": "heading",
    "text": "Lay Out Zoning system"
   },
   {
    "kind": "grid",
    "id": "d6g1",
    "defaultRows": [
     [
      "Heat & Smoke detektor",
      "Sistem MCFA"
     ],
     [
      "Manual call Box (break glass)",
      "MCFA & TBFA"
     ]
    ]
   }
  ]
 },
 {
  "no": 7,
  "title": "7. SISTEM PENGENDALIAN ASAP",
  "blocks": [
   {
    "kind": "heading",
    "text": "Fisik Peralatan"
   },
   {
    "kind": "heading",
    "text": "Pemeriksaan visual"
   },
   {
    "kind": "heading",
    "text": "1. Pressurized Fan"
   },
   {
    "kind": "field",
    "label": "Jumlah Pressurized fan",
    "id": "d7f1",
    "defaultValue": "2 (dua) unit"
   },
   {
    "kind": "field",
    "label": "Lokasi Penempatan Pressurized fan",
    "id": "d7f2",
    "defaultValue": "Di Lantai Atap"
   },
   {
    "kind": "field",
    "label": "Spesifikasi",
    "id": "d7f3",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Merk",
    "indent": true,
    "id": "d7f4",
    "defaultValue": "Axial"
   },
   {
    "kind": "field",
    "label": "Kapasitas",
    "indent": true,
    "id": "d7f5",
    "defaultValue": "12.000 CFM"
   },
   {
    "kind": "field",
    "label": "Putaran",
    "indent": true,
    "id": "d7f6",
    "defaultValue": "2.900 Rpm"
   },
   {
    "kind": "field",
    "label": "Tekanan statis",
    "indent": true,
    "id": "d7f7",
    "defaultValue": "1,2” WG"
   },
   {
    "kind": "field",
    "label": "Daya",
    "indent": true,
    "id": "d7f8",
    "defaultValue": "Motor Listrik 15 KW"
   },
   {
    "kind": "field",
    "label": "Terkoneksi ke sistem alarm kebakaran",
    "id": "d7f9",
    "defaultValue": "Ya"
   },
   {
    "kind": "field",
    "label": "Tombol manual dipusat pengendali",
    "id": "d7f10",
    "defaultValue": "Ya"
   },
   {
    "kind": "heading",
    "text": "2. Smoke Extract Fan & Intake fan"
   },
   {
    "kind": "field",
    "label": "Jumlah smoke extract fan & Intake fan",
    "id": "d7f11",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Lokasi penempatan",
    "id": "d7f12",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Spesifikasi",
    "id": "d7f13",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Kapasitas",
    "indent": true,
    "id": "d7f14",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Putaran",
    "indent": true,
    "id": "d7f15",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Tekanan statis",
    "indent": true,
    "id": "d7f16",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Daya",
    "indent": true,
    "id": "d7f17",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Terkoneksi ke sistem alarm kebakaran",
    "id": "d7f18",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Tombol manual dipusat pengendali",
    "id": "d7f19",
    "defaultValue": ""
   },
   {
    "kind": "heading",
    "text": "3. Air Handling Unit"
   },
   {
    "kind": "field",
    "label": "Jumlah AHU",
    "indent": true,
    "id": "d7f20",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Lokasi penempatan",
    "indent": true,
    "id": "d7f21",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Spesifikasi",
    "indent": true,
    "id": "d7f22",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Kapasitas",
    "indent": true,
    "id": "d7f23",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Putaran",
    "indent": true,
    "id": "d7f24",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Tekanan statis",
    "indent": true,
    "id": "d7f25",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Daya",
    "indent": true,
    "id": "d7f26",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Terkoneksi ke sistem alarm kebakaran",
    "indent": true,
    "id": "d7f27",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Tombol manual dipusat pengendali",
    "indent": true,
    "id": "d7f28",
    "defaultValue": ""
   },
   {
    "kind": "heading",
    "text": "4. Fire Damper"
   },
   {
    "kind": "field",
    "label": "Jumlah Fire Damper",
    "indent": true,
    "id": "d7f29",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Lokasi Penempatan Fire damper",
    "indent": true,
    "id": "d7f30",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Telah diuji mutu di Laboratorium Kebakaran",
    "indent": true,
    "id": "d7f31",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Sistem Kerja Fire damper",
    "indent": true,
    "id": "d7f32",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Temperatur kerja (° C)",
    "indent": true,
    "id": "d7f33",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Terkoneksi ke sistem alarm kebakaran",
    "indent": true,
    "id": "d7f34",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Tombol manual dipusat pengendali",
    "indent": true,
    "id": "d7f35",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Semua jalur ducting telah dilengkapi fire damper",
    "indent": true,
    "id": "d7f36",
    "defaultValue": ""
   },
   {
    "kind": "heading",
    "text": "Uji Kinerja Sistem"
   },
   {
    "kind": "heading",
    "text": "a. Pengujian Sistem Pressurized Fan"
   },
   {
    "kind": "field",
    "label": "Pressurized fan bekerja secara otomatis",
    "indent": true,
    "id": "d7f37",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Kecepatan angin dari ruang tangga darurat",
    "indent": true,
    "id": "d7f38",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Gaya untuk membuka pintu kebakaran",
    "indent": true,
    "id": "d7f39",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Pressurized Fan bekerja secara manual",
    "indent": true,
    "id": "d7f40",
    "defaultValue": ""
   },
   {
    "kind": "heading",
    "text": "b. Pengujian smoke Extract fan:"
   },
   {
    "kind": "field",
    "label": "Smoke extra bekerja secara otomatis",
    "indent": true,
    "id": "d7f41",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Kecepatan anginayang diukur",
    "indent": true,
    "id": "d7f42",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Smoke extra bekerja secara Manual",
    "indent": true,
    "id": "d7f43",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Kecepatan anginayang diukur",
    "indent": true,
    "id": "d7f44",
    "defaultValue": ""
   },
   {
    "kind": "heading",
    "text": "c. Pengujian AHU"
   },
   {
    "kind": "field",
    "label": "AHU berhenti bekerja saat general alarm",
    "indent": true,
    "id": "d7f45",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "AHU berhenti karena manual",
    "indent": true,
    "id": "d7f46",
    "defaultValue": ""
   },
   {
    "kind": "heading",
    "text": "d. Pengujian Fire Damper"
   },
   {
    "kind": "field",
    "label": "Fire damper Motorized bekerja saat general alarm",
    "indent": true,
    "id": "d7f47",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Fire damper kerja secara manual",
    "indent": true,
    "id": "d7f48",
    "defaultValue": ""
   },
   {
    "kind": "heading",
    "text": "Data pendukung"
   }
  ]
 },
 {
  "no": 8,
  "title": "8. SISTEM TRANSPORTASI VERTIKAL",
  "blocks": [
   {
    "kind": "heading",
    "text": "Fisik Peralatan"
   },
   {
    "kind": "heading",
    "text": "Pemeriksaan visual"
   },
   {
    "kind": "heading",
    "text": "1. Lift Kebakaran"
   },
   {
    "kind": "field",
    "label": "Jumlah Seluruh Lift",
    "id": "d8f1",
    "defaultValue": "9 unit"
   },
   {
    "kind": "field",
    "label": "Jumlah Lift kebakaran",
    "id": "d8f2",
    "defaultValue": "2 unit"
   },
   {
    "kind": "field",
    "label": "Lift Kebakaran bisa melayani semua lantai",
    "id": "d8f3",
    "defaultValue": "Ya"
   },
   {
    "kind": "field",
    "label": "Lokasi Lift Kebakaran",
    "id": "d8f4",
    "defaultValue": "Lantai 1 Lift Service"
   },
   {
    "kind": "field",
    "label": "Spesifikasi Lift",
    "id": "d8f5",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Merk",
    "indent": true,
    "id": "d8f6",
    "defaultValue": "Kone"
   },
   {
    "kind": "field",
    "label": "Kapasitas",
    "indent": true,
    "id": "d8f7",
    "defaultValue": "1.000 kg/12 Orang"
   },
   {
    "kind": "field",
    "label": "Ukuran kereta",
    "indent": true,
    "id": "d8f8",
    "defaultValue": "120 cm x 150 cm x 150 cm"
   },
   {
    "kind": "field",
    "label": "Kecepatan",
    "indent": true,
    "id": "d8f9",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Lift Kebakaran memiliki shaft sendiri",
    "id": "d8f10",
    "defaultValue": "Ya"
   },
   {
    "kind": "field",
    "label": "Tingkat ketahanan api shaft lift kebakaran",
    "id": "d8f11",
    "defaultValue": "2 Jam"
   },
   {
    "kind": "field",
    "label": "Lift terkoneksi dengan sistem alarm kebakaran",
    "id": "d8f12",
    "defaultValue": "Ya"
   },
   {
    "kind": "field",
    "label": "Lobby lift bebas asap dan diberi tekanan udara",
    "id": "d8f13",
    "defaultValue": "Ya"
   },
   {
    "kind": "field",
    "label": "Penempatan fireman Switch",
    "id": "d8f14",
    "defaultValue": "Di Lantai 1"
   },
   {
    "kind": "heading",
    "text": "3. Escalator"
   },
   {
    "kind": "field",
    "label": "Jumlah Ecalator",
    "indent": true,
    "id": "d8f15",
    "defaultValue": "Tidak ada"
   },
   {
    "kind": "field",
    "label": "Lokasi penempatan",
    "indent": true,
    "id": "d8f16",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Jumlah lantai yang dilayani",
    "indent": true,
    "id": "d8f17",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Ruang Escalator terlindung dari asap",
    "indent": true,
    "id": "d8f18",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Tombol pemutus arus darurat",
    "indent": true,
    "id": "d8f19",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Escalator terkoneksi dengan sistem alarm Kebakaran",
    "indent": true,
    "id": "d8f20",
    "defaultValue": ""
   },
   {
    "kind": "heading",
    "text": "Uji Kinerja Sistem"
   },
   {
    "kind": "heading",
    "text": "a. Lift Kebakaran (Saat general alarm)"
   },
   {
    "kind": "field",
    "label": "Semua lift turun ke lantai dasar",
    "id": "d8f21",
    "defaultValue": "Ya"
   },
   {
    "kind": "field",
    "label": "Pintu lift membuka",
    "id": "d8f22",
    "defaultValue": "Ya"
   },
   {
    "kind": "field",
    "label": "Lift penumpang masih bisa dioperasikan",
    "id": "d8f23",
    "defaultValue": "Tidak"
   },
   {
    "kind": "field",
    "label": "Lift kebakaran bisa langsung digunakan",
    "id": "d8f24",
    "defaultValue": "Tidak"
   },
   {
    "kind": "field",
    "label": "Smoke extra bekerja secara otomatis",
    "id": "d8f25",
    "defaultValue": "Ya"
   },
   {
    "kind": "field",
    "label": "Lift Kebakaran bisa berhenti di semua lantai",
    "id": "d8f26",
    "defaultValue": "Ya"
   },
   {
    "kind": "field",
    "label": "Lift kebakaran bisa dipanggil dari lantai-lantai",
    "id": "d8f27",
    "defaultValue": "Tidak"
   },
   {
    "kind": "heading",
    "text": "b. Lift Kebakaran (Secara manual)"
   },
   {
    "kind": "field",
    "label": "Semua lift turun ke lantai dasar",
    "id": "d8f28",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Pintu lift membuka",
    "id": "d8f29",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Lift penumpang masih bisa dioperasikan",
    "id": "d8f30",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Lift kebakaran bisa langsung digunakan",
    "id": "d8f31",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Smoke extra bekerja secara otomatis",
    "id": "d8f32",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Lift Kebakaran bisa berhenti di semua lantai",
    "id": "d8f33",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Lift kebakaran bisa dipanggil dari lantai-lantai",
    "id": "d8f34",
    "defaultValue": ""
   },
   {
    "kind": "heading",
    "text": "Data pendukung"
   }
  ]
 },
 {
  "no": 9,
  "title": "9. SISTEM PEMADAM KHUSUS",
  "blocks": [
   {
    "kind": "heading",
    "text": "Fisik Peralatan"
   },
   {
    "kind": "heading",
    "text": "Pemeriksaan visual"
   },
   {
    "kind": "heading",
    "text": "1. Sistem Kerja Ruang yang dilindungi"
   },
   {
    "kind": "field",
    "label": "Ruangan yang dilindungi",
    "id": "d9f1",
    "defaultValue": "Ruang Server IT"
   },
   {
    "kind": "field",
    "label": "Pembagian Zone",
    "id": "d9f2",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Sistem bisa kerja secara otomatis dan manual",
    "id": "d9f3",
    "defaultValue": "Ya"
   },
   {
    "kind": "field",
    "label": "Fasilitas pembatalan sistem kerja",
    "id": "d9f4",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Ventilasi ruang yang dilindungi cukup",
    "id": "d9f5",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Tulisan peringatan evakuasi",
    "id": "d9f6",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Tulisan tidak boleh memasuki ruangan",
    "id": "d9f7",
    "defaultValue": ""
   },
   {
    "kind": "heading",
    "text": "2. Panel Control"
   },
   {
    "kind": "field",
    "label": "Ruangan khusus untuk panel control",
    "id": "d9f8",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Spesifikasi dan kelengkapan panel control",
    "id": "d9f9",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Merk",
    "indent": true,
    "id": "d9f10",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Type",
    "indent": true,
    "id": "d9f11",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Tombol-tombol",
    "indent": true,
    "id": "d9f12",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Monitor tampilan",
    "indent": true,
    "id": "d9f13",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Interkoneksi dengan sistem alarm",
    "id": "d9f14",
    "defaultValue": ""
   },
   {
    "kind": "heading",
    "text": "3. Media Pemadam"
   },
   {
    "kind": "field",
    "label": "Spesifikasi dan kelengkapan panel control",
    "id": "d9f15",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Jenis",
    "indent": true,
    "id": "d9f16",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Volume Tabung",
    "indent": true,
    "id": "d9f17",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Pendorong",
    "indent": true,
    "id": "d9f18",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Tekanan Gas",
    "indent": true,
    "id": "d9f19",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Berat Media",
    "indent": true,
    "id": "d9f20",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Menggunakan bahan bebas Ozone",
    "id": "d9f21",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Sertifikat Uji mutu",
    "id": "d9f22",
    "defaultValue": ""
   },
   {
    "kind": "heading",
    "text": "4. Alat Pengindera"
   },
   {
    "kind": "field",
    "label": "Jumlah",
    "id": "d9f23",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Merek/Type",
    "id": "d9f24",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Jenis detector yg digunakan",
    "id": "d9f25",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Kepekaan / temperature kerja",
    "id": "d9f26",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Jarak antar titik-titik detektor",
    "id": "d9f27",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Penmpatan",
    "id": "d9f28",
    "defaultValue": ""
   },
   {
    "kind": "heading",
    "text": "5. Pemipaan dan Pemancar"
   },
   {
    "kind": "field",
    "label": "Diameter dan panjang pipa penyalur",
    "id": "d9f29",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Semua pencabangan berbentuk huruf T",
    "id": "d9f30",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Data Nozel/Pemancar",
    "id": "d9f31",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Jumlah",
    "indent": true,
    "id": "d9f32",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Penempatan",
    "indent": true,
    "id": "d9f33",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Diameter",
    "indent": true,
    "id": "d9f34",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Jarak antara",
    "indent": true,
    "id": "d9f35",
    "defaultValue": ""
   },
   {
    "kind": "heading",
    "text": "6. Bel Alarm dan lampu peringatan (strobe light)"
   },
   {
    "kind": "field",
    "label": "Bel alarm dilengkapi dengan strobe light",
    "id": "d9f36",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Jenis alarm bel & strobe light",
    "id": "d9f37",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Jumlah alarm bel & strobe light",
    "id": "d9f38",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Penempatan bel alarm dan strobe light",
    "id": "d9f39",
    "defaultValue": ""
   },
   {
    "kind": "heading",
    "text": "Uji Kinerja Sistem"
   },
   {
    "kind": "heading",
    "text": "a. Pengujian kinerja sistem"
   },
   {
    "kind": "field",
    "label": "Tes line simulasi",
    "id": "d9f40",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Test tegangan volt meter battery",
    "id": "d9f41",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Test suara buzzer/bel alarm",
    "id": "d9f42",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Test switch/tombol reset",
    "id": "d9f43",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Test switch/tombol stop alarm",
    "id": "d9f44",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Alat pengatur waktu bekerja sistem",
    "id": "d9f45",
    "defaultValue": ""
   },
   {
    "kind": "heading",
    "text": "b. Pengujian fungsi sistem secara otomatis"
   },
   {
    "kind": "field",
    "label": "Lampu evakuasi dan strobe light",
    "id": "d9f46",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Interkoneksi ke sistem lain",
    "id": "d9f47",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Multi alrt sirene berbunyi",
    "id": "d9f48",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Alarg gedung berbunyi",
    "id": "d9f49",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Akses masuk ruangan terputus",
    "id": "d9f50",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Lampu peringatan tidak boleh masuk",
    "id": "d9f51",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Selang waktu actuator aktif",
    "id": "d9f52",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Lampu indikasi gas discharge",
    "id": "d9f53",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Tombol reset berfungsi",
    "id": "d9f54",
    "defaultValue": ""
   },
   {
    "kind": "heading",
    "text": "c. Pengujian fungsi sistem secara manual"
   },
   {
    "kind": "field",
    "label": "Akatuator langsung aktif",
    "id": "d9f55",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Lampua evacuate area menyala",
    "id": "d9f56",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Bel lantai berbunyi",
    "id": "d9f57",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Lampu gas discharge menyala",
    "id": "d9f58",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Tombol reset berfungsi",
    "id": "d9f59",
    "defaultValue": ""
   },
   {
    "kind": "heading",
    "text": "d. Pengujian fungsi pembatalan system"
   },
   {
    "kind": "field",
    "label": "Actuator teraktifiasi setelah pembatalan",
    "id": "d9f60",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Tombol reset berfungsi",
    "id": "d9f61",
    "defaultValue": ""
   },
   {
    "kind": "heading",
    "text": "Data pendukung"
   },
   {
    "kind": "grid",
    "id": "d9g1",
    "defaultRows": [
     [
      "Ruang Museum Lukisan",
      "Indikator pemberitahuan sistem Discharge"
     ],
     [
      "Tombol Aktifasi dan Penggagalan",
      ""
     ]
    ]
   }
  ]
 },
 {
  "no": 10,
  "title": "10. SISTEM PROTEKSI PASIF",
  "blocks": [
   {
    "kind": "heading",
    "text": "Struktur dan bahan bangunan"
   },
   {
    "kind": "field",
    "label": "Bahan struktur bangunan",
    "indent": true,
    "id": "d10f1",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Tiang",
    "indent": true,
    "id": "d10f2",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Balok",
    "indent": true,
    "id": "d10f3",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Lantai",
    "indent": true,
    "id": "d10f4",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Rangka Atap",
    "indent": true,
    "id": "d10f5",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Jenis Bahan bangunan yang digunakan",
    "indent": true,
    "id": "d10f6",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Dinding luar",
    "indent": true,
    "id": "d10f7",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Pemisah antar ruangan",
    "indent": true,
    "id": "d10f8",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Partisi lain",
    "indent": true,
    "id": "d10f9",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Plafon",
    "indent": true,
    "id": "d10f10",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Atap",
    "indent": true,
    "id": "d10f11",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Pelapis dinding",
    "indent": true,
    "id": "d10f12",
    "defaultValue": ""
   },
   {
    "kind": "heading",
    "text": "Ketahanan Api & Stabilitas"
   },
   {
    "kind": "field",
    "label": "Tipe konstruksi pada bangunan (Type A,B atau C)",
    "indent": true,
    "id": "d10f13",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Tingkat ketahanan api dan stabilitas struktur dan bahan bangunan",
    "indent": true,
    "id": "d10f14",
    "defaultValue": "Type A (….jam)"
   },
   {
    "kind": "field",
    "label": "Tembok",
    "indent": true,
    "id": "d10f15",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Lantai",
    "indent": true,
    "id": "d10f16",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Dinding",
    "indent": true,
    "id": "d10f17",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Atap",
    "indent": true,
    "id": "d10f18",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Tingkat ketahanan api penutup bukaan",
    "indent": true,
    "id": "d10f19",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Pintu Kebakaran",
    "indent": true,
    "id": "d10f20",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Penutup shaft",
    "indent": true,
    "id": "d10f21",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Shaft lift dari konstruksi tahan api",
    "indent": true,
    "id": "d10f22",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Tangga dari konstruksi tahan api",
    "indent": true,
    "id": "d10f23",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Bukaan tegak lainnya dari konstruksi tahan api",
    "indent": true,
    "id": "d10f24",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Koridor jalan keluar dari konstruksi tahan api",
    "indent": true,
    "id": "d10f25",
    "defaultValue": ""
   },
   {
    "kind": "heading",
    "text": "Kompartemenisasi dan Pemisah"
   },
   {
    "kind": "field",
    "label": "Ruangan>5000M2 dilengkapi kompartemenisasi",
    "indent": true,
    "id": "d10f26",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Pintu Ruangan asap setiap jarak 10M di koridor",
    "indent": true,
    "id": "d10f27",
    "defaultValue": ""
   },
   {
    "kind": "heading",
    "text": "Perlindungan pada Bukaan"
   },
   {
    "kind": "field",
    "label": "Buka-bukaan yang ada pada bangunan",
    "indent": true,
    "id": "d10f28",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Semua bukaan dilindungi dengan penutup tahan api",
    "indent": true,
    "id": "d10f29",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Bukaan pada sarana jalan keluar dilindungi dengan pintu tahan api",
    "indent": true,
    "id": "d10f30",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Shaft kabel dan shaft pipa sudah dilindungi dengan fire stop",
    "indent": true,
    "id": "d10f31",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Ducting AC sudah dilengkapi fire damper",
    "indent": true,
    "id": "d10f32",
    "defaultValue": ""
   },
   {
    "kind": "heading",
    "text": "Data pendukung"
   }
  ]
 },
 {
  "no": 11,
  "title": "11. MANAJEMEN KESELAMATAN KEBAKARAN GEDUNG",
  "blocks": [
   {
    "kind": "heading",
    "text": "Struktur Organisasi"
   },
   {
    "kind": "field",
    "label": "Semua divisi dilibatkan dalam organisasi MKKG",
    "id": "d11f1",
    "defaultValue": "Ya"
   },
   {
    "kind": "field",
    "label": "Setiap lantai sudah memiliki peran kebakaran",
    "id": "d11f2",
    "defaultValue": "Ya"
   },
   {
    "kind": "field",
    "label": "Anggaran untuk mendukung MKKG",
    "id": "d11f3",
    "defaultValue": "Ya"
   },
   {
    "kind": "heading",
    "text": "Rencana Tindak Darurat Kebakaran (RTDK)"
   },
   {
    "kind": "field",
    "label": "MKKG sudah membuat RTDK",
    "id": "d11f4",
    "defaultValue": "Ya"
   },
   {
    "kind": "field",
    "label": "RTDK mudah di Mengerti",
    "id": "d11f5",
    "defaultValue": "Ya"
   },
   {
    "kind": "field",
    "label": "RTDK dapat dilaksanakan dan efektif untuk diaplikasikan",
    "id": "d11f6",
    "defaultValue": "Ya"
   },
   {
    "kind": "field",
    "label": "RTDK sudah mencakup rencana",
    "id": "d11f7",
    "defaultValue": ""
   },
   {
    "kind": "field",
    "label": "Penanggulangan",
    "indent": true,
    "id": "d11f8",
    "defaultValue": "Ya"
   },
   {
    "kind": "field",
    "label": "Komunikasi",
    "indent": true,
    "id": "d11f9",
    "defaultValue": "Ya"
   },
   {
    "kind": "field",
    "label": "Penyelamatan",
    "indent": true,
    "id": "d11f10",
    "defaultValue": "Ya"
   },
   {
    "kind": "field",
    "label": "PPPK",
    "indent": true,
    "id": "d11f11",
    "defaultValue": "Ya"
   },
   {
    "kind": "field",
    "label": "Pemadam",
    "indent": true,
    "id": "d11f12",
    "defaultValue": "Ya"
   },
   {
    "kind": "field",
    "label": "Evakuasi",
    "indent": true,
    "id": "d11f13",
    "defaultValue": "Ya"
   },
   {
    "kind": "field",
    "label": "Logistik",
    "indent": true,
    "id": "d11f14",
    "defaultValue": "Ya"
   },
   {
    "kind": "field",
    "label": "Koordinasi",
    "indent": true,
    "id": "d11f15",
    "defaultValue": "Ya"
   },
   {
    "kind": "field",
    "label": "Sosialisasi RTDK kepada penghuni",
    "id": "d11f16",
    "defaultValue": "Ya, Dilakukan minimal 1 tahun sekali"
   },
   {
    "kind": "heading",
    "text": "Penyuluhan, Pelatihan Dan Evakuasi"
   },
   {
    "kind": "field",
    "label": "Semua penghuni mendapatkan penyuluhan dan pelatihan kebakaran",
    "id": "d11f17",
    "defaultValue": "Ya, dilakukan minimal 1 tahun sekali"
   },
   {
    "kind": "field",
    "label": "Jadwal penyuluhan dan pelatihan kebakaran",
    "id": "d11f18",
    "defaultValue": "Ya, Minimal 1 tahun sekali"
   },
   {
    "kind": "field",
    "label": "Program Latihan Evakuasi",
    "id": "d11f19",
    "defaultValue": "Ya, Minimal 1 tahun sekali"
   },
   {
    "kind": "field",
    "label": "Latihan Evakuasi melibatkan semua penghuni",
    "id": "d11f20",
    "defaultValue": "Ya"
   },
   {
    "kind": "field",
    "label": "Latihan evakuasi di supervise oleh Inspektur kebakaran DPKPB",
    "id": "d11f21",
    "defaultValue": "Ya"
   },
   {
    "kind": "field",
    "label": "Program pengembangan wawasan untuk SDM",
    "id": "d11f22",
    "defaultValue": "Ya"
   },
   {
    "kind": "field",
    "label": "Kursus masalah kebakaran",
    "id": "d11f23",
    "defaultValue": "Ya, Pelatihan berkala"
   },
   {
    "kind": "field",
    "label": "Diklat masalah kebakaran",
    "id": "d11f24",
    "defaultValue": "Ya, Pelatihan berkala"
   },
   {
    "kind": "field",
    "label": "Lokakarya masalah kebakaran",
    "id": "d11f25",
    "defaultValue": "Ya"
   },
   {
    "kind": "field",
    "label": "Seminar masalah kebakaran",
    "id": "d11f26",
    "defaultValue": "Ya"
   },
   {
    "kind": "heading",
    "text": "Program Perawatan Proteksi kebakaran"
   },
   {
    "kind": "field",
    "label": "Program perawatan berkala proteksi kebakaran oleh MKKG",
    "id": "d11f27",
    "defaultValue": "Ya"
   },
   {
    "kind": "field",
    "label": "Petugas khusus untuk perawatan berkala proteksi kebakaran",
    "id": "d11f28",
    "defaultValue": "Ya"
   },
   {
    "kind": "field",
    "label": "Perawatan berkala dilakukan secara periodeik (Harian, mingguan, bulanan)",
    "id": "d11f29",
    "defaultValue": "Ya"
   },
   {
    "kind": "field",
    "label": "Perbaikan terhadap kerusakan pada sistem proteksi kebakaran",
    "id": "d11f30",
    "defaultValue": "Ya"
   },
   {
    "kind": "heading",
    "text": "Data pendukung"
   },
   {
    "kind": "grid",
    "id": "d11g1",
    "defaultRows": [
     [
      "Team Tanggap Darurat Internal Perusahaan",
      "Team Alat Pemadam Api Ringan"
     ],
     [
      "Ada",
      "Ada"
     ],
     [
      "Team Pemadam",
      "Team PPK"
     ],
     [
      "Ada",
      "Ada"
     ],
     [
      "Team Rescue",
      "Team Floor Warden"
     ],
     [
      "Ada",
      "Ada"
     ],
     [
      "Team Observer",
      "Team Informasi"
     ],
     [
      "Ada",
      ""
     ],
     [
      "Team Traffic",
      "Training Tenant Warden"
     ],
     [
      "Ada",
      "Ada"
     ],
     [
      "Training Prosedur Keadaan Darurat",
      "Training P3K"
     ],
     [
      "Ada",
      "Ada"
     ],
     [
      "Training Fire Ground",
      "Latihan Evacuation Drill"
     ],
     [
      "Ada",
      "Ada"
     ],
     [
      "Latihan Gabungan dengan Dinas pemadam Kebakaran",
      "Latihan Gabungan dengan Dinas pemadam Kebakaran"
     ],
     [
      "Ada",
      "Ada"
     ]
    ]
   }
  ]
 }
];

export function mkkgDefaultValues(): Record<string, string> {
  const values: Record<string, string> = {};
  for (const doc of MKKG_DOCUMENTS) {
    for (const block of doc.blocks) {
      if (block.kind === 'field') values[block.id] = block.defaultValue;
    }
  }
  return values;
}

export function mkkgDefaultGrids(): Record<string, string[][]> {
  const grids: Record<string, string[][]> = {};
  for (const doc of MKKG_DOCUMENTS) {
    for (const block of doc.blocks) {
      if (block.kind === 'grid') grids[block.id] = block.defaultRows.map((r) => [...r]);
    }
  }
  return grids;
}

/** Jumlah field terisi per dokumen (untuk penanda langkah wizard). */
export function mkkgFilledCounts(values: Record<string, string>): number[] {
  return MKKG_DOCUMENTS.map((doc) =>
    doc.blocks.filter((b) => b.kind === 'field' && (values[b.id] ?? '').trim() !== '').length
  );
}

export function mkkgFieldCounts(): number[] {
  return MKKG_DOCUMENTS.map(
    (doc) => doc.blocks.filter((b) => b.kind === 'field').length
  );
}
