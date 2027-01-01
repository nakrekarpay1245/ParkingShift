# PARKSHIFT

Türkçe arayüzlü, tarayıcıda çalışan arcade park ve sürüş oyunu; tek oyunculu kariyer ve arkadaşlarla online park bayrağı. Three.js ile yazılmıştır; tek bir çevrimdışı HTML dosyası olarak dağıtılır. Parking Perfect!’in park etme, yıldız ve araç açma döngüsünden esinlenilmiştir; orijinal oyunun kodu, seviyeleri ve modelleri kullanılmamıştır.

## Hemen oyna

**src/game.html** dosyasını güncel bir tarayıcıda aç. Kurulum, internet veya sunucu gerekmez (yalnızca Online modu internet ister). itch.io için dosyayı `index.html` adıyla ZIP içine koyman yeterlidir. Telefonda hem dikey hem yatay oynanır. Ses, ilk dokunuş veya tuşla açılır (tarayıcı kuralı).

## Depo düzeni

| Yol | İçerik |
| --- | --- |
| `game/` | Oyunun kendisi: kaynak, testler, betikler, belgeler |
| `src/game.html` | `game/` derlemesinin tek çıktısı (depoya işlenir, elle düzenlenmez) |
| `index.html`, `src/App.tsx` | `src/game.html`'i tam ekran gösteren React/Vite kabuğu |

Kök dizinde `npm install && npm run build` kabuğu `build/index.html` olarak derler. Bu tek dosya, Netlify'a veya itch.io'ya elle yüklenebilecek bağımsız sürümü içerir. Oyun kodunu değiştirdiysen **önce** `game/` içinde `npm run build` çalıştır ve `src/game.html`'i de işle.

### Netlify ve itch.io

