# ISSIZ ADA: Kural Kararları ve Kart Sistemi (sürüm 2)

Kaynaklar:

- **[K]:** Fiziksel ISSIZ ADA kartları. Kart metinleri oyunda **birebir** kullanılıyor, kart yüzleri de bu görsellerden alındı.
- **[P]:** Geliştirme promptu.
- **[F]:** END 423 teslim dosyasındaki kural kitapçığı.
- **[Y]:** Kaynaklarda kesin karşılığı olmadığı için geliştirme sırasında verilen yorum. Hepsi `shared/rules.js` içinde, kolayca değiştirilebilir.

## 1. Desteler

Bütün desteler **ortak, karıştırılmış ve sınırlıdır**. Kartlar oyun başında karıştırılır ve herkes aynı desteden sırayla çeker. Bu yüzden oyuncuların elleri birbirinden farklı olur ve bir kart çekildiğinde başkası onu çekemez. Deste bitince atılan kartlar karıştırılıp yeniden deste yapılır.

| Deste | İçerik | Toplam | Kaynak |
|---|---|---:|---|
| 1. Aşama | İnşaat Desteği, Yol Engeli, Güçlü Savunma, Aşama Ödülü, Yapı Sabotajı, Yol Genişletme, Acil Onarım, Çifte İnşaat, Hızlı İnşaat (her biri 2) | 18 | K, adetler [Y] |
| 2. Aşama | Gemi Üretim Desteği, Hızlı İnşaat, İnşaat Gecikmesi, Güçlü Savunma, Acil Onarım, Kıyı Savunması, İnşaat Sabotajı, Yapı Sabotajı (her biri 2) | 16 | K, adetler [Y] |
| 3. Aşama | Gemi Hareketi 10 + Saldırı ve Engelleme 8 + Savunma ve Onarım 6 + Üretim ve Taktik 3 | 27 | K (adetler kartlarda yazılı) |
| Ödül | 6 tür × 2 | 12 | K |
| Ceza | 6 tür × 1 | 6 | K |

- **Adetler:** 1. ve 2. aşama kartlarında adet yazmadığı için her birinden 2 kopya koydum [Y]. 3. aşamanın dört alt destesi tek bir 3. aşama destesinde karıştırılıyor [Y].
- **Kart çekme:** Elde aynı isimli iki kart olamaz [P]. Elinden kart bırakıp yeni kart çektiğinde, bıraktığın kartın aynısı o çekişte gelmez.
- **Başlangıç eli:** Her oyuncu ortak desteden 2 kart alır [F].

## 2. Kart türleri ve tur kuralı

- Turda **bir temel hamle** yapılır ve isteğe bağlı **bir kart** çekilir [P].
- **Kart sınırı:** Turda en fazla **bir strateji kartı** kullanılır.
- **Hamlesiz kartlar:** Hızlı İnşaat (1. ve 2. aşama) ile Hızlı Gemi Üretimi kartta yazdığı gibi **ana hamle harcamaz**; bu kartlardan sonra normal hamle de yapılabilir [K]. Diğer kartlar ana hamleyi tüketir [P].
- **Tepki kartları:** Güçlü Savunma ve İnşaat Sabotajı elden oynanmaz. Gereken an gelince **kendiliğinden kullanılır**: sana saldırıldığında ya da rakip iskele veya tersane kurduğunda [Y]. Çevrim içi oyunda başka oyuncunun turunu durdurup soru sormamak için böyle yaptım.
- **İnşaat Desteği:** Bir sonraki turda 2 ana hamle verir.

## 3. Hasar, onarım ve savunma

- **Hasar:** Hasar alan yapının puanı düşer. Yapı, Acil Onarım ile onarılana kadar görev ve kazanma sayımına girmez; hasarlı iskele ve tersane üretim yapamaz. Onarımla puan geri gelir [K: "puanını geri kazan"].
- **Sabotaj puanı:** Başarılı Yapı Sabotajı saldırana +2 puan verir [K]. Liman Baskını kartında puan yazmadığı için puan vermez.
- **Savunma sırası:** Koruma Kalkanı (ödül) → hedefin kendi kalkanı (deniz saldırısında Filo Koruması, sabotajda Kıyı Savunması) → elindeki Güçlü Savunma kartı [Y].
- **Başarısız saldırı:** Saldıran bir sonraki turda bir temel hamlesini kaybeder [P] ve **bir Ceza kartı çeker** [Y].
- **Saldırı kartı olmayanlar:** Engelleme kartları (Yol Engeli, İnşaat Gecikmesi, Deniz Ablukası, Gemi Engeli) saldırı sayılmaz, Güçlü Savunma bunları iptal etmez. Güvenli Geçiş, gemi engelleme kartlarına karşı korur [K].

