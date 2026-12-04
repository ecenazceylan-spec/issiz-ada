# ISSIZ ADA: Test Sonuçları

Test tarihi: 4 Aralık 2026 (sürüm 2: fiziksel kart desteleri). Ortam: Node.js 22, Google Chrome (Playwright ile otomatik), Linux.

**İşaretler:** ✅ test edildi ve geçti · ⚠ kısmen test edildi (açıklamada ne eksik olduğu yazıyor) · ❌ test edilmedi

**Test türleri:**

- **K:** Kural motoru testi, `tests/rules.test.js`: 140 test, hepsi geçti. Bunların içinde her kartın etkisini ayrı senaryoyla doğrulayan testler var. Ayrıca 36 tam YZ oyununda her adımda toplam kart sayısının korunması (kart kaybolmaz ya da çoğalmaz), puan tutarlılığı, el kuralı ve gemi konumları denetlendi.
- **S:** Gerçek HTTP ve SSE bağlantılarıyla sunucu testi, `tests/server.test.js`: 33 test, hepsi geçti.
- **T:** Tarayıcıda uçtan uca otomatik test: gerçek fare ve dokunma sürüklemeleri, ekran görüntüleriyle denetlendi. Masaüstü 1440×900, tablet 1024×768 ve 768×1024, telefon 390×844 ve 844×390 (Chrome mobil emülasyonu, dokunmatik).

> Önemli: Gerçek iPhone (Safari/WebKit) ve gerçek Android cihazlarda **test edilmedi**. Bu ortamda Safari motoru yoktu. Telefon ve tablet sonuçları, Chrome'un mobil emülasyonuyla alındı. Bir özelliğin kod kontrolünden veya emülasyondan geçmesi, her cihazda sorunsuz çalıştığı anlamına gelmez.

