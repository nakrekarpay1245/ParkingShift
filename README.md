# PARKSHIFT

Türkçe arayüzlü, tek oyunculu, tarayıcıda çalışan arcade park ve sürüş oyunu. Three.js ile yazılmıştır; tek bir çevrimdışı HTML dosyası olarak dağıtılır. Parking Perfect!’in park etme, yıldız ve araç açma döngüsünden esinlenilmiştir; orijinal oyunun kodu, seviyeleri ve modelleri kullanılmamıştır.

## Hemen oyna

**src/game.html** dosyasını güncel bir tarayıcıda aç. Kurulum, internet veya sunucu gerekmez. itch.io için dosyayı `index.html` adıyla ZIP içine koyman yeterlidir. Telefonda hem dikey hem yatay oynanır. Ses, ilk dokunuş veya tuşla açılır (tarayıcı kuralı).

## Depo düzeni

| Yol | İçerik |
| --- | --- |
| `game/` | Oyunun kendisi: kaynak, testler, betikler, belgeler |
| `src/game.html` | `game/` derlemesinin tek çıktısı (depoya işlenir, elle düzenlenmez) |
| `index.html`, `src/App.tsx` | `src/game.html`'i tam ekran gösteren React/Vite kabuğu |

Kök dizinde `npm install && npm run build` kabuğu `dist/index.html` olarak derler. Oyun kodunu değiştirdiysen **önce** `game/` içinde `npm run build` çalıştır ve `src/game.html`'i de işle.

## İçerik

- **Park:** 4 bölümde 33 elle tasarlanmış parkur (`game/docs/LEVELS.md`).
- **Yarış:** 5 pist; rakiplerin hızı sabittir, oyuncunun aracına göre değişmez. Nitro yalnızca 2. seviye ve üstü, ağır olmayan araçlarda vardır.
- **Drag:** kalkış devri, vites zamanlaması ve nitro üzerine 10 düello.
- **54 araç**, boya, jant, spoyler ve dört yükseltme. Uzunluğu 5,2 m veya genişliği 2,06 m üstündeki araçlar yalnızca Park modunda, sığacak kadar orantılı küçültülür (görünüm ve çarpışma alanı birlikte; kütle aynı kalır).
- Parkur editörü, günlük görevler, başarımlar, hayalet tur, 6 kamera.

## Park etme

Aracın tamamını park kutusunun içine, kutunun uzun kenarına yaklaşık paralel (±24°) al ve yaklaşık bir saniye hareketsiz kal. Kutuya yaklaşınca:

- Zemin çerçevesi renk değiştirir (sarı → turuncu → yeşil) ve doğrulama ilerledikçe dolar.
- Ekranda **köşe sayısı, açı ve hız** ayrı ayrı gösterilir; araç kutuya tam girince kısa bir ses duyulur.
- Hedef uzaktayken aracın önündeki ok yönü gösterir.

## Yıldız ve ekonomi

- Park: park et ★, hiç çarpmadan ★, hedef sürede ★.
- Yarış: podyum ★, birincilik ★★, hedef sürede birincilik ★★★.
- Drag: kazan ★, hedef süre ★★, hedef süre + kusursuz kalkış ★★★.
- Park ödülü `40 + 25 × yıldız + 6 × (parkur sırası - 1)`; iyileşmeyen tekrar sürüşü ödülün %40'ını verir.
- **Park hassasiyeti bonusu:** ortalanmış ve düz park için en fazla +45 kredi.
- Ayarlardaki "tümünü aç" seçeneği bütün kilitleri kaldırır.

## Kontroller

| Kontrol | İşlev |
| --- | --- |
| W A S D / ok tuşları | Gaz, fren / geri, direksiyon |
| Boşluk | El freni / drift |
| R | Anında yeniden başlat (duraklatma ve sonuç ekranında da) |
| Esc / P | Duraklat |
| C, V, 1–6 | Kamera |
| Boşluk / E (drag) | Vites yükselt |
| F / Shift | Hassas yavaş vites (donanımı olan araçlarda); yarışta Shift = nitro |
| Q / E | Manuel P-R-N-D vites (ayarlardan açılır) |
| Z, X, B | Sinyaller, dörtlü (yarışta X = nitro aç/kapa) |
| H, L | Korna, far |

