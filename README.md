# ISSIZ ADA: Dijital Strateji Oyunu

**Kur · Geliştir · Savun · Hâkim Ol.** END 423 Yeni Ürün Geliştirme dersi için tasarlanan ISSIZ ADA kutu oyununun çevrim içi, sıra tabanlı dijital uyarlaması.

- 2–4 kaptan; çok oyunculu oyun **yalnızca çevrim içi**: herkes kendi telefonundan, tabletinden veya bilgisayarından bağlanır (farklı şehirler, farklı internet bağlantıları). Tek kişilik oyun **yapay zekâya karşı**.
- Kartlar fiziksel ISSIZ ADA kartlarının **kendi görselleri ve kurallarıyla**: 1., 2., 3. aşama, Ödül ve Ceza desteleri (79 kart), ortak ve karıştırılmış sınırlı desteler.
- Haritada yapılar ve gemiler fiziksel oyunun gerçekçi minyatür görselleriyle; sinematikler oyunun boyalı kapak resmiyle.
- Sürükle-bırak minyatürlerle inşaat, desteden **elle çekilen** ve dönerek açılan kartlar, gemi çanıyla tur bitirme.
- Prosedürel olarak üretilen dört farklı ada (Kuzey: orman, Doğu: çayır, Güney: tropik, Batı: kayalık) ve gizemli merkez ada, hareketli deniz, kuşlar, bulut gölgeleri.
- Üç bölüm sinematiği, zafer ekranı, Kaptanın El Kitabı, uygulamalı eğitim, seyir defteri.
- Odaya özel **gerçek** QR kod ve davet bağlantısı; kutu için kalıcı QR kod aracı.

## Hızlı başlangıç (bilgisayarda)

Gerekli olan tek şey **Node.js 18 veya üzeri**. Paket kurulumu gerekmez, projenin hiçbir bağımlılığı yoktur.

```bash
cd issiz-ada
node server.js
# Tarayıcıda: http://localhost:8080
```

Aynı Wi-Fi ağındaki telefonlar `http://BILGISAYARIN-IP-ADRESI:8080` adresiyle katılabilir. Farklı şehirlerden oynamak için oyunu aşağıdaki gibi internette yayınlayın.

Testleri çalıştırmak için:

```bash
npm test          # kural motoru (140 test) + sunucu (33 test)
```

## QR kodla oynamak: herkes kendi cihazından

QR kodun çalışması için oyunun herkese açık bir internet adresinde yayında olması gerekir. Bu adres bir kez oluşturulduğunda QR kodlar oyunun içinden otomatik üretilir:

1. Bu klasörü bir GitHub deposuna yükleyin.
2. render.com → **New → Blueprint** → depoyu seçin. `render.yaml` dosyası her şeyi kendiliğinden ayarlar. Birkaç dakika sonra `https://issiz-ada-xxxx.onrender.com` gibi bir adres oluşur.
3. **Kutu QR kodu:** Oyunu o adresten açın → **Ayarlar → Kutu QR kodu → SVG olarak indir**. İsterseniz yazdırılabilir kart da üretebilirsiniz: `node tools/qr-kart.js https://adresiniz/`.
4. **Oda QR kodu:** **Oda Oluştur**'a basınca lobide odaya özel bir QR kod çıkar. Arkadaşlarınız kendi telefonlarıyla okutup katılır; lobide her koltuğun hangi adayı yöneteceği yazar. Oyun başlayınca herkes yalnızca kendi kartlarını görür ve yalnızca kendi adasına inşa eder.

## İnternette yayınlama (oyuncular Safari/Chrome'dan doğrudan açar)

Sunucu tek bir Node.js sürecidir: statik dosyaları sunar ve oyun odalarını yönetir. Gerçek zamanlı akış için **Server-Sent Events** kullanır; WebSocket kütüphanesi gerekmez.

### Seçenek A: Render.com (ücretsiz katman, en kolayı)

1. Bu klasörü bir GitHub deposuna yükleyin.
2. render.com → **New → Web Service** → depoyu seçin.
3. Ayarlar: *Runtime* **Node**, *Build Command* boş (veya `echo ok`), *Start Command* `node server.js`.
4. Yayın bitince adres `https://issiz-ada-xxxx.onrender.com` gibi olur. Ortam değişkeni olarak `PUBLIC_URL=https://...onrender.com` ekleyin (davet bağlantıları ve QR kodlar bu adresi kullanır).
5. **Önemli:** Ücretsiz katmanda sunucu 15 dakika boşta kalınca uyur (ilk açılış ≈30–60 sn sürer) ve disk kalıcı değildir: yeniden dağıtımda açık odalar silinir. Kalıcı kayıt için ücretli bir **Persistent Disk** ekleyip `DATA_DIR=/var/data` tanımlayın.

