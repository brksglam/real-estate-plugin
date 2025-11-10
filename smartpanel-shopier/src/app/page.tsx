export default function Home() {
  return (
    <section className="relative overflow-hidden">
      <div className="absolute inset-0 bg-gradient-to-br from-slate-900 via-slate-950 to-black" />
      <div className="relative z-10 mx-auto flex min-h-[calc(100vh-96px)] max-w-6xl flex-col justify-center gap-16 px-4 py-24 sm:px-8">
        <div className="max-w-3xl space-y-6">
          <span className="inline-flex items-center rounded-full border border-emerald-500/30 bg-emerald-500/10 px-4 py-1 text-sm font-medium text-emerald-300">
            SmartPanel Beta
          </span>
          <h1 className="text-4xl font-bold leading-tight text-white sm:text-5xl lg:text-6xl">
            Emlak ofisiniz için abonelik tabanlı akıllı müşteri yönetimi.
          </h1>
          <p className="text-lg text-slate-300 sm:text-xl">
            SmartPanel, FSBO fırsat analizi ve ilan yönetimini tek panelde
            buluşturur. Müşterilerinizi takip edin, özel fırsatları yakalayın ve
            Shopier üzerinden saniyeler içinde abonelik satın alın.
          </p>
          <div className="flex flex-col gap-3 sm:flex-row">
            <a
              href="/register"
              className="inline-flex h-12 items-center justify-center rounded-lg bg-emerald-500 px-6 text-base font-semibold text-emerald-950 transition hover:bg-emerald-400"
            >
              Hemen Başla
            </a>
            <a
              href="/login"
              className="inline-flex h-12 items-center justify-center rounded-lg border border-slate-700 px-6 text-base font-semibold text-slate-100 transition hover:border-slate-500 hover:text-white"
            >
              Üye Girişi
            </a>
          </div>
        </div>
        <div className="grid gap-6 rounded-3xl border border-slate-800/70 bg-slate-900/40 p-8 backdrop-blur">
          <h2 className="text-xl font-semibold text-white">
            Neden SmartPanel?
          </h2>
          <div className="grid gap-6 divide-y divide-slate-800/60 sm:grid-cols-3 sm:divide-y-0 sm:divide-x">
            {[
              {
                title: "FSBO radar",
                description:
                  "Sahibinden satışları takip edin, potansiyel müşterileri kaçırmayın.",
              },
              {
                title: "Shopier entegrasyonu",
                description:
                  "Ödemenizi güvenli şekilde yapın, üyeliğiniz otomatik aktifleşsin.",
              },
              {
                title: "7 günlük deneme",
                description:
                  "Her yeni kullanıcıya abonelik öncesi 7 gün sınırsız erişim.",
              },
            ].map((feature) => (
              <div key={feature.title} className="space-y-2 px-0 sm:px-6">
                <h3 className="text-lg font-semibold text-white">
                  {feature.title}
                </h3>
                <p className="text-sm text-slate-300">{feature.description}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
