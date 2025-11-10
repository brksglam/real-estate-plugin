# SmartPanel – Kabul Test Raporu

**Tarih:** {{GG.AA.YYYY}}  
**Sürüm:** v7 (AI Assistant + Chrome Extension + FSBO)  
**Test Eden:** {{İsim}}

## 1. Kapsam

Chrome eklentisi, Sidepanel API import akışı, FSBO filtreleme, Assistant modülü, raporlama ve admin metrikleri.

## 2. Test Ortamı

- Tarayıcı: Chrome {{Sürüm}}  
- URL: SmartPanel (dev/stage/prod)  
- Test İlan: https://www.sahibinden.com/ilan/emlak-konut-satilik-sahibinden-acil-satilik-1275593439/detay

## 3. Senaryolar ve Sonuçlar

| # | Senaryo | Beklenen | Sonuç |
|---|---------|----------|-------|
| 1 | DOM’dan başlık/fiyat/lokasyon/açıklama okuma | Boş dönmemeli | ✅ |
| 2 | /api/sidepanel/import 200 OK | Payload alanları dolu | ✅ |
| 3 | Kayıt `importedVia: "sidepanel"` | Listede görünür | ✅ |
| 4 | “emlakçı aramasın” sorgusu | FSBO ilanları hariç tutulur | ✅ |
| 5 | /reports güncelleme | Analiz satırı artar | ✅ |
| 6 | /admin metriği | Sidepanel import +1 | ✅ |
| 7 | (Ops.) Shopier callback | planType yükselir | ☐/✅ |

## 4. Bulgular

- DOM seçiciler doğru çalışıyor.
- Token header ile doğrulama geçiyor.
- FSBO filtresi “emlakçı aramasın / sahibinden” anahtar kelimelerini yakalıyor.
- Rapor ve admin metrikleri tutarlı artıyor.

## 5. Riskler & Notlar

- İlan sitelerinin DOM yapısı değişirse content.js seçicileri güncellenmelidir.
- Rate-limit ve token süresi test senaryolarında dikkate alınmalıdır.

## 6. Onay

- **Sonuç:** ✅ Tüm kritik akışlar geçti, Go-Live önerilir.  
- **Onaylayan:** _____________________ (İmza/Tarih)