### Seçenek B: Railway / Fly.io / kendi sunucunuz (VPS)

- Başlatma komutu: `node server.js`. Port, `PORT` ortam değişkeninden okunur.
- Nginx arkasında çalıştırıyorsanız SSE için yanıt arabelleğini kapatın:

```nginx
location / {
  proxy_pass http://127.0.0.1:8080;
  proxy_http_version 1.1;
  proxy_set_header Host $host;
  proxy_set_header X-Forwarded-Proto $scheme;
  proxy_buffering off;
  proxy_read_timeout 1h;
}
```

- Telefonlarda sorunsuz çalışması için **HTTPS** kullanın (Let's Encrypt).

### Ortam değişkenleri

| Değişken | Varsayılan | Açıklama |
|---|---|---|
| `PORT` | 8080 | Dinlenecek port |
| `PUBLIC_URL` | (boş) | Genel adres; davet bağlantısı ve QR kod için. Boşsa istekteki adres kullanılır |
| `DATA_DIR` | `./data` | Oda kayıtlarının (`rooms.json`) tutulduğu klasör |
| `AI_DELAY` | 1100 | Çevrim içi odadaki YZ kaptanların hamleleri arası bekleme (ms) |

## Kutu için kalıcı QR kod

Oyun yayınlandıktan **sonra**, yayın adresiyle üretin:

```bash
node tools/kutu-qr.js https://oyununuzun-adresi.com/ issiz-ada-kutu-qr.svg
```

Aynı kod oyundaki **Ayarlar → Kutu QR kodu** bölümünden SVG olarak da indirilebilir (oyun genel bir adresten açıldığında). Odaya özel QR kodlar ise lobide otomatik üretilir ve `?oda=KOD` adresine yönlendirir. Kalıcı kod ile oda kodu farklıdır. QR üreticisi projenin içinde yazıldı ve OpenCV ile okunarak doğrulandı.

## Klasör yapısı

```
server.js            Çevrim içi oyun sunucusu (odalar, SSE, kalıcılık, YZ kaptanlar)
shared/rules.js      Kural motoru: bütün kurallar, kartlar, puanlar (sunucu ve istemci ortak)
shared/ai.js         Yapay zekâ kaptan (kurallara uyar, rakip kartlarını göremez)
shared/qr.js         Bağımlılıksız QR kod üreticisi
public/index.html    Oyun istemcisi
public/js/board.js   Harita çizimi: adalar, deniz, yapılar, gemiler, animasyonlar (Canvas 2.5D)
public/js/ui.js      Oyun içi arayüz: kart çekme, kart eli, sürükle-bırak, halka menü, çan
public/js/main.js    Menüler, kaptan oluşturma, lobi, el kitabı, eğitim, ayarlar
public/js/cine.js    Bölüm sinematikleri ve zafer ekranı
public/js/art.js     Prosedürel portreler, sancaklar, 18 kartın ve 3 ödülün illüstrasyonları
public/js/audio.js   Web Audio ile üretilen sesler ve aşamaya göre müzik
public/js/net.js     YZ oyunu ve çevrim içi oyun denetleyicileri
public/assets/       Fiziksel oyunun logo, kapak, tabla, minyatür görselleri; kartlar/ klasöründe 48 kart yüzü ve arka yüzü
tests/               Kural ve sunucu testleri
tools/kutu-qr.js     Kalıcı kutu QR kodu aracı
```

Kurallar, görsel sistem, arayüz ve ağ katmanı ayrı modüllerdir. Görsel tasarımın değişmesi kuralları, sunucunun değişmesi kart ve inşaat mekaniklerini etkilemez.

## Belgeler

- **KURALLAR-VE-FARKLAR.md:** Kart sistemi, desteler, verilen kural yorumları ve oyun süresi ölçümleri.
- **TEST-SONUCLARI.md:** Promptun zorunlu test listesinin tek tek sonucu (test edilmeyenler ayrıca belirtildi).