Dokunmatik cihazlarda ekran pedalları görünür; klavye kullanılınca pedallar gizlenir ve tuş ipuçları gösterilir. Arayüz kuralları için `game/docs/UI.md` dosyasına bak.

## Ses ve müzik

Tamamı Web Audio ile çalışma anında üretilir; ses dosyası yoktur.

- **Motor:** her araç ailesinin kendi sesi (karting, V8, dizel, traktör, elektrikli…), vites geçişleri, turbo / egzoz patlamaları, havalı fren, ağır araçlarda geri vites uyarısı.
- **Yol:** asfalt, ıslak zemin ve kar; lastik çığlığı, rüzgâr, yağmur, nitro.
- **Olaylar:** koni / duvar / araç / su çarpmaları, araca göre korna, park sensörü, geri sayım, yıldız ve kredi, garaj alışverişi, arayüz.
- **Bölge ambiyansı:** pazar, liman, sanayi, lunapark, sahil, karlı tepe; gece ve yağmur ekleri.
- **Müzik:** menü, park, yarış, drag, kazanma ve kaybetme temaları; yumuşak geçişli, önemli sesler sırasında kısılır.

## Ayarlar ve erişilebilirlik

Ses efektleri ve müzik ayrı açılıp kapanır, ayrı düzey sürgüleri vardır; **Sessiz** ikisini birden susturur. **Hareketi azalt** sarsıntı, kamera tepkileri, konfeti, hız çizgileri ve arayüz animasyonlarını kapatır (sistem tercihi ilk açılışta dikkate alınır). **Düşük grafik** gölgeleri, yüksek piksel oranını, kenar karartmasını ve hız çizgilerini kapatır.

## Kayıt

Veriler `localStorage` içinde `parkshift.career.v1` anahtarında tutulur (`version: 2`).

- Eski kampanyanın (sürüm 1) kaydında krediler, araçlar, yükseltmeler, ayarlar ve kendi parkurların korunur; eski ilerleme ve hayaletler silinir.
- Yeni ses sisteminden önceki kayıtlarda ses düzeyleri aynı yükseklikte kalacak biçimde dönüştürülür ve müzik bir kez açılır.

## Geliştirme

Node.js 20+:

```sh
cd game
npm install
npm test                          # fizik, kayıt ve kampanya (her bölüm gerçek fizikle sürülür)
npm run build                     # ../src/game.html üretir
npm start                         # derlenmiş oyunu yerel ağda sunar (:3000)
node scripts/solve.mjs [id...]    # park rotalarını ve hedef süreleri yeniden üretir
node scripts/calibrate.mjs        # drag rakiplerini ve yarış/drag hedef sürelerini yeniden ölçer
node scripts/audit-levels.mjs     # yerleşim raporu
PLAYWRIGHT_DIR=... node scripts/shots.mjs out   # her bölümün tepeden ve takip kamerası görüntüsü
```

Bir parkur değiştirildiğinde `solve.mjs` çalıştırılmalıdır; rota bulunamazsa parkur geçilemiyor demektir.

| Dosya | İçerik |
| --- | --- |
| `src/levels.js`, `course.js` | Park parkurları, ilerleme, kayıt |
| `src/park_fit.js` | Büyük araçların Park modunda küçültülmesi |
| `src/race_tracks.js`, `race_ai.js`, `drag.js`, `modes.js` | Yarış, drag, kilitler |
| `src/autodrive.js` | Testlerin ve oyun içi gösterinin sürücüsü |
| `src/routes.js`, `measured.js` | Üretilen rotalar ve ölçülen süreler |
| `src/app.js`, `state.js`, `screens.js`, `popups.js`, `hud.js` | Akış ve arayüz (bkz. `game/docs/UI.md`) |
| `src/drive.js`, `scenery.js`, `world.js` | Fizik ve sahne |
| `src/vfx.js`, `juice.js` | Parçacıklar, ödül halkaları, ekran efektleri |
| `src/sound.js`, `audio/` | Ses kapısı; motor, yol, efekt, ambiyans ve müzik sentezi |

## Varlıklar

Sahneler, araçlar, simgeler ve sesler kodla oluşturulur. Three.js MIT; Manrope SIL OFL lisanslıdır (`game/assets/licenses/`).
