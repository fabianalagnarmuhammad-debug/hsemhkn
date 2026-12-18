# SSO Portal HSE MHKN → Risk Register FMSGA (PCRA)

Dokumen ini untuk tim Risk Register (Jimmy/Aris) yang mengimplementasikan sisi
penerima SSO dari Portal HSE MHKN (`hsemhkn.my.id`). Menu **Konstruksi & Renovasi**
di Portal HSE membuka PCRA Risk Register dengan token SSO satu kali pakai,
sehingga pengguna langsung masuk sebagai **User** tanpa login ulang.

Nilai kunci bersama **tidak** ditulis di dokumen ini maupun di repo. Kunci
disepakati lewat jalur aman (bukan chat/repo) dan dipasang sebagai environment
variable di kedua aplikasi (lihat bagian "Kunci bersama").

## Alur

1. Pengguna yang sudah masuk di Portal HSE mengklik menu sidebar
   **Konstruksi & Renovasi** (ikon tautan eksternal di sisi kanan menu).
2. Browser meminta token ke server Portal HSE:
   `POST /api/sso/risk-register-token` (same-origin, JSON
   `{ "name": "...", "employeeCode": "..." }` dari sesi pengguna saat ini).
3. Server Portal HSE membuat JWT HS256 berumur 300 detik dan membalas
   `{ "token": "...", "expiresInSeconds": 300, ... }`.
4. Browser membuka tab baru ke:

   ```text
   https://riskregisterfmsga.my.id/?tab=pcra&sso=<token>
   ```

5. Risk Register memverifikasi token (bagian "Verifikasi di sisi penerima"),
   membuat sesi User, menghapus `sso` dari URL, lalu menampilkan
   tab PCRA.
6. Bila token tidak valid/kedaluwarsa/sudah dipakai, Risk Register menampilkan
   halaman login normal (tanpa pesan teknis yang membocorkan detail token).
7. Bila SSO di Portal HSE belum aktif (server membalas 503), Portal HSE tetap
   membuka `https://riskregisterfmsga.my.id/?tab=pcra` tanpa token dan
   menampilkan pemberitahuan bahwa SSO belum aktif; pengguna masuk manual.

## Format token

- Jenis: JWT, algoritma tanda tangan **HS256** (HMAC SHA-256).
- Header: `{ "alg": "HS256", "typ": "JWT" }`.
- Parameter URL: `sso` (nilai JWT, URL-encoded oleh pengirim).
- Masa berlaku: **300 detik** (`exp - iat = 300`).

Klaim payload:

| Klaim           | Isi                                                                 |
| --------------- | ------------------------------------------------------------------- |
| `iss`           | `"hsemhkn.my.id"` (tetap)                                                  |
| `aud`           | `"riskregisterfmsga.my.id"` (tetap)                                        |
| `sub`           | Kode karyawan pengguna bila tersedia di sesi; bila tidak, nama pengguna |
| `name`          | Nama tampilan pengguna dari sesi Portal HSE                          |
| `employee_code` | Kode karyawan; hanya ada bila tersedia di sesi (boleh tidak ada)     |
| `typ`           | `"sso-login"` (tetap) |
| `role`          | `"user"` (tetap)                                                    |
| `iat`           | Waktu terbit, detik Unix                                             |
| `exp`           | `iat + 300`, detik Unix                                              |
| `jti`           | ID unik token (UUID acak); satu token hanya boleh dipakai sekali     |

Contoh payload (nilai contoh, bukan token sungguhan):

```json
{
  "iss": "hsemhkn.my.id",
  "aud": "riskregisterfmsga.my.id",
  "sub": "MHKN-HSE-001",
  "name": "Fabian",
  "employee_code": "MHKN-HSE-001",
  "role": "user",
  "typ": "sso-login",
  "iat": 1766053200,
  "exp": 1766053500,
  "jti": "9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d"
}
```

## Verifikasi di sisi penerima

Lakukan semua langkah ini di server Risk Register (bukan hanya di browser)
sebelum membuat sesi:

