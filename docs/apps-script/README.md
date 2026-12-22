# Pintu Data hsemhkn — Google Sheets + Drive (Tahap 0–1)

Berkas ini adalah panduan memasang **Apps Script** sebagai pintu data antara
web app hsemhkn dan Google Sheets + Drive. Pemasangan dilakukan oleh Admin
HSE memakai akun Google khusus HSE. Selama tahap ini, aplikasi tetap memakai
data lokal di browser; belum ada data yang berpindah.

## Yang disiapkan

1. **Akun Google khusus HSE** (bukan akun pribadi petugas), misalnya akun
   milik unit HSE. Unit Head HSE menjadi pemilik pendamping berkasnya.
2. Satu berkas **Google Sheets** baru, misalnya bernama `Database HSE MHKN`.
3. Folder Google Drive utama bernama `MHKN HSE` (sudah dibuat, beserta
   subfolder `ronde`, `insiden`, `tenant`, `ceklis`, `logbook`,
   `komite-k3`, `tanda-tangan`, dan `dokumen-final`). Apps Script memakai
   folder itu dan membuat subfolder yang belum ada secara otomatis.

## Langkah memasang Apps Script

1. Masuk ke akun Google khusus HSE, buka berkas Google Sheets
   `Database HSE MHKN`.
2. Klik menu **Extensions → Apps Script**.
3. Hapus isi editor, lalu tempel seluruh isi berkas `Code.gs` dari folder ini.
4. Buat kunci rahasia: teks panjang acak yang hanya diketahui Admin HSE
   (misalnya gabungan huruf, angka, dan simbol sepanjang 32 karakter atau
   lebih). **Jangan mengirim kunci ini lewat chat.**
5. Di Apps Script, buka **Project Settings → Script Properties**, lalu
   tambahkan properti:
   - Nama: `HSE_SECRET`
   - Nilai: kunci rahasia yang baru dibuat.
6. Klik **Deploy → New deployment**, pilih jenis **Web app**, lalu atur:
   - **Execute as:** Me (akun HSE)
   - **Who has access:** Anyone with the link
7. Klik **Deploy**, izinkan akses yang diminta Google, lalu salin alamat
   Web App yang berakhiran `/exec`.
8. Buka hsemhkn → **Kontrol Pengguna** (khusus Admin) → bagian
   **Sumber Data Google Sheets + Drive**. Tempel alamat Web App dan kunci
   rahasianya, klik **Simpan Sambungan**, lalu **Uji Sambungan**. Bila
   berhasil, tampil nama spreadsheet yang terhubung.

## Saklar sumber data per modul

Di bagian yang sama ada saklar per kelompok modul (insiden, ronde, ceklis,
tenant, logbook, HSI/HVA/FSRA, Komite K3, antrean verifikator, pengaturan).
Bawaannya semua **Lokal**. Saklar dialihkan ke **Sheets** satu modul pada
satu waktu pada tahap berikutnya, sesudah modul itu teruji. Mengembalikan
saklar ke **Lokal** adalah jalan kembali (rollback) bila ada masalah; data
yang sudah masuk Sheets tidak terhapus.

## Tab Sheets yang akan terbentuk

Tab dibuat otomatis saat pertama kali ditulis. Pemetaan kelompok data:

| Kelompok | Tab |
| --- | --- |
| Pelaporan Insiden | `insiden` |
| Ronde Fasilitas | `ronde`, `ronde_temuan` |
| Ceklis berkala | `ceklis_apar`, `ceklis_hydrant`, `pengujian_hydrant`, `ceklis_p3k`, `ceklis_k3`, `ceklis_lainnya` |
| Inspeksi Tenant | `tenant_hasil`, `tenant_temuan` |
| Logbook & TPS | `logbook_b3`, `sampah_domestik`, `kiriman_tps` |
| HSI/HVA/FSRA | `hsi_jawaban`, `hva_peristiwa`, `fsra` |
| Komite K3 | `komite_k3` |
| Antrean Verifikator | `antrean_verifikator` |
| Pengaturan & data induk | `pengaturan`, `inventaris` |

Setiap tab memakai kolom bersama di awal: `id`, `dibuat_pada`, `diubah_pada`,
`dibuat_oleh`, `status`. Kolom berikutnya mengikuti isian formulir modulnya.

## Foto, lampiran, dan kompresi

Foto dan lampiran disimpan sebagai berkas di folder Drive `MHKN HSE`
(subfolder per kelompok: `ronde`, `insiden`, `tenant`, `ceklis`,
`logbook`, `komite-k3`, `tanda-tangan`, `dokumen-final`). Sheets hanya
menyimpan ID dan tautan berkasnya.

Sebelum diunggah, foto dikompresi di perangkat petugas:

