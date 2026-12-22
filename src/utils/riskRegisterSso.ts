import { pushAppToast } from './toastBus';

/**
 * Pintasan Risk Register FMSGA (eksternal) dari bagian dalam
 * Konstruksi dan Renovasi. Membuka tab PCRA dengan token SSO satu
 * kali pakai dari fungsi server /api/sso/risk-register-token; bila
 * token tidak tersedia, PCRA tetap dibuka tanpa masuk otomatis dan
 * pengguna masuk manual di Risk Register.
 *
 * Catatan: aktivasi verifikasi token di backend Risk Register masih
 * menunggu pihak Jimmy/Aris, jadi sesi di sana bisa saja masih Mode
 * Lihat Saja — perilaku itu tidak diubah dari sisi HSE.
 */
export const RISK_REGISTER_PCRA_URL = 'https://riskregisterfmsga.my.id/?tab=pcra';

export async function openRiskRegisterPcra(user: {
  name: string;
  employeeCode?: string;
}): Promise<void> {
  // Buka tab kosong lebih dulu selagi klik masih aktif agar tidak
  // terhalang pemblokir pop-up; alamat tujuan diisi setelah token siap.
  const tab = window.open('about:blank', '_blank');
  if (tab) {
    tab.opener = null;
  }
  const openPcra = (url: string) => {
    if (tab && !tab.closed) {
      tab.location.href = url;
    } else {
      window.open(url, '_blank', 'noopener,noreferrer');
    }
  };
  try {
    // Gunakan window.fetch langsung, bukan apiFetch: apiFetch meneruskan
    // /api/ ke penangan lokal mode browser, sedangkan token SSO harus
    // dibuat oleh fungsi server Vercel /api/sso/risk-register-token.
    const response = await window.fetch('/api/sso/risk-register-token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: user.name,
        employeeCode: user.employeeCode || undefined,
      }),
    });
    const data = (await response.json().catch(() => null)) as {
      token?: unknown;
    } | null;
    const token = typeof data?.token === 'string' ? data.token : '';
    if (!response.ok || !token) {
      throw new Error('sso-unavailable');
    }
    openPcra(`${RISK_REGISTER_PCRA_URL}&sso=${encodeURIComponent(token)}`);
  } catch {
    openPcra(RISK_REGISTER_PCRA_URL);
    pushAppToast({
      tone: 'warning',
      title: 'SSO Risk Register Belum Aktif',
      message:
        'PCRA dibuka tanpa masuk otomatis. Silakan masuk manual di Risk Register.',
    });
  }
}