1. Ambil nilai `sso` dari query string. Bila tidak ada, lanjutkan ke
   login normal.
2. Pisahkan JWT menjadi tiga bagian `header.payload.signature`
   (base64url). Tolak bila format tidak sesuai.
3. Baca header: `alg` harus persis `"HS256"`. Tolak `none` dan algoritma
   lain apa pun.
4. Verifikasi tanda tangan HMAC SHA-256 atas `header.payload` memakai
   `SSO_SHARED_SECRET`. Gunakan perbandingan konstan-waktu
   (mis. `crypto.subtle.verify` atau `timingSafeEqual`).
5. Periksa klaim:
   - `iss` persis `"hsemhkn.my.id"`;
   - `aud` persis `"riskregisterfmsga.my.id"`;
   - `role` persis `"user"`;
   - `exp` lebih besar dari waktu server sekarang. Toleransi selisih jam
     maksimum 60 detik boleh diberikan;
   - `iat` tidak jauh di masa depan (toleransi yang sama).
6. Periksa `jti` satu kali pakai:
   - simpan `jti` yang sudah berhasil dipakai sampai `exp` token itu
     (ditambah toleransi jam) lewat;
   - tolak token bila `jti` sudah pernah dipakai;
   - penyimpanan harus bersama untuk semua instance server (basis data /
     cache bersama), bukan hanya memori satu proses, bila Risk Register
     berjalan di lebih dari satu instance.
7. Segera hapus token dari URL setelah verifikasi berhasil (dan juga saat
   gagal), misalnya dengan `history.replaceState` ke
   `/?tab=pcra`, agar token tidak tersimpan di riwayat browser atau
   terkirim sebagai `Referer` ke pihak ketiga.
8. Buat sesi User Risk Register untuk `name` / `sub` dari token, lalu
   tampilkan tab PCRA.
9. Bila langkah mana pun gagal (tanda tangan salah, kedaluwarsa, `jti`
   sudah dipakai, klaim tidak sesuai): jangan buat sesi; tampilkan login
   normal dengan pesan umum. Jangan catat nilai token ke log.

Catatan keamanan token di URL: token dapat muncul di log akses server dan
riwayat browser. Umur 300 detik + satu kali pakai + penghapusan dari URL
membatasi risikonya. Sisi penerima sebaiknya tidak mencatat query string
lengkap untuk halaman ini, dan seluruh alur wajib HTTPS.

Contoh kerangka verifikasi (Node, Web Crypto; sesuaikan dengan stack
Risk Register):

```js
async function verifySsoToken(token, secret) {
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [headerSeg, payloadSeg, signatureSeg] = parts;

  const decode = (seg) =>
    JSON.parse(new TextDecoder().decode(base64UrlDecode(seg)));
  const header = decode(headerSeg);
  if (header.alg !== 'HS256') return null;

  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['verify']
  );
  const valid = await crypto.subtle.verify(
    'HMAC',
    key,
    base64UrlDecode(signatureSeg),
    new TextEncoder().encode(`${headerSeg}.${payloadSeg}`)
  );
  if (!valid) return null;

  const claims = decode(payloadSeg);
  const now = Math.floor(Date.now() / 1000);
  if (claims.iss !== 'hsemhkn.my.id') return null;
  if (claims.aud !== 'riskregisterfmsga.my.id') return null;
  if (claims.role !== 'user') return null;
  if (claims.typ !== 'sso-login') return null;
  if (typeof claims.exp !== 'number' || claims.exp < now - 60) return null;
  if (typeof claims.jti !== 'string' || !claims.jti) return null;
  // TODO sisi penerima: tolak bila claims.jti sudah pernah dipakai,
  // lalu simpan jti sampai claims.exp + 60.
  return claims;
}
```

(`base64UrlDecode` adalah dekoder base64url standar: ganti `-`/`_` menjadi
`+`/`/`, tambahkan padding `=`, lalu dekode.)

