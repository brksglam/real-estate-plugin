"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

interface SidepanelSetupProps {
  token: string;
  bookmarkletUrl: string;
}

type ExtensionStatus =
  | "checking"
  | "ready"
  | "saving"
  | "saved"
  | "notInstalled"
  | "error";

export function SidepanelSetup({ token, bookmarkletUrl }: SidepanelSetupProps) {
  const [message, setMessage] = useState<string | null>(null);
  const [extensionStatus, setExtensionStatus] = useState<ExtensionStatus>("checking");

  useEffect(() => {
    if (typeof window === "undefined") {
      return;
    }

    let timeoutId: ReturnType<typeof setTimeout> | null = null;

    const handleMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin) {
        return;
      }

      const data = event.data as {
        type?: string;
        payload?: Record<string, unknown>;
        source?: string;
      };

      if (data?.source !== "smartpanel-extension") {
        return;
      }

      switch (data.type) {
        case "SMARTPANEL_EXTENSION_READY":
          if (timeoutId) {
            clearTimeout(timeoutId);
            timeoutId = null;
          }
          setExtensionStatus("ready");
          break;
        case "SMARTPANEL_EXTENSION_SAVE_SUCCESS":
          setExtensionStatus("saved");
          setMessage("Chrome uzantısı otomatik olarak yapılandırıldı.");
          break;
        case "SMARTPANEL_EXTENSION_SAVE_ERROR": {
          const errorMessage =
            (data.payload?.message as string | undefined) ??
            "Chrome uzantısı yapılandırılırken bir hata oluştu.";
          setExtensionStatus("error");
          setMessage(errorMessage);
          break;
        }
        default:
          break;
      }
    };

    window.addEventListener("message", handleMessage);

    try {
      window.postMessage(
        {
          type: "SMARTPANEL_EXTENSION_PING",
          source: "smartpanel-app",
        },
        window.location.origin
      );
      timeoutId = window.setTimeout(() => {
        setExtensionStatus("notInstalled");
      }, 1500);
    } catch (error) {
      console.warn("SmartPanel extension ping failed", error);
      setExtensionStatus("error");
    }

    return () => {
      window.removeEventListener("message", handleMessage);
      if (timeoutId) {
        clearTimeout(timeoutId);
      }
    };
  }, []);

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

  const handleConfigureExtension = useCallback(() => {
    if (typeof window === "undefined") {
      return;
    }

    if (extensionStatus === "notInstalled") {
      setMessage(
        "Chrome uzantısı bulunamadı. Önce SmartPanel uzantısını chrome://extensions üzerinden yükleyin."
      );
      return;
    }

    setExtensionStatus("saving");
    window.postMessage(
      {
        type: "SMARTPANEL_EXTENSION_SAVE_SETTINGS",
        source: "smartpanel-app",
        payload: {
          apiBase: window.location.origin,
          token,
        },
      },
      window.location.origin
    );
  }, [extensionStatus, token]);

  const extensionStatusText = useMemo(() => {
    switch (extensionStatus) {
      case "checking":
        return "Chrome uzantısı aranıyor…";
      case "ready":
        return "Chrome uzantısı bulundu. Aşağıdaki butonla tek tıkla yapılandırabilirsiniz.";
      case "saving":
        return "Ayarlar uzantıya gönderiliyor…";
      case "saved":
        return "Uzantı başarıyla yapılandırıldı. Artık tarayıcıda analiz yapabilirsiniz.";
      case "notInstalled":
        return "Chrome uzantısı bulunamadı. chrome://extensions üzerinden “SmartPanel Sidepanel Asistanı” klasörünü yükleyin.";
      case "error":
        return "Uzantı ile bağlantı kurulamadı. Sayfayı yenileyip yeniden deneyin.";
      default:
        return "";
    }
  }, [extensionStatus]);

  const canConfigureExtension =
    extensionStatus === "ready" ||
    extensionStatus === "saved" ||
    extensionStatus === "error";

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
        <h2 className="text-lg font-semibold text-white">2. Chrome Uzantısını Tek Tıkla Yapılandır</h2>
        <p className="mt-2 text-sm text-slate-400">
          SmartPanel Sidepanel uzantısını chrome://extensions sayfasından paketlenmemiş olarak
          yüklediysen, bu buton API adresini ve erişim tokenını otomatik kaydeder.
        </p>
        <div className="mt-4 space-y-3 rounded-xl border border-slate-800 bg-slate-900/60 p-4">
          <p className="text-xs uppercase tracking-wide text-slate-500">{extensionStatusText}</p>
          <button
            type="button"
            onClick={handleConfigureExtension}
            disabled={!canConfigureExtension}
            className="inline-flex items-center justify-center rounded-lg bg-sky-500 px-4 py-2 text-sm font-semibold text-sky-950 transition hover:bg-sky-400 disabled:opacity-60 disabled:cursor-not-allowed"
          >
            Uzantıyı otomatik yapılandır
          </button>
          <p className="text-xs text-slate-500">
            Henüz uzantıyı yüklemediysen: Chrome’da geliştirici modunu aç, “Paketlenmemiş yükle”
            seçeneğiyle <code className="rounded bg-slate-800 px-1 py-0.5">smartpanel-shopier/extension</code>
            klasörünü seç.
          </p>
        </div>
      </section>

      <section className="rounded-2xl border border-slate-800 bg-slate-900/40 p-6">
        <h2 className="text-lg font-semibold text-white">3. Sidepanel Bookmarklet’ini Ekleyin</h2>
        <p className="mt-2 text-sm text-slate-400">
          Aşağıdaki butonu yer imleri çubuğunuza sürükleyin veya sağ tıklayıp “Yer imlerine ekle”
          seçeneğini kullanın. Aktif ilan sayfasındayken bookmarklet’e tıklamanız yeterli.
        </p>
        <a
          href={bookmarkletUrl}
          onClick={(event) => event.preventDefault()}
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
          <li>Chrome uzantısını paketlenmemiş olarak yükle.</li>
          <li>Bu sayfadan uzantıyı tek tıkla yapılandır.</li>
          <li>Bookmarklet’i yer imleri çubuğuna sürükle.</li>
          <li>Sahibinden veya Hepsiemlak sayfasını açıp analiz et.</li>
        </ol>
      </section>
    </div>
  );
}