## 4. Ödül ve Ceza kartlarının ne zaman çekildiği [Y]

Fiziksel kural kitapçığı yalnızca "başarıda" ve "olumsuz olayda" çekildiklerini, elde tutulmadan hemen kullanıldıklarını söylüyor [F]. Dijital sürümdeki tetikleyiciler:

- **Ödül kartı:** Her aşama geçişinde çekilir. Ek yapı, ek gemi, gemi hareketi ve kart takası gibi haklar masada altın mühür olarak görünür, ana hamle harcamaz ve o tur sonunda kullanılmazsa kaybolur.
- **Ceza kartı:** Başarısız saldırı yapan kaptan çeker.

Ödül ve Ceza kartlarının yorum gerektiren kısımları:

| Kart | Yorum |
|---|---|
| Liman Genişletme | Etki bir sonraki iskele/tersane inşasına kadar bekler (genelde aşama geçişi turunda iskele kurulamadığı için) |
| Ticaret Avantajı | "Yapı kartı" dijitalde strateji kartı olarak yorumlandı: kendi elinden bir kart verirsin, rakibin elinden rastgele bir kart alırsın |
| Koruma Kalkanı | Rakibin sana yapacağı ilk saldırıyı, bir sonraki turunun sonuna kadar iptal eder |
| Ceza: Yapı Sabotajı | "Rakibin seçtiği yapı" otomatik seçilir: en değerli yapı (önce tersane, sonra iskele, sonra ev) yıkılır ve puanı düşer |
| Ceza: Yol Engeli | Son kurulan yol kaldırılır ve puanı düşer |
| Ceza: Fırtına | Ceza saldırı turunda çekildiği için etki bir sonraki turu da kapsar |

## 5. Hareket kartları

| Kart | Uygulama |
|---|---|
| Hızlı Seyir | Gemi tek hamlede 2 + 2 = 4 deniz birimi ilerler |
| Ek Manevra | Gemi aynı turda iki ayrı hareket yapar (her biri en fazla 2 birim) |
| Rota Değişikliği | Hareketten sonra 1 birim daha, son adımdan farklı bir yöne |
| Filo Hareketi | İki ayrı gemi aynı turda hareket eder |
| Deniz Ablukası (kart) | Seçilen rakip gemi sahibinin bir sonraki turunda hareket edemez. Gemiyle yapılan normal liman ablukası ayrı bir kuraldır [P] |
| Gemi Engeli | Seçilen rakip gemi bir sonraki hareketinde en fazla 1 birim gider |

## 6. Değişmeyen temel kurallar [P, F]

- **Puanlar:** Ev +2, yol +1, iskele +3, tersane +3, gemi +5, aşama geçişi +2, batırma +2, gemi kaybı −5.
- **Aşama hedefleri:** 2 ev + 2 yol; ardından toplam 3 ev, 3 yol, 1 iskele, 1 tersane, 1 gemi.
- **Kazanma:** Aynı anda 3 ev, 3 yol, 1 iskele, 1 tersane, 3 gemi ve 35 puan.
- **Gemiler:** Hareket en fazla 2 birim, dayanıklılık 2. Savaş 3. aşamada açılır. Rakip kıyısına giren gemi bir sonraki turda geri çekilmezse oyundan çıkarılır (−5).

## 7. Çok oyunculu oyun

Çok oyunculu oyun **yalnızca çevrim içi** oynanır: her kaptan kendi telefonundan, tabletinden veya bilgisayarından odaya bağlanır. Aynı cihazda sırayla oynama modu kaldırıldı. Tek kişilik oyun yapay zekâya karşıdır.

## 8. Oyun süresi (YZ simülasyonu)

Kurallara uyan yapay zekâlar arasında 36 oyun oynatıldı. Kazanan kaptanın kendi turu ortalaması: 2 oyunculuda **8,9**, 3 oyunculuda **8,6**, 4 oyunculuda **8,2**. İlk sürümde bu değer 6 civarındaydı; fiziksel kartlar ve Ceza kartları oyunu uzattı.

