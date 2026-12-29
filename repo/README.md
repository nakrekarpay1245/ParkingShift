# PARKSHIFT

Türkçe arayüzlü, tek oyunculu, tarayıcıda çalışan arcade park ve sürüş oyunu. Three.js ile yazılmıştır; tek bir çevrimdışı HTML dosyası olarak dağıtılır. Parking Perfect!’in park etme, yıldız ve araç açma döngüsünden esinlenilmiştir; orijinal oyunun kodu, seviyeleri ve modelleri kullanılmamıştır.

## Hemen oyna

**PARKSHIFT.html** dosyasını güncel bir tarayıcıda aç. Kurulum, internet veya sunucu gerekmez. itch.io için dosyayı `index.html` adıyla ZIP içine koyman yeterlidir.

## İçerik

- **120 kariyer parkuru:** klasik koridorlar, kapı & şalter, asansör, rampa, balon, karpuz, trafik, römork, hava & gece, frensiz / yakıtlı / süreli görevler ve karma finaller.
- **54 araç:** boya, jant, spoyler ve dört yükseltme (motor, fren, lastik, teknoloji).
- **6 mod:** Park, Yarış (5 pist), Drag, Akrobasi, Şehir, Taksi & Kargo.
- Parkur editörü, serbest test pisti, günlük görevler, başarımlar, hayalet tur, 6 kamera.

## Park etme

Aracın tamamını park kutusunun içine, kutunun uzun kenarına yaklaşık paralel (±24°) al ve yaklaşık bir saniye hareketsiz kal. Kutuya yaklaşınca:

- Zemin çerçevesi renk değiştirir (sarı → turuncu → yeşil) ve doğrulama ilerledikçe dolar.
- Ekranda **köşe sayısı, açı ve hız** ayrı ayrı gösterilir.
- Hedef uzaktayken aracın önündeki ok yönü gösterir.

## Yıldız ve ekonomi

- Yıldız: tam sağlamlık 3, en az 3 puan 2, aksi hâlde 1.
- Ödül: `55 + 30 × yıldız + 12 × parkur sırası (kod indeksi)`.
- **Park hassasiyeti bonusu:** ortalanmış ve düz park için en fazla +45 kredi.
- **Tekrar sürüşü:** yıldız veya rekor iyileşmezse ödülün %40’ı.
- Serbest Test modunda parkurlar açıktır; yükseltme, boya ve jant normal fiyatlıdır.

## Kontroller

| Kontrol | İşlev |
| --- | --- |
| W A S D / ok tuşları | Gaz, fren / geri, direksiyon |
| Boşluk | El freni / drift |
| R | Anında yeniden başlat (duraklatma ve sonuç ekranında da) |
| Esc / P | Duraklat |
| C, V, 1–6 | Kamera |
| F / Shift | Hassas yavaş vites (donanımı olan araçlarda); yarışta Shift = nitro |
| Q / E | Manuel P-R-N-D vites (ayarlardan açılır) |
| Z, X, B | Sinyaller, dörtlü (yarışta X = nitro aç/kapa) |
| H, L | Korna, far |

Dokunmatik cihazlarda ekran pedalları görünür; klavye kullanılınca pedallar gizlenir ve tuş ipuçları gösterilir. Arayüz kuralları için `docs/UI.md` dosyasına bak.

## Ayarlar ve erişilebilirlik

Ses efektleri ve müzik ayrı açılıp kapanır; ana ses ve müzik düzeyi ayrı ayarlanır. **Hareketi azalt** sarsıntı, konfeti ve arayüz animasyonlarını kapatır (sistem tercihi ilk açılışta dikkate alınır). **Düşük grafik kalitesi** gölgeleri, yüksek piksel oranını ve kenar karartmasını kapatır.

## Kayıt

Veriler `localStorage` içinde `parkshift.career.v1` anahtarında tutulur. Parkurun kalıcı kimliği dizi indeksidir; ekrandaki sıra `ORDER` listesinden gelir, bu yüzden sıralamayı değiştirmek kayıtları bozmaz. En yeni 30 hayalet tur saklanır.

## Geliştirme

Node.js 20+:

```sh
npm install
npm test                         # fizik, ilerleme, kayıt ve parkur denetimi
npm run build                    # PARKSHIFT.html üretir (elle düzenleme)
node scripts/audit-levels.mjs    # parkur raporu
```

Parkur denetimi; kutuya/başlangıca taşan engelleri, kuşbakışı erişilemeyen hedefleri, kendi kapısının ardında kalan düğmeleri ve birbirinin kopyası parkurları arar. Rampa, asansör, köprü ve su içeren çok katlı parkurlarda erişilebilirlik **denetlenmez**; bunlar elle oynanmalıdır.

### Kaynak düzeni

| Dosya | İçerik |
| --- | --- |
| `src/app.js`, `state.js` | Oyun akışı, girişler, ortak durum |
| `src/screens.js`, `popups.js`, `hud.js`, `icons.js`, `style.css` | Arayüz (bkz. `docs/UI.md`) |
| `src/drive.js` | Sürüş fiziği, çarpışma, görevler, park doğrulama |
| `src/assist.js` | Hizalama bilgisi, hassasiyet bonusu, tekrar ödülü |
| `src/course.js`, `levels.js`, `arcade_levels.js` | Parkurlar, sıra, kayıt doğrulama |
| `src/scenery.js`, `model.js`, `vfx.js` | Sahne, araç modelleri, kıvılcım / konfeti / işaretler |
| `src/sound.js`, `engine_audio.js` | Web Audio ile sentezlenen sesler ve müzik |
| `src/modes.js`, `race_ai.js`, `race_tracks.js` | Diğer modlar |
| `src/cars.js`, `tuning.js`, `editor.js` | Araçlar, yükseltmeler, editör |

## Varlıklar

Sahneler, araçlar, simgeler ve sesler kodla oluşturulur. Three.js MIT; Manrope SIL OFL lisanslıdır (`assets/licenses/`).