## Kunci bersama

- Nama environment variable di **kedua** aplikasi: `SSO_SHARED_SECRET`.
- Nilai: string acak panjang (disarankan 32 karakter atau lebih). Server
  Portal HSE menolak membuat token (503) bila nilai kosong atau kurang dari
  16 karakter.
- Pemasangan: Vercel → Project → Settings → Environment Variables, untuk
  environment Production (dan Preview bila ingin menguji di preview), lalu
  redeploy. Lakukan di proyek Portal HSE dan proyek Risk Register dengan
  nilai yang sama persis.
- Nilai disepakati lewat jalur aman di luar repo dan chat biasa. Jangan
  commit nilai kunci ke repo, jangan menempelkannya di dokumen/tiket.
- Rotasi: ganti nilai di kedua aplikasi pada jendela waktu yang sama lalu
  redeploy keduanya; token berumur 5 menit sehingga token lama cepat tidak
  berlaku.

## Perilaku sisi Portal HSE (pengirim)

- Endpoint: `POST /api/sso/risk-register-token` (fungsi Vercel
  `api/sso/risk-register-token.ts`, logika di `src/server/ssoRiskRegister.ts`).
- Keamanan endpoint: hanya POST, pemeriksaan same-origin, batas ukuran body
  4 KB, rate limit 10 permintaan/menit per IP, header `Cache-Control:
  no-store`, token tidak dicatat ke log.
- Bila `SSO_SHARED_SECRET` belum diatur: balas **503** dengan pesan
  "SSO Risk Register belum aktif…". Browser lalu membuka PCRA tanpa token
  dan menampilkan toast pemberitahuan.
- Bagian Konstruksi & Renovasi internal Portal HSE tidak dihapus; hanya menu
  sidebar yang mengarah keluar. Jalur lain (pencarian global, dashboard,
  notifikasi) masih membuka bagian internal seperti semula.

## Batas yang perlu diketahui

Portal HSE saat ini berjalan dalam mode lokal: tombol "Masuk" memberi sesi
Admin HSE di browser tanpa autentikasi server. Karena itu token SSO
menegaskan peran user berdasarkan sesi lokal tersebut; nama dan kode
karyawan pada klaim berasal dari sesi lokal itu. Endpoint token hanya dapat
memeriksa same-origin dan rate limit, belum dapat memeriksa kredensial
server. Login nyata dengan autentikasi server adalah perbaikan jangka
panjang yang menunggu keputusan backend bersama Portal HSE. Sampai saat
itu, perlakukan token ini sebagai kemudahan masuk antarportal internal,
bukan bukti identitas berstandar autentikasi penuh.

## Daftar periksa pengujian bersama

- [ ] `SSO_SHARED_SECRET` terpasang sama di kedua proyek Vercel, lalu
      redeploy.
- [ ] Klik menu Konstruksi & Renovasi di Portal HSE membuka tab PCRA dan
      langsung masuk sebagai User.
- [ ] URL setelah masuk tidak lagi mengandung `sso`.
- [ ] Memakai ulang URL bertoken yang sama ditolak (login normal).
- [ ] Token yang diubah satu karakternya ditolak.
- [ ] Token setelah 5 menit ditolak.
- [ ] Tanpa `SSO_SHARED_SECRET` di Portal HSE: PCRA tetap terbuka tanpa
      token dan toast "SSO Risk Register Belum Aktif" tampil.


## Batas peran User (penegakan di sisi Risk Register)

Sesi dari token SSO berperan **User**, bukan Admin. Peran User dapat
melihat, menambah, dan mengedit data risk serta proyek/baris PCRA seperti
Admin, tetapi TIDAK dapat membuka panel Admin & Sheets, Kelola Admin,
mengubah link/URL sinkronisasi, atau pengaturan khusus Admin lainnya.
Penegakan batas ini dilakukan di sisi Risk Register (Jimmy/Aris) pada
setiap permintaan server, bukan hanya menyembunyikan menu di tampilan.