Deniz savaşı ve sabotaj hâlâ az görülüyor (oyun başına ortalama 0,2–0,3). Bunun nedeni hem puan dengesi hem de yapay zekânın, rakibin elindeki Güçlü Savunma'yı göremediği için temkinli oynaması.

## Ada seçimi ve kart kullanımı (güncelleme)
- Her kaptanın adası seçtiği renge (topluluğa) göre belirlenir: Kızıl Yelken → Kuzey Adası, Safir Muhafızları → Doğu Adası, Altın Pusula → Güney Adası, Zümrüt Birliği → Batı Adası. Renkler oyuncular arasında benzersizdir.
- Kart kullanımı iki adımlıdır: kart elden yukarı çekilip bırakılır (ya da incelemede “Kartı Kullan”a basılır), kullanılabileceği alanlar ışıklanır, oyuncu hedefe dokunur. Rafa geri bırakılan kart veya “İptal” hiçbir hak harcamaz.

## Ödül ve Ceza kartları (güncelleme)
- Ödül kartı yalnızca iki durumda kazanılır: aşama geçişinde ve bir saldırıyı başarıyla savunduğunda (savunan kaptan kazanır).
- Ceza kartı, savunulan saldırıyı yapan kaptana (karşı tarafa) verilir; o kaptan ayrıca bir sonraki turunda temel hamlesini kaybeder.
- Savunmayla kazanılan ödül hakları (ek yapı, ek gemi vb.) kaptanın bir sonraki kendi turunda kullanılır.

## Savunma kararı (güncelleme)
- **Güçlü Savunma** artık kendiliğinden kullanılmaz. Saldırıya uğrayan kaptanın ekranında “Saldırı altındasın! Güçlü Savunma kullanmak ister misin?” sorusu çıkar; **Savun** ya da **Savunma yapma** seçer. Karar verilene kadar saldıran kaptan bekler.
- Savun: saldırı boşa çıkar, saldıran Ceza kartı çeker ve bir hamle kaybeder, savunan Ödül kartı kazanır. Savunma yapma: saldırı hedefini vurur, kart elde kalır.
- Çevrim içi oyunda karar süresi 40 saniyedir; süre dolarsa ya da kaptan çevrimdışıysa savunma yapılmamış sayılır. Yapay zekâ kaptanlar elinde kart varsa savunur.
- Önceden kurulan korumalar (Koruma Kalkanı, Kıyı Savunması, Filo Koruması) zaten bilerek oynandığı için kendiliğinden işler.

## Deniz savaşı ve oyun süresi (güncelleme)
- **Gemiye tek dokunuş:** gemine dokununca gidebileceği yerler mavi, saldırabileceği hedefler kırmızı ışıklanır. Ayrı menü yok.
- **Kıyı saldırısı (yeni):** 3. aşamada gemin rakip adanın kıyısına yanaşınca hemen yanındaki ev, yol, iskele ya da tersaneye ateş açabilir (ana hamle). Savunulmazsa yapı hasar alır, saldıran +2 puan kazanır. Güçlü Savunma, Koruma Kalkanı ve Kıyı Savunması bu saldırıya karşı da geçerlidir. Saldırı yapan gemi rakip kıyısında bir tur daha kalabilir.
- **Gemi menzili:** bir hamlede en fazla **2** deniz birimi.
- **Filo sınırı:** her kaptanın en fazla **4** gemisi olabilir (gemi üreterek hızla puan toplamayı sınırlar).
- **Zafer puanı:** 50. Saldırı kartları çoğaltıldı (Yapı Sabotajı 4'er, Yol Engeli, İnşaat Gecikmesi, Deniz Ablukası, Liman Baskını, Gemi Engeli 3'er).
- **Hamle süresi:** her hamle için 30 saniye. Süre dolarsa sıra kendiliğinden geçer. Yerel oyunda Ayarlar'dan kapatılabilir; eğitimde süre yoktur.

## Telefon, ödül/ceza ve saldırgan rakip (güncelleme)
- Telefonda el kartları haritayı kapatmasın diye tek bir **Kartların** destesine toplandı; dokununca kartlar büyük açılır, **Kullan** ile seçilir.
- Kendi Ödül/Ceza kartın ekranda **Tamam**’a basana kadar kalır; neden geldiği yazar. Rakibin aldığı kart gösterilmez, yalnızca kısa bir bildirim çıkar.
- Bilgisayar kaptanlar artık saldırı kartlarını ve gemi saldırılarını sık kullanır (oyun başına ortalama 12 saldırı).

