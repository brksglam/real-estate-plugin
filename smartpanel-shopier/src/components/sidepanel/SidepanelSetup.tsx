"use client";

import { useCallback, useState } from "react";

interface SidepanelSetupProps {
  token: string;
  bookmarkletUrl: string;
}

export function SidepanelSetup({ token, bookmarkletUrl }: SidepanelSetupProps) {
  const [message, setMessage] = useState<string | null>(null);

  const handleSaveToken = useCallback(() => {
    try {
      window.localStorage.setItem("smartpanel_sidepanel_token", token);
      setMessage("Token tarayıcınıza kaydedildi. Artık sidepanel scriptini kullanabilirsiniz.");
    } catch (err) {
      console.error(err);
      setMessage("Token kaydedilirken bir hata oluştu. Lütfen tarayıcı ayarlarınızı kontrol edin.");
    }
  }, [token]);

  const handleCopyToken = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(token);
      setMessage("Token panoya kopyalandı.");
    } catch (err) {
      console.error(err);
      setMessage("Pano erişimi reddedildi. Token'ı manuel kopyalayın.");
    }
  }, [token]);

  return (
    <div className="space-y-8">
      <section className="rounded-2xl border border-slate-800 bg-slate-900/40 p-6">
        <h2 className="text-lg font-semibold text-white">1. Token’ı Tarayıcına Kaydet</h2>
        <p className="mt-2 text-sm text-slate-400">
          Bu token sidepanel scriptinin SmartPanel hesabınla doğrulanmasını sağlar. Token 2 saat
          geçerlidir, süre dolduğunda bu sayfadan yenileyebilirsin.
        </p>
        <div className="mt-4 space-y-4 rounded-xl border border-slate-800 bg-slate-900/60 p-4">
          <div className="flex flex-col gap-2">
            <label className="text-xs uppercase tracking-wide text-slate-400">
              SmartPanel Sidepanel Token
            </label>
            <textarea
              readOnly
              value={token}
              className="w-full resize-none rounded-lg border border-slate-700 bg-slate-900/80 px-3 py-2 text-xs text-emerald-200"
              rows={3}
            />
          </div>
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={handleSaveToken}
              className="inline-flex items-center rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-emerald-950 transition hover:bg-emerald-400"
            >
              Token’ı tarayıcıya kaydet
            </button>
            <button
              type="button"
              onClick={handleCopyToken}
              className="inline-flex items-center rounded-lg border border-slate-700 px-4 py-2 text-sm font-semibold text-slate-200 transition hover:border-slate-500 hover:text-white"
            >
              Token’ı kopyala
            </button>
          </div>
        </div>
      </section>

      <section className="rounded-2xl border border-slate-800 bg-slate-900/40 p-6">
        <h2 className="text-lg font-semibold text-white">2. Sidepanel Bookmarklet’ini Ekleyin</h2>
        <p className="mt-2 text-sm text-slate-400">
          Aşağıdaki butonu yer imleri çubuğunuza sürükleyin veya sağ tıklayıp “Yer imlerine ekle”
          seçeneğini kullanın. Aktif ilan sayfasındayken bookmarklet’e tıklamanız yeterli.
        </p>
        <a
          href={bookmarkletUrl}
          className="mt-4 inline-flex items-center rounded-lg bg-sky-500 px-4 py-2 text-sm font-semibold text-sky-950 transition hover:bg-sky-400"
        >
          Sidepanel Scriptini Aktifleştir
        </a>
        <p className="mt-3 text-xs uppercase tracking-wide text-slate-500">
          Drag &amp; Drop: bu butonu yer imleri çubuğunuza sürükleyin
        </p>
      </section>

      {message && (
        <div className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-sm text-emerald-200">
          {message}
        </div>
      )}

      <section className="rounded-2xl border border-slate-800 bg-slate-900/40 p-6 text-sm text-slate-300">
        <h2 className="text-lg font-semibold text-white">Nasıl Çalışır?</h2>
        <ol className="ml-5 mt-3 list-decimal space-y-2 text-slate-300">
          <li>SmartPanel hesabında giriş yap.</li>
          <li>Bu sayfadan token’ı tarayıcına kaydet.</li>
          <li>Bookmarklet’i yer imleri çubuğuna sürükle.</li>
          <li>Sahibinden veya Hepsiemlak gibi ilan sayfasını aç.</li>
          <li>Bookmarklet’e tıkla; ilan SmartPanel hesabına otomatik kaydedilsin.</li>
        </ol>
      </section>
    </div>
  );
}