- **Netlify:** Depoyu bağladıysan `netlify.toml` otomatik olarak `build/` klasörünü publish eder. Elle dağıtımda [Netlify Drop](https://app.netlify.com/drop) sayfasına `build/` klasörünü sürükleyebilirsin.
- **itch.io:** `build/index.html` dosyasını bir ZIP'in köküne koy, itch.io HTML5 projesine ZIP'i yükle ve sayfa "index.html" dosyasını kullanacak şekilde ayarla.

## İçerik

- **Park:** 4 bölümde 33 elle tasarlanmış parkur (`game/docs/LEVELS.md`).
- **Yarış:** 5 pist; rakiplerin hızı sabittir, oyuncunun aracına göre değişmez. Nitro yalnızca 2. seviye ve üstü, ağır olmayan araçlarda vardır.
- **Drag:** kalkış devri, vites zamanlaması ve nitro üzerine 10 düello.
- **54 araç**, boya, jant, spoyler ve dört yükseltme. Uzunluğu 5,2 m veya genişliği 2,06 m üstündeki araçlar yalnızca Park modunda, sığacak kadar orantılı küçültülür (görünüm ve çarpışma alanı birlikte; kütle aynı kalır).
- Parkur editörü, günlük görevler, başarımlar, hayalet tur, 6 kamera.

## Online: park bayrağı

Ana ekrandaki **Online** düğmesi. 2–8 oyuncu, her biri kendi cihazında.

1. Biri **Oda kur**'a basar; 5 karakterlik kod ve davet bağlantısı çıkar. Bağlantıyı açan doğrudan katılma ekranına gelir; kodu elle yazmak da olur.
2. Oda sahibi parkur sayısını (1–33) ve araç kuralını seçer: **Aynı araç** (her parkurda herkese aynı rastgele araç) veya **Farklı araçlar** (herkese ayrı). Araçlar standart özelliklidir; sahiplik, yükseltme ve kilitler dikkate alınmaz.
3. Ortak geri sayım. Parkurlar art arda sürülür; başaramayınca veya **R** ile parkur baştan başlar, saat durmaz. Hepsini ilk bitiren kazanır.
4. Oda sahibi beklemek istemezse **Yarışı bitir**'e basar; sonuçtan sonra **Rövanş**.

Bilmen gerekenler:

- **Bağlantı:** WebRTC ile eşten eşe; oda sahibi hakemdir. Kendi sunucumuz yoktur, tanışma için PeerJS'in ücretsiz genel aracısı kullanılır; o kapalıysa oda kurulamaz. Bazı mobil operatör veya kurum ağları doğrudan bağlantıyı engelleyebilir.
- **Kopmalar:** ekran kilidi veya kısa kopma sonrası oyuncu yerine döner (sayfa yenilense de). 45 saniyeden uzun süren kopuk oyuncu beklenmez. Oda sahibi ayrılırsa (veya 90 saniye ulaşılamazsa) yarış biter; oda sahibi devri yoktur, oda sahibi sayfayı yenilerse oda kapanır.
- **Sürüm:** herkes aynı derlemeyi kullanmalıdır; değilse uyarı çıkar, sayfayı yenilemek yeterlidir.
- **Gizlilik:** hesap, çerez, ölçüm yoktur. Takma ad yalnızca cihazda saklanır ve odadakilere gönderilir. Eşten eşe bağlantı gereği odadakiler ve bağlantı hizmetleri (aracı, STUN/TURN) IP adresini görebilir.
- Online sonuçlar kariyeri, kredileri ve kayıtları değiştirmez.

### Eşyalar ve tuzaklar

Son parkur dışında her parkur bitişinde bir eşya çıkabilir (oranlar ve süreler tek yerde: `game/src/online/items.js`).

| Sonuç | Olasılık | Etki (yalnızca diğer oyunculara) |
| --- | --- | --- |
| Boş | %50 | — |
| Buz | %18 | 4 sn boyunca hız en çok ~8 km/sa |
| Yağ | %17 | içindeyken ve çıktıktan 3 sn sonra lastikler kayar |
| Çivi | %11 | 7 sn patlak lastik: o yana çeker, hız ~15 km/sa |
| Mayın | %4 | araç havaya uçar, aynı parkur baştan; saat işler |

- Elde tek eşya tutulur; yenisi eskisinin yerine geçer. Diğerleri görmez.
- **E** veya **Q** (dokunmatikte eşya düğmesi; manuel vites açıksa **G**) tuzağı arabanın olduğu yere kurar. Start ve park alanına kurulamaz.
- Tuzak 15 sn sonra kaybolur; her oyuncuyu en çok bir kez yakalar.
- Parkur bitince oyunun üstüne küçük bir **şans makinesi** açılır (Three.js): üç makara, Buz / Yağ / Çivi / Mayın ve iki boş sembol (duba, eski lastik). Sonucu oda sahibi önceden çekmiştir; makine yalnızca gösterir. Üç aynı eşya kazandırır; boş dönüşlerde makaralar rastgele durur.
- Gösteri 2,5 sn sürer ve yarış süresinden düşülür. Dokunarak veya bir tuşla geçilebilir; kullanılmayan süre oyuncunun zamanına geri eklenir, yani geçmek süre kazandırmaz. Kod: `game/src/online/roll_popup.js` (pencere), `slot_3d.js` (makine), `slot_flat.js` (WebGL yoksa), `slot_logic.js` (makaralar). Görüntüler: `node scripts/slot-shots.mjs out`.
- Eşyayı ve tuzak ömrünü oda sahibi belirler ve doğrular; teması oyuncunun cihazı bildirir. Protokol sürümü 4.

## GitHub Pages'te yayınlama

Arkadaşların aynı bağlantıyı açabilsin diye oyunu bir kez yayınla:

1. Depoda **Settings → Pages → Build and deployment → Source: GitHub Actions** seç.
2. `main` dalına gönder (push). `.github/workflows/pages.yml` testleri çalıştırır, oyunu derler ve yayınlar. **Actions → Pages → Run workflow** ile elle de başlatılabilir.
3. Adres `https://<kullanıcı>.github.io/<depo>/` olur (bu depo için `https://nakrekarpay1245.github.io/ParkingShift/`). Oda bağlantıları bu adresten üretilir.

Yeni sürüm yayınladıktan sonra açık sekmeleri yenilet; eski ve yeni sürüm aynı odaya giremez. Workflow dosyasını göndermek için kullandığın erişim anahtarında `workflow` yetkisi gerekir.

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

Yazı tipleri `game/assets/fonts/*.b64` dosyalarında base64 metin olarak durur (bazı ortamlardan gönderimde ikili dosyalar kayboluyor); derleme ikili dosya istemez. Yeni bir yazı tipini `base64 -w 120 font.woff2 > game/assets/fonts/ad.woff2.b64` ile ekle.

Node.js 20+:

```sh
cd game
npm install
npm test                          # fizik, kayıt, kampanya, online kurallar ve tuzaklar
npm run build                     # ../src/game.html üretir
npx playwright install chromium   # online uçtan uca testi için bir kez
npm run test:online               # gerçek tarayıcılarla tam online yarış (PARKSHIFT_PUBLIC=1: genel aracı)
npm start                         # derlenmiş oyunu yerel ağda sunar (:3000)
node scripts/solve.mjs [id...]    # park rotalarını ve hedef süreleri yeniden üretir
node scripts/calibrate.mjs        # drag rakiplerini ve yarış/drag hedef sürelerini yeniden ölçer
node scripts/audit-levels.mjs     # yerleşim raporu
node scripts/trap-shots.mjs out    # dört tuzağın yakın plan görüntüsü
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
| `src/online/` | Online: kurallar (`match.js`), oturum ve yeniden bağlanma (`session.js`), PeerJS (`peer.js`), ekranlar (`ui.js`) |
| `src/sound.js`, `audio/` | Ses kapısı; motor, yol, efekt, ambiyans ve müzik sentezi |

## Varlıklar

Sahneler, araçlar, simgeler ve sesler kodla oluşturulur. Three.js ve PeerJS MIT; Manrope SIL OFL lisanslıdır (`game/assets/licenses/`).
