export default function ShopierSuccessPage() {
  return (
    <div className="flex min-h-[calc(100vh-96px)] items-center justify-center px-4 py-16">
      <div className="w-full max-w-xl rounded-2xl border border-emerald-600/40 bg-emerald-500/10 p-10 text-center">
        <h1 className="text-3xl font-semibold text-emerald-200">
          Ödeme Başarılı!
        </h1>
        <p className="mt-4 text-sm text-emerald-100">
          Aboneliğin aktif edildi. SmartPanel&apos;i kullanmaya devam etmek için
          aşağıdaki butona tıklayabilirsin.
        </p>
        <a
          href="/dashboard"
          className="mt-6 inline-flex items-center rounded-lg bg-emerald-500 px-5 py-2 text-sm font-semibold text-emerald-950 transition hover:bg-emerald-400"
        >
          Panele Git
        </a>
      </div>
    </div>
  );
}

