/**
 * Pengujian MCFA — Pemeriksaan dan Pengujian MCFA Gedung MHKN.
 *
 * Sumber isian: berkas unggahan pengguna
 * assement_sistem_kebakaran_MHKN_Desember_2026.xlsx (sheet MHKN),
 * dibaca lengkap 2026-12-29: 8 kelompok, 24 item. Kolom form:
 * Item, Ya/Tidak, Keterangan, Metode Pengujian, Tindak Lanjut,
 * Dokumentasi, Due Date, PIC.
 *
 * Kelompok pertama di Excel tidak berjudul kelompok (langsung di
 * bawah judul "PEMERIKSAAN DAN PENGUJIAN MCFA"), jadi diberi nama
 * "Pemeriksaan dan Pengujian MCFA". Due Date dan PIC di Excel
 * hanya terisi pada baris pertama tiap kelompok (sel gabungan),
 * jadi seed mempertahankan letak itu apa adanya.
 *
 * Dokumentasi: Excel memuat 15 foto tertanam pada kolom
 * Dokumentasi. Foto itu tidak ditanam ke kode (ukuran berkas
 * ±2,7 MB dan seed harus ringan untuk sinkronisasi spreadsheet);
 * kolom Dokumentasi seed diisi catatan rujukan berkasnya, dan
 * form menyediakan unggah foto dokumentasi per item pada kolom
 * Dokumentasi (maks 3 foto/item, terkompresi) untuk pengujian
 * berikutnya, di samping foto dokumentasi umum tingkat record.
 */
import type { McfaPengujianItem, McfaPengujianPayload } from '../types/hse';

export const PENGUJIAN_MCFA_SUBCATEGORY = 'Pengujian MCFA';
export const PENGUJIAN_MCFA_SEED_KEY = 'mcfa-desember-2026-v1';

export interface McfaTemplateGroup {
  kelompok: string;
  items: { no: number; item: string }[];
}

export const MCFA_PENGUJIAN_TEMPLATE: McfaTemplateGroup[] = [
  {
    "kelompok": "Pemeriksaan dan Pengujian MCFA",
    "items": [
      {
        "no": 1,
        "item": "Seluruh gedung telah terhubung ke sistem MCFA"
      },
      {
        "no": 2,
        "item": "Setiap sistem MCFA memiliki komputer monitoring & printer berfungsi"
      },
      {
        "no": 3,
        "item": "Komputer dan printer MCFA selalu aktif (tidak dimatikan)"
      },
      {
        "no": 4,
        "item": "Tidak terdapat error/fault/detector aktif yang belum ditindaklanjuti"
      },
      {
        "no": 5,
        "item": "Tersedia log/riwayat alarm detector di control room"
      }
    ]
  },
  {
    "kelompok": "Uji Baterai (Power Back Up)",
    "items": [
      {
        "no": 1,
        "item": "MCFA tetap berfungsi saat PLN & genset dimatikan (mode baterai dan UPS)"
      }
    ]
  },
  {
    "kelompok": "Uji Detector & MCP",
    "items": [
      {
        "no": 1,
        "item": "Setiap detector/MCP mengirim sinyal ke panel MCFA"
      },
      {
        "no": 2,
        "item": "Aktivasi detector memicu general alarm"
      }
    ]
  },
  {
    "kelompok": "Uji Operational MCFA",
    "items": [
      {
        "no": 1,
        "item": "Security mampu mengoperasikan panel sesuai SOP"
      },
      {
        "no": 2,
        "item": "General alarm mengaktifkan seluruh sirene & system paging aktif"
      }
    ]
  },
  {
    "kelompok": "Uji Lift (Fire Mode)",
    "items": [
      {
        "no": 1,
        "item": "Lift homing ke lantai evakuasi saat alarm"
      },
      {
        "no": 2,
        "item": "Fireman switch berfungsi normal"
      }
    ]
  },
  {
    "kelompok": "Uji Tangga Darurat",
    "items": [
      {
        "no": 1,
        "item": "Akses tangga terkunci pada kondisi normal"
      },
      {
        "no": 2,
        "item": "Saat general alarm pintu terbuka otomatis"
      },
      {
        "no": 3,
        "item": "Saat general alarm Exhaust fan tangga aktif otomatis"
      }
    ]
  },
  {
    "kelompok": "Uji Pompa Kebakaran & Hydrant",
    "items": [
      {
        "no": 1,
        "item": "Jockey pump start otomatis"
      },
      {
        "no": 2,
        "item": "Electric pump berfungsi normal"
      },
      {
        "no": 3,
        "item": "Diesel pump berfungsi normal"
      },
      {
        "no": 4,
        "item": "Tekanan pompa 7 - 10 bar"
      },
      {
        "no": 5,
        "item": "Tidak ada kebocoran instalasi"
      },
      {
        "no": 6,
        "item": "Pipa & aksesoris hydrant lengkap dan baik"
      }
    ]
  },
  {
    "kelompok": "Uji Evakuasi Lift Terjebak",
    "items": [
      {
        "no": 1,
        "item": "Teknisi mampu rescue sesuai SOP"
      },
      {
        "no": 2,
        "item": "Waktu penyelamatan ≤ 5 menit"
      },
      {
        "no": 3,
        "item": "Proses aman tanpa risiko keselamatan"
      }
    ]
  }
];