| # | Zorunlu test | Sonuç | Tür | Not |
|---|---|---|---|---|
| 1 | Açılış ekranının yüklenmesi | ✅ | T | 4 ekran boyutunda |
| 2 | Oyuncu isimlerinin girilmesi | ✅ | T | YZ oyununda ve lobide |
| 3 | Denize Açıl seçeneğinin çalışması | ✅ | T, S | Menüden çevrim içi odaya, lobiden oyuna geçer |
| 4 | Oda oluşturma | ✅ | S, T | 6 haneli benzersiz kod |
| 5 | Odaya katılma | ✅ | S, T | Kodla ve `?oda=` davet bağlantısıyla |
| 6 | 2, 3, 4 oyuncunun aynı oyunda bulunması | ⚠ | S, K, T | 4 kişilik oda sunucu testinde, 2 kişilik oda tarayıcıda; 2/3/4 kişilik oyunlar motor simülasyonunda. 3 kişilik çevrim içi oda tarayıcıda ayrıca denenmedi |
| 7 | Farklı cihazların senkronizasyonu | ⚠ | S, T | İki ayrı tarayıcı oturumu (masaüstü + mobil emülasyon) aynı oyunu ve aynı yapı konumlarını gördü. Gerçek farklı ağlardan/şehirlerden denenmedi |
| 8 | Bağlantı kopması ve yeniden katılma | ✅ | S | Kartlar, yapılar ve tur korunur; oda sahibi kopunca oyun silinmez; sunucu yeniden başlasa da oda diskten yüklenir |
| 9 | Gizli kart bilgilerinin korunması | ✅ | S, T | Rakibe yalnızca kart sayısı gider; olay akışında kart adı yok; rastgelelik tohumu gönderilmez |
| 10 | Ev sürükleyerek inşa | ✅ | T | |
| 11 | Yol sürükleyerek inşa | ✅ | T | |
| 12 | Liman yerleştirme | ✅ | T, K | Yalnızca denize bakan kıyıya |
| 13 | Tersane yerleştirme | ✅ | T, K | Limanın yanına (tarayıcıda Kıyı İnşaat Desteği ödülüyle) |
| 14 | Gemi üretimi | ✅ | T, K | |
| 15 | Geminin limanda beklemesi | ✅ | T, K | Üretim ve denize açılma aynı turda yapılamaz |
| 16 | Geminin denize açılması | ✅ | T | Halka menü → Denize Aç → hücre seçimi |
| 17 | İki altıgen hareket sınırı | ✅ | K | 3 altıgenlik hareket reddedilir |
| 18 | Geçersiz hareketlerin engellenmesi | ✅ | K | Kara, dolu hücre, menzil dışı |
| 19 | Desteden fiziksel kart çekme | ✅ | T | Kartı sürükleyerek |
| 20 | Yarım bırakılan kartın desteye dönmesi | ✅ | T | Çekme hakkı tüketilmez |
| 21 | Kartın ön yüzüne çevrilmesi | ✅ | T | Ekran görüntüsüyle doğrulandı |
| 22 | Kartın oyuncunun eline yerleşmesi | ✅ | T | |
| 23 | Dört kart sınırı | ⚠ | K | Kural testi geçti; dolu elde açılan “bırakılacak kartı seç” penceresi tarayıcıda denenmedi |
| 24 | Aynı karttan iki tane bulunmaması | ✅ | K | Ayrıca bırakılan kartın aynısının yeniden gelmemesi 60 denemede doğrulandı; başlangıç ellerinin oyuncular arasında farklı olduğu test edildi |
| 25 | Kartların hedeflere sürüklenmesi | ⚠ | T, K | İnşaat kartları tarayıcıda sürüklendi; saldırı/savunma kartlarının etkileri motor testinde doğrulandı ama tarayıcıda sürüklenerek denenmedi |
| 26 | Geçersiz kart işlemlerinin iptali | ⚠ | K | Geçersiz işlem kartı ve hamleyi tüketmez (motor); tarayıcıda yanlış yere bırakma ayrıca denenmedi |
| 27 | Çifte İnşaat kartı | ✅ | T, K | Eğitimde iki minyatür elle yerleştirildi. Yapı Sabotajı kartı tarayıcıda rakip yapıya sürüklendi; Deniz Keşfi seçim penceresi ve Ödül kartı açılışı tarayıcıda denendi |
| 28 | Tur bitirme | ✅ | T | Gemi çanı |
| 29 | Temel hamle sınırı | ✅ | K, S | 5 eşzamanlı istekten yalnızca 1'i kabul edildi |
| 30 | Saldırı | ✅ | T, K | |
| 31 | Savunma | ✅ | K | Güçlü Savunma, Filo Koruması, Kıyı Savunması senaryoları |
| 32 | Gemi batırma | ✅ | T, K | Batma animasyonu ekran görüntüsüyle görüldü |
| 33 | Puan kazanma ve kaybetme | ✅ | K | +2 / −5 ve bütün puan tablosu |
| 34 | Abluka oluşturma | ⚠ | K | Motorda doğrulandı; tarayıcıda halka menüden denenmedi |
| 35 | Ablukanın sona ermesi | ✅ | K | Gemi uzaklaşınca |
| 36 | 1 → 2. aşama geçişi | ✅ | T, K | Sinematik dahil |
| 37 | 2 → 3. aşama geçişi | ✅ | K, T | Tarayıcıda YZ rakip için görüldü |
| 38 | Aşama ödüllerinin yalnızca bir kez verilmesi | ✅ | K, S | |
| 39 | Sinematiklerden sorunsuz dönüş | ✅ | T | Geçilebilir; oyun durumu değişmez |
| 40 | El kitabındaki yazıların okunması | ✅ | T | A+/A−, tek sayfa görünümü, 18 sayfa |
| 41 | Eğitim modunun çalışması | ⚠ | T | İlk 7 adım (ev, yol, çan, kart çekme, Çifte İnşaat) otomatik geçti; liman, gemi ve saldırı adımları uçtan uca denenmedi |
| 42 | Kazanma koşulları | ✅ | K | Yalnızca puan yetmez |
| 43 | Zafer ekranı | ✅ | T | İstatistik tablosuyla |
| 44 | Yapay zekâ rakipler | ✅ | K, S, T | 36 tam oyun; kural hatası yok |
| 45 | iPhone Safari uyumluluğu | ❌ | | Gerçek cihaz ve WebKit yok; yalnızca Chrome emülasyonu |
| 46 | Android Chrome uyumluluğu | ⚠ | T | Chrome mobil emülasyonu; gerçek cihaz yok |
| 47 | Tablet uyumluluğu | ⚠ | T | Emülasyonda 1024×768 ve 768×1024 |
| 48 | Bilgisayar uyumluluğu | ✅ | T | Chrome; Firefox/Safari masaüstü denenmedi |
| 49 | QR kod ve davet bağlantıları | ✅ | T | Üretilen QR kodlar OpenCV ile okundu (sürüm 1–8, Türkçe karakter dahil); davet bağlantısıyla katılma çalıştı |

## Ek testler

| Test | Sonuç |
|---|---|
| Kayıtlı YZ oyununa devam etme | ✅ T (sürüm 1'de) |
| Ödül ve Ceza kartlarının bütün etkileri | ✅ K (6 Ceza senaryosu, Hızlı Yerleşim; diğer ödüller YZ oyunlarında) |
| Tepki kartları (Güçlü Savunma, İnşaat Sabotajı) kendiliğinden devreye girer | ✅ K |
| Aynı işlem kimliğinin iki kez gönderilmesi (çift yapı/puan oluşmaz) | ✅ S |
| Rakip kıyısından geri çekilmeyen gemi: −5 ve gemi kaybı | ✅ K |
| Bağlantısı kopan oyuncunun yerine YZ (oda ayarı) | ❌ Kodda var, test edilmedi |
| Ses ve müzik | ⚠ Kod çalışıyor, hata yok; işitsel kalite bu ortamda dinlenemedi |
| Fontlar | ⚠ Cinzel ve EB Garamond CDN'den yüklenir; test ortamında internet kapalı olduğu için Georgia yedek yazı tipiyle görüldü |