- **Foto temuan/dokumentasi:** lebar maksimum ±1600 piksel, kualitas JPEG ±78%.
- **Foto dokumen** (tulisannya harus terbaca): lebar maksimum ±2000 piksel,
  kualitas ±90%.
- **Tanda tangan digital:** PNG utuh, tanpa kompresi, agar garisnya tajam.

Nama berkas mengikuti kode datanya (contoh `ronde-2026-12-lantai-3-001.jpg`)
agar mudah dicocokkan dengan baris Sheets. Penghapusan foto hanya lewat web
app agar baris dan berkasnya tetap sejalan.

## Tahap 1: kiriman TPS publik

Sesudah kode Tahap 1 tayang, perbarui Apps Script yang sudah terpasang:

1. Buka proyek Apps Script **Pintu Data HSE MHKN**, ganti seluruh isi
   `Kode.gs` dengan isi `Code.gs` terbaru dari folder ini, lalu simpan.
   Properti `HSE_SECRET` dan `SPREADSHEET_ID` tidak berubah.
2. Klik **Deploy → Manage deployments → Edit (pensil)**, pilih
   **Version: New version**, lalu **Deploy**. Alamat `/exec` tetap sama.
3. Di Vercel (project hsemhkn), tambahkan environment variable
   Production: `HSE_SHEETS_URL` (alamat `/exec` yang sama) dan
   `HSE_SHEETS_SECRET` (kunci yang sama dengan `HSE_SECRET`), lalu
   tayangkan ulang. Kunci ini hanya hidup di server; pengirim publik
   tidak pernah melihatnya.
4. Di hsemhkn → Kontrol Pengguna, pastikan Uji Sambungan berhasil,
   lalu alihkan saklar **Logbook B3, Sampah Domestik & TPS** ke Sheets.

Alur kiriman: formulir publik TPS mengirim baris ke tab `kiriman_tps`
(status `menunggu`) dan paraf petugas ke Drive folder `logbook`.
Admin meninjau kiriman di halaman Sampah Domestik (panel Kiriman TPS):
**Terima** memasukkannya ke Log Book, **Tolak** menandainya ditolak
dengan catatan. Bila jaringan pengirim gagal, kiriman antre di
perangkat pengirim dan terkirim lagi otomatis. Mengembalikan saklar
ke **Lokal** menghentikan kiriman Sheets baru (rollback); data yang
sudah masuk tidak terhapus.

Batas jujur Tahap 1: formulir publik terbuka bagi siapa pun yang
membuka halamannya, jadi kiriman palsu mungkin masuk — perlindungannya
adalah tinjauan Admin sebelum kiriman masuk Log Book. Entri manual
Admin dan Log Book B3 tetap lokal pada tahap ini.

## Keamanan dan batas jujur

- Setiap permintaan wajib membawa kunci `HSE_SECRET`. Kunci berada di sisi
  web app, jadi perlindungannya bukan login per pengguna. Ganti kunci secara
  berkala: ubah nilai `HSE_SECRET` di Script Properties, lalu perbarui
  kuncinya di Kontrol Pengguna.
- Akses berkas Sheets/Drive batasi hanya untuk pemilik akun HSE dan 1–2
  admin; petugas lain cukup memakai web app.
- Akun Google gratis mempunyai kuota Apps Script harian (antara lain total
  waktu jalan ±90 menit per hari). Bila kuota habis, isian tetap tersimpan
  sebagai draf lokal dan terkirim sesudah sambungan pulih.
- Bila nanti pindah ke database lain atau ganti akun Google, data Sheets
  dapat diekspor dan berkas Drive dipindahkan kepemilikannya; tidak ada
  penguncian permanen.


## Modul logbook dan aksi generik tab_* (program migrasi dipercepat)

Modul pertama yang berpindah penuh adalah **logbook** (Limbah B3 +
Sampah Domestik + kiriman TPS). Log Book membaca/menulis tab
`logbook_b3` dan `sampah_domestik` lewat pintu server aplikasi
(`api/sheets-data.ts`, kunci hanya di server), gambar paraf
petugas/HSE tersimpan di Drive folder `logbook`, dan barisnya
memuat kolom ringkas plus `data_json` berisi entri lengkap.

`Code.gs` menyediakan aksi generik `tab_list`, `tab_upsert`,
`tab_delete`, `tab_upload`, dan `tab_download` yang dibatasi
daftar putih 21 tab dan 8 subfolder rencana Tahap 0. Modul
berikutnya (insiden, ceklis, tenant, ronde, HSI/HVA/FSRA,
Komite K3, antrean, pengaturan) cukup menambah daftar putih
modul/tab/kolom di `api/sheets-data.ts` — Apps Script tidak
perlu di-Deploy ulang per modul. Setiap pembaruan `Code.gs`
tetap perlu ditempel ulang ke editor Apps Script lalu
**Deploy → Manage deployments → Edit → Version: New version**
supaya alamat `/exec` tetap sama.