/** Item kosong dari template, untuk pengujian baru. */
export function emptyMcfaPengujianItems(): McfaPengujianItem[] {
  return MCFA_PENGUJIAN_TEMPLATE.flatMap((group, gi) =>
    group.items.map((item) => ({
      id: `mcfa-${gi + 1}-${item.no}`,
      kelompok: group.kelompok,
      no: item.no,
      item: item.item,
      yaTidak: '' as const,
      keterangan: '',
      metodePengujian: '',
      tindakLanjut: '',
      dokumentasi: '',
      dueDate: '',
      pic: '',
    }))
  );
}

const SEED_ITEMS: McfaPengujianItem[] = [
  {
    "id": "mcfa-1-1",
    "kelompok": "Pemeriksaan dan Pengujian MCFA",
    "no": 1,
    "item": "Seluruh gedung telah terhubung ke sistem MCFA",
    "yaTidak": "Ya",
    "keterangan": "1. Lift Pesengger Mitsubishi, Pintu utama Lobby dan IGD belum terkoneksi MCFA\n2. Time delay MCFA dari stage 1 lokal, Stage 2 Bell & Lamp dan Stage 3 General Alarm 3 menit",
    "metodePengujian": "Pengujian melalui MCFA di lihat dari MAP PC/Monitor di ruang FCC",
    "tindakLanjut": "1. Penambahan modul MCFA melalui vendor Hociki\n2. Budget 2027 untuk penambahan modul MCFA\n3. Melakukan Koordinasi dengan vendor Hociki untuk pengaturan waktu time delay stage MCFA",
    "dokumentasi": "",
    "dueDate": "2027-06-30",
    "pic": "FMS & IT"
  },
  {
    "id": "mcfa-1-2",
    "kelompok": "Pemeriksaan dan Pengujian MCFA",
    "no": 2,
    "item": "Setiap sistem MCFA memiliki komputer monitoring & printer berfungsi",
    "yaTidak": "Ya",
    "keterangan": "komputer dan printer tersedia dan secara kebutuhan perlu ada nya penambahan sistem dan pergantian PC dan printer karena sudah over kapasitas",
    "metodePengujian": "Pengujian melalui MCFA di lihat dari monitoring  sistem fire net apabila ada indikasi trouble atau alarm otomatis ngeprint indikasi",
    "tindakLanjut": "1. Sudah di lakukan koordinasi dengan IT  terkait pergantian PC & Printer  MCFA, terkendala terkendala membuka sistem MCFA \n2. Menguhungi vendor Hociki",
    "dokumentasi": "",
    "dueDate": "",
    "pic": ""
  },
  {
    "id": "mcfa-1-3",
    "kelompok": "Pemeriksaan dan Pengujian MCFA",
    "no": 3,
    "item": "Komputer dan printer MCFA selalu aktif (tidak dimatikan)",
    "yaTidak": "Ya",
    "keterangan": "komputer dan printer tersedia dan secara kebutuhan perlu ada nya penambahan sistem dan pergantian PC karena sudah over kapasitas penyimpanan (versi lama)",
    "metodePengujian": "Pengujian melalui MCFA di lihat dari monitoring  sistem fire net apabila ada indikasi trouble atau alarm otomatis ngeprint indikasi",
    "tindakLanjut": "1. Sudah di lakukan koordinasi dengan IT  terkait pergantian PC MCFA, terkendala terkendala membuka sistem MCFA \n3. Menguhungi vendor Hociki",
    "dokumentasi": "",
    "dueDate": "",
    "pic": ""
  },
  {
    "id": "mcfa-1-4",
    "kelompok": "Pemeriksaan dan Pengujian MCFA",
    "no": 4,
    "item": "Tidak terdapat error/fault/detector aktif yang belum ditindaklanjuti",
    "yaTidak": "Ya",
    "keterangan": "gedung MHKN aman secara sistem dan tidak ada trouble",
    "metodePengujian": "Pengujian melalui pengasapan detektor di koridor lantai 1",
    "tindakLanjut": "Melakukan pengujian bekala tiap 3 bulan sekali",
    "dokumentasi": "",
    "dueDate": "",
    "pic": ""
  },
  {
    "id": "mcfa-1-5",
    "kelompok": "Pemeriksaan dan Pengujian MCFA",
    "no": 5,
    "item": "Tersedia log/riwayat alarm detector di control room",
    "yaTidak": "Ya",
    "keterangan": "Sistem Log tersedia dan berfungsi normal",
    "metodePengujian": "Pengujian melalui MCFA di lihat dari panel PC/Monitor di ruang FCC",
    "tindakLanjut": "1. Melakukan monitoring harian dari FCC melalui buku pencatatan                                                              \n2. Membuat  portal jika terjadi kerusakan",
    "dokumentasi": "",
    "dueDate": "",
    "pic": ""
  },
  {
    "id": "mcfa-2-1",
    "kelompok": "Uji Baterai (Power Back Up)",
    "no": 1,
    "item": "MCFA tetap berfungsi saat PLN & genset dimatikan (mode baterai dan UPS)",
    "yaTidak": "Ya",
    "keterangan": "Sistem di backup oleh baterai dan UPS",
    "metodePengujian": "Penonaktifan MCB power PLN",
    "tindakLanjut": "Melakukan pergantian baterai MCFA setiap lima tahun sekali",
    "dokumentasi": "",
    "dueDate": "2027-06-30",
    "pic": "FMS"
  },
  {
    "id": "mcfa-3-1",
    "kelompok": "Uji Detector & MCP",
    "no": 1,
    "item": "Setiap detector/MCP mengirim sinyal ke panel MCFA",
    "yaTidak": "Ya",
    "keterangan": "1. sinyal terkirim , pengujian pada tanggal 24 desember 2026",
    "metodePengujian": "Menekan manual call poin di box hidrant lantai 5",
    "tindakLanjut": "1. Melakukan pengujian berkala setiap tiga bulan\n2. Melakukan koordinasi dengan vendor Hociki untuk melakukan perbaikan system panel MCFA",
    "dokumentasi": "",
    "dueDate": "2027-04-30",
    "pic": "FMS & HSE"
  },
  {
    "id": "mcfa-3-2",
    "kelompok": "Uji Detector & MCP",
    "no": 2,
    "item": "Aktivasi detector memicu general alarm",
    "yaTidak": "Ya",
    "keterangan": "sinyal terkirim , pengujian pada tanggal 24 desember 2026",
    "metodePengujian": "Pengujian melalui pengasapan setiap detektor kemudian sinyal terkirim ke panel MCFA",
    "tindakLanjut": "Melakukan pengujian berkala setiap tiga bulan",
    "dokumentasi": "",
    "dueDate": "",
    "pic": ""
  },
  {
    "id": "mcfa-4-1",
    "kelompok": "Uji Operational MCFA",
    "no": 1,
    "item": "Security mampu mengoperasikan panel sesuai SOP",
    "yaTidak": "Ya",
    "keterangan": "Security FCC mampu mengoperasikan MCFA",
    "metodePengujian": "Melakukan resosialisasi SPO pengoperasian MCFA ke petugas Security fcc dan Tim FMS terkait dengan kewenangan pengoperasian MCFA",
    "tindakLanjut": "Melakukan resosialisasi SPO pengoperasian MCFA ke petugas Security fcc dan Tim FMS terkait dengan kewenangan pengoperasian MCFA",
    "dokumentasi": "",
    "dueDate": "2027-04-30",
    "pic": "HSE & GA"
  },
  {
    "id": "mcfa-4-2",
    "kelompok": "Uji Operational MCFA",
    "no": 2,
    "item": "General alarm mengaktifkan seluruh sirene & system paging aktif",
    "yaTidak": "Ya",
    "keterangan": "Sirine atau Alarm berfungsi normal dan tidak ada paging otomatis \"fire\" saat terjadi general alarm",
    "metodePengujian": "Pengujian melalui MCFA di lihat dari panel PC/Monitor di ruang FCC",
    "tindakLanjut": "Melakukan pengajuan paging otomatis saat terjadi general alarm melalui vendor hociki",
    "dokumentasi": "",
    "dueDate": "",
    "pic": ""
  },
  {
    "id": "mcfa-5-1",
    "kelompok": "Uji Lift (Fire Mode)",
    "no": 1,
    "item": "Lift homing ke lantai evakuasi saat alarm",
    "yaTidak": "Ya",
    "keterangan": "sistem berfungsi normal, saat pengujian pada tanggal 24 desember 2027",
    "metodePengujian": "1. Pengujian melalui MCFA di lihat dari panel PC/Monitor lift di ruang FCC\n2. Pengujian manual melalui tombol fire man switch yang ada di depan lift",
    "tindakLanjut": "Melakukan pengujian berkala setiap tiga bulan",
    "dokumentasi": "",
    "dueDate": "2027-04-30",
    "pic": "FMS"
  },
  {
    "id": "mcfa-5-2",
    "kelompok": "Uji Lift (Fire Mode)",
    "no": 2,
    "item": "Fireman switch berfungsi normal",
    "yaTidak": "Ya",
    "keterangan": "fireman berfungsi normal",
    "metodePengujian": "Pengujian manual melalui tombol fire man switch yang ada di depan lift dan pengoperasian lift manual dengan operator",
    "tindakLanjut": "Melakukan pengujian berkala setiap tiga bulan",
    "dokumentasi": "",
    "dueDate": "",
    "pic": ""
  },
  {
    "id": "mcfa-6-1",
    "kelompok": "Uji Tangga Darurat",
    "no": 1,
    "item": "Akses tangga terkunci pada kondisi normal",
    "yaTidak": "Ya",
    "keterangan": "Kondisi normal terkunci",
    "metodePengujian": "Mendorong pintu tangga darurat",
    "tindakLanjut": "Berkoordinasi dengan IT apabila ada kerusakan akses pintu rusak",
    "dokumentasi": "",
    "dueDate": "2026-04-30",
    "pic": "FMS"
  },
  {
    "id": "mcfa-6-2",
    "kelompok": "Uji Tangga Darurat",
    "no": 2,
    "item": "Saat general alarm pintu terbuka otomatis",
    "yaTidak": "Ya",
    "keterangan": "Kondisi normal/release saat terjadi general alarm",
    "metodePengujian": "Pengujian melalui MCFA di lihat dari visual dan mengecek pintu",
    "tindakLanjut": "Berkoordinasi dengan IT apabila ada kerusakan akses pintu rusak",
    "dokumentasi": "",
    "dueDate": "",
    "pic": ""
  },
  {
    "id": "mcfa-6-3",
    "kelompok": "Uji Tangga Darurat",
    "no": 3,
    "item": "Saat general alarm Exhaust fan tangga aktif otomatis",
    "yaTidak": "Ya",
    "keterangan": "Kondisi normal dan berfungsi saat terjadi general alarm dan penggunaan manual dengan kecepatan angin 3,5 knot sisi timur dan 1,0 knot sisi barat",
    "metodePengujian": "Pengujian melalui MCFA di lihat dari flow laju angin",
    "tindakLanjut": "Berkoordinasi dengan FMS apabila ada kerusakan di Exhaust Fan tangga darurat",
    "dokumentasi": "",
    "dueDate": "",
    "pic": ""
  },
  {
    "id": "mcfa-7-1",
    "kelompok": "Uji Pompa Kebakaran & Hydrant",
    "no": 1,
    "item": "Jockey pump start otomatis",
    "yaTidak": "Ya",
    "keterangan": "Jokey pump system otomatis fungsi Cut in 9 bar, cut off 10 bar",
    "metodePengujian": "Melalui drain sprinkle",
    "tindakLanjut": "1. Melakukan dailiy log sheet\n2. Melakukan pengujian melalui drain sprinkle setiap tiga bulan sekali\n3. Melakukan pengujian fungsi hidran setiap satu bulan sekali",
    "dokumentasi": "",
    "dueDate": "2026-04-30",
    "pic": "FMS"
  },
  {
    "id": "mcfa-7-2",
    "kelompok": "Uji Pompa Kebakaran & Hydrant",
    "no": 2,
    "item": "Electric pump berfungsi normal",
    "yaTidak": "Ya",
    "keterangan": "Elektric pump system otomatis fungsi, Cut in 7 bar",
    "metodePengujian": "Melalui drain sprinkle",
    "tindakLanjut": "1. Melakukan dailiy log sheet\n2. Melakukan pengujian melalui drain sprinkle setiap tiga bulan sekali\n3. Melakukan pengujian fungsi hidran setiap satu bulan sekali",
    "dokumentasi": "",
    "dueDate": "",
    "pic": ""
  },
  {
    "id": "mcfa-7-3",
    "kelompok": "Uji Pompa Kebakaran & Hydrant",
    "no": 3,
    "item": "Diesel pump berfungsi normal",
    "yaTidak": "Ya",
    "keterangan": "Diesel pump system otomatis fungsi, Cut in 6 bar",
    "metodePengujian": "Melalui drain sprinkle",
    "tindakLanjut": "1. Melakukan dailiy log sheet\n2. Melakukan pengujian melalui drain sprinkle setiap tiga bulan sekali\n3. Melakukan pengujian fungsi hidran setiap satu bulan sekali",
    "dokumentasi": "",
    "dueDate": "",
    "pic": ""
  },
  {
    "id": "mcfa-7-4",
    "kelompok": "Uji Pompa Kebakaran & Hydrant",
    "no": 4,
    "item": "Tekanan pompa 7 - 10 bar",
    "yaTidak": "Ya",
    "keterangan": "Stanby di posisi 10 bar",
    "metodePengujian": "Melalui drain sprinkle",
    "tindakLanjut": "1. Melakukan dailiy log sheet\n2. Melakukan pengujian melalui drain sprinkle setiap tiga bulan sekali\n3. Melakukan pengujian fungsi hidran setiap satu bulan sekali",
    "dokumentasi": "",
    "dueDate": "",
    "pic": ""
  },
  {
    "id": "mcfa-7-5",
    "kelompok": "Uji Pompa Kebakaran & Hydrant",
    "no": 5,
    "item": "Tidak ada kebocoran instalasi",
    "yaTidak": "Ya",
    "keterangan": "Tidak ada kebocoran instalasi",
    "metodePengujian": "Melihat secara visual pompa otomatis off dari presure switch di ruang pompa hydrant",
    "tindakLanjut": "1. Melakukan dailiy log sheet\n2. Melakukan pengujian melalui drain sprinkle setiap tiga bulan sekali\n3. Melakukan pengujian fungsi hidran setiap satu bulan sekali",
    "dokumentasi": "",
    "dueDate": "",
    "pic": ""
  },
  {
    "id": "mcfa-7-6",
    "kelompok": "Uji Pompa Kebakaran & Hydrant",
    "no": 6,
    "item": "Pipa & aksesoris hydrant lengkap dan baik",
    "yaTidak": "Ya",
    "keterangan": "pipa dan aksesoris hydrant lengkap dan baik",
    "metodePengujian": "Melalui drain sprinkle",
    "tindakLanjut": "1. Melakukan dailiy log sheet\n2. Melakukan pengujian melalui drain sprinkle setiap tiga bulan sekali\n3. Melakukan pengujian fungsi hidran setiap satu bulan sekali",
    "dokumentasi": "",
    "dueDate": "",
    "pic": ""
  },
  {
    "id": "mcfa-8-1",
    "kelompok": "Uji Evakuasi Lift Terjebak",
    "no": 1,
    "item": "Teknisi mampu rescue sesuai SOP",
    "yaTidak": "Ya",
    "keterangan": "sudah di lakukan uji evakuasi terjebak lift pada tanggal 24/12/2026",
    "metodePengujian": "1. Matikan lift pada saat posisi normal pintu tertutup\n2. Buka pintu manual dari luar",
    "tindakLanjut": "Melakukan pelatihan uji evakuasi terjebak dalam lift setiap tiga bulan sekali berkoordinasi dengan vendor kone dan mitsubishi",
    "dokumentasi": "",
    "dueDate": "2027-04-30",
    "pic": "FMS, GA & HSE"
  },
  {
    "id": "mcfa-8-2",
    "kelompok": "Uji Evakuasi Lift Terjebak",
    "no": 2,
    "item": "Waktu penyelamatan ≤ 5 menit",
    "yaTidak": "Ya",
    "keterangan": "Waktu penyelamatan 1 menit 58 detik",
    "metodePengujian": "1. Melakukan levelan car lift sampai lantai terdekat\n2. Pembukaan pintu manual dari luar",
    "tindakLanjut": "Melakukan pelatihan uji evakuasi terjebak dalam lift setiap tiga bulan sekali berkoordinasi dengan vendor kone dan mitsubishi",
    "dokumentasi": "",
    "dueDate": "",
    "pic": ""
  },
  {
    "id": "mcfa-8-3",
    "kelompok": "Uji Evakuasi Lift Terjebak",
    "no": 3,
    "item": "Proses aman tanpa risiko keselamatan",
    "yaTidak": "Ya",
    "keterangan": "selama proses evakuasi aman tidak ada mengalami cidera",
    "metodePengujian": "1. Melakukan levelan car lift sampai lantai terdekat\n2. Pembukaan pintu manual dari luar",
    "tindakLanjut": "Melakukan pelatihan uji evakuasi terjebak dalam lift setiap tiga bulan sekali berkoordinasi dengan vendor kone dan mitsubishi",
    "dokumentasi": "",
    "dueDate": "",
    "pic": ""
  }
];

/**
 * Data pertama Desember 2026 dari Excel unggahan. Seed hanya
 * dimasukkan sekali oleh PengujianMcfaSection bila belum ada
 * record Pengujian MCFA sama sekali dan penanda seed di
 * perangkat belum ada; seed tidak menimpa data pengguna.
 */
export function mcfaDesember2026Seed(): McfaPengujianPayload {
  return {
    periode: 'Desember 2026',
    tanggalPengujian: '2026-12-24',
    gedung: 'Gedung MHKN',
    seedKey: PENGUJIAN_MCFA_SEED_KEY,
    catatanUmum:
      'Data pertama dari berkas assement_sistem_kebakaran_MHKN_Desember_2026.xlsx. Dokumentasi foto (15 foto) ada pada kolom Dokumentasi berkas Excel tersebut.',
    items: SEED_ITEMS.map((item) => ({
      ...item,
      dokumentasi:
        item.dokumentasi ||
        'Foto dokumentasi pada berkas Excel Desember 2026 (kolom Dokumentasi).',
    })),
  };
}
