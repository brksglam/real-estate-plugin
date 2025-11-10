export default function ShopierCancelPage() {
  return (
    <div className="flex min-h-[calc(100vh-96px)] items-center justify-center px-4 py-16">
      <div className="w-full max-w-xl rounded-2xl border border-red-500/40 bg-red-500/10 p-10 text-center">
        <h1 className="text-3xl font-semibold text-red-200">
          Ödeme Tamamlanamadı
        </h1>
        <p className="mt-4 text-sm text-red-100">
          Shopier ödemesi iptal edildi veya hata oluştu. Aboneliğini aktifleştirmek
          için yeniden denemek istersen aşağıdaki butonu kullanabilirsin.
        </p>
        <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:justify-center">
          <a
            href={process.env.NEXT_PUBLIC_SHOPIER_URL}
            className="inline-flex items-center justify-center rounded-lg bg-emerald-500 px-5 py-2 text-sm font-semibold text-emerald-950 transition hover:bg-emerald-400"
          >
            Shopier&apos;e Dön
          </a>
          <a
            href="/dashboard"
            className="inline-flex items-center justify-center rounded-lg border border-slate-700 px-5 py-2 text-sm font-semibold text-slate-100 transition hover:border-slate-500 hover:text-white"
          >
            Panele Dön
          </a>
        </div>
      </div>
    </div>
  );
}

