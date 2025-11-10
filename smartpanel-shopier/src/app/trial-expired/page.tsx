export default function TrialExpiredPage() {
  return (
    <div className="flex min-h-[calc(100vh-96px)] items-center justify-center px-4 py-16">
      <div className="w-full max-w-xl space-y-6 rounded-2xl border border-amber-500/40 bg-amber-500/10 p-10 text-center">
        <h1 className="text-3xl font-semibold text-amber-100">
          Deneme Süren Sona Erdi
        </h1>
        <p className="text-sm text-amber-50/80">
          SmartPanel’i kullanmaya devam etmek için Shopier üzerinden abonelik
          satın alman gerekiyor. Ödeme tamamlandıktan sonra hesabın otomatik
          olarak aktifleşir.
        </p>
        <div className="flex flex-col gap-3 sm:flex-row sm:justify-center">
          <a
            href={
              process.env.NEXT_PUBLIC_SHOPIER_URL ??
              "https://www.shopier.com/ShowProduct.aspx?sid=SMARTPANEL123"
            }
            className="inline-flex items-center justify-center rounded-lg bg-emerald-500 px-5 py-2 text-sm font-semibold text-emerald-950 transition hover:bg-emerald-400"
          >
            Shopier’de Satın Al
          </a>
          <a
            href="/login"
            className="inline-flex items-center justify-center rounded-lg border border-slate-700 px-5 py-2 text-sm font-semibold text-slate-100 transition hover:border-slate-500 hover:text-white"
          >
            Giriş Sayfasına Dön
          </a>
        </div>
      </div>
    </div>
  );
}