## Saldırı görünürlüğü ve puan nedenleri (güncelleme)
- Zafer puanı **50**. Deniz Ablukası kartı 5 adet; bilgisayar kaptanlar abluka taktiğini sık kullanır.
- Gemi saldırısında kamera olaya kayar, toplar ve patlama büyük görünür; hedefin üstünde İSABET / HASAR / BATTI / SAVUNULDU yazar; üstte kim kime saldırdı yazar.
- Saldırın bir savunmaya (Kıyı Savunması, Koruma Kalkanı, Filo Koruması, Güçlü Savunma) takılırsa, saldırıdan sonra hangi savunmanın olduğu ve sonucu yazılır.
- Puanın düştüğünde ekranın sol üstünde nedeni yazar (ör. “−2 puan · Ev yapın hasar gördü · Kaptan Lodos, Yapı Sabotajı kartıyla”).

## Hamlesiz kartlar, abluka ve batma (güncelleme)
- Hamle harcamayan kartlar (Hızlı İnşaat, Hızlı Gemi Üretimi) "turda tek strateji kartı" sınırına sayılmaz: ardından ana hamle olarak bir kart daha oynanabilir ya da yapı kurulabilir.
- Gemi menzili 2. Gemi rakip adanın **kıyı sularına** girince o adadaki her hasarsız yapıya ateş açabilir.
- Abluka/Deniz Ablukası olunca ekranda ne olduğu yazar; ablukaya uğrayan kaptana ablukanın etkisi ve nasıl kalkacağı anlatılır. Kilitli gemilerin üstünde “⛓ kilitli”, ablukadaki gemide “⛓ abluka” yazar.
- **Gemi batması:** her geminin 2 canı vardır; rakip gemiden her başarılı atış 1 can götürür, canı biten gemi batar (batıran +2, kaybeden −5). Rakip kıyısına giren gemi sahibinin sonraki turunda geri çekilmezse kaybedilir. Hasarlı gemi onarılamaz.
- **Saldırı puanı:** yapıya başarılı saldırı (Yapı Sabotajı, kıyı saldırısı, Liman Baskını) +2; rakip gemiye her isabet +1 (batırınca ayrıca +2); Yol Engeli, İnşaat Gecikmesi, Deniz Ablukası, Gemi Engeli ve abluka kurmak +1. Savunulan saldırı puan getirmez.
- **Batma uyarısı:** gemin 1 canına düşünce ve rakip kıyısında kaldığı için batmak üzereyken ekranda uyarı çıkar, nasıl kurtarılacağı yazar.
- **Abluka süresi:** abluka 2 tur sürer (gemide “⛓ abluka · N tur” yazar), sonra kendiliğinden kalkar. Süre dolunca abluka yapan gemi, sahibinin bir sonraki turunda rakip kıyısından ayrılmazsa batar (−5); aynı gemi kıyıdan ayrılmadan yeniden abluka kuramaz.

## Zafer şartları ve hasar (güncelleme)
- **Zafer:** 3 ev, 3 yol, 1 iskele, 1 tersane, 3 gemi, **3 başarılı saldırı**, **2 abluka** ve 50 puan aynı anda. Başarılı saldırı: yapıya/gemiye isabet, Yol Engeli, İnşaat Gecikmesi, Gemi Engeli. Abluka: iskele ablukası ya da Deniz Ablukası kartı.
- **Gemiler 3. aşamada** denize açılır ve hareket eder; öncesinde iskelede bekler.
- **Geri çek düğmesi:** rakip kıyısındaki gemine dokununca “⟲ Geri çek” çıkar; gemiyi en yakın güvenli alana götürür.
- Rakip kıyısında saldıran gemi, o ziyarette **bir kez** bir tur fazladan kalabilir.
- **Hasar:** hasarlı yapı 2 tur içinde onarılmazsa yıkılır. **Acil Onarım** her türlü yapıyı onarır.
- **Süre:** sırası gelen kaptanın ekranında uyarı, kart ya da soru penceresi açıkken 30 saniyelik hamle süresi durur (çevrim içi oyunda turda en fazla 90 saniye).
