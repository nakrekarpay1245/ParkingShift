# PARKSHIFT

Türkçe arayüzlü, tek oyunculu bir arcade park oyunu. Parking Perfect!’in park etme, yıldız ve araç açma döngüsünden esinlenilmiştir; orijinal oyunun kodu, seviyeleri ve modelleri kullanılmamıştır. Bu sürüm Unity projesi veya Android APK değil, bağımsız bir web oyunudur.

## Hemen oyna

**PARKSHIFT.html** dosyasını güncel bir tarayıcıda aç. Kurulum, üyelik, internet bağlantısı veya sunucu gerekmez. Mobilde bir web sunucusundan açmak da mümkündür. itch.io HTML5 dağıtımı için dosyayı `index.html` olarak adlandırıp bir ZIP içine koyabilirsin.

**Yayınlama:** Teslimdeki `PARKSHIFT-itch.zip` paketi kök düzeyinde `index.html` içerir ve itch.io HTML5 yüklemesine hazırdır. Kendi itch.io sayfanda proje türünü **HTML**, yüklemeyi **tarayıcıda oynanabilir** olarak seç. Oyun telefonda da oynanabilir. Herhangi bir hesaba otomatik yükleme yapılmaz.

## Oyun

- 10 ayrı parkur: düz park, köşe, çift dönüş, U dönüşü, şikan, geri yanaşma, dar geçit ve ustalık parkurları.
- Aracın tamamını yeşil park kutusunun içinde, kutunun uzun kenarına paralel olacak şekilde durdur. Yaklaşık bir saniye hareketsiz kalınca park doğrulanır. Yedinci parkura geri viteste girilir.
- Her parkurda 5 sağlamlık puanı vardır. Duba veya sınır teması hasar verebilir. 5 puanla bitirirsen 3 yıldız, 3–4 ile 2 yıldız, 1–2 ile 1 yıldız kazanırsın. Sıfır sağlamlıkta deneme biter ve 15 teselli kredisi verilir.
- Başarılı park ödülü: **55 + 30 × yıldız + 12 × (parkur numarası − 1)** kredi. Tekrar sürüşten de kredi kazanılır; en iyi süre ve en yüksek yıldız ayrı takip edilir.
- **Volt RS** başlangıç aracıdır. **Nova XR**, 450 krediye satın alınır; daha kısa, daha çevik ve farklı fren/ivmelenme değerlerine sahiptir.

## Kontroller

| Kontrol   | İşlev                          |
| --------- | ------------------------------ |
| W / ↑     | İleri gaz; geri giderken fren  |
| S / ↓     | Fren, ardından geri vites      |
| A-D / ← → | Hareket hâlinde direksiyon     |
| Boşluk    | El freni                       |
| C         | Takip / geniş parkur kamerası  |
| R         | Geçerli parkuru yeniden başlat |
| Esc / P   | Duraklat (Esc ile devam)       |
| Enter     | Ana menüden sürüşe başla       |

Dokunmatik cihazlarda direksiyonla pedallara aynı anda basılabilir. Sekmeden ayrılmak oyunu duraklatır. Efekt ve müzik ayarları bağımsızdır; ses yalnızca kullanıcı etkileşiminden sonra başlar.

## Kayıt ve uyumluluk

Yıldızlar, en iyi süreler, kredi bakiyesi, araçlar ve tercihler tarayıcının `localStorage` alanında tutulur (`parkshift.career.v1`). Yerel dosya kayıtları tarayıcıya/dosya konumuna bağlıdır. Özel gezinmede kayıt kapanınca silinebilir. Depolama engelliyse oyun oturum belleğiyle devam eder ve alt satırda bunu belirtir. **Ayarlar → Kariyer kaydını sıfırla** ayrı onay ister.

3B görüntüleme için Three.js ve WebGL 2 kullanılır. WebGL bulunamazsa aynı fizik, parkurlar ve ekonomiyle Canvas 2D kuşbakışı görünüm açılır. Tüm yazı tipleri, görseller ve kod tek HTML'e gömülüdür. Sesler Web Audio ile sentezlenir.

## Kaynak projeyi derle

Node.js 20+ ile, bu dizinde:

```sh
npm install
npm test
npm run build
```

`PARKSHIFT.html` oluşturulur. Yerel önizleme örneği: `python sunucu.py` (ardından `http://127.0.0.1:5173`).

### Kaynak düzeni

- `src/course.js`: araç verileri, parkur yayları/doğruları, miniharitalar, kayıt doğrulama.
- `src/drive.js`: sabit zaman adımlı bisiklet modeli, yönlendirme, çarpışma ve park doğrulama.
- `src/model.js`: prosedürel 3B araç gövdesi ve tekerlekler.
- `src/scenery.js`: asfalt çizimi, endüstriyel çevre, 3B ve 2B kameralar.
- `src/sound.js`: motor, çarpışma, ödül sesleri ve isteğe bağlı radyo.
- `src/app.js`, `src/icons.js`, `src/style.css`: Türkçe menüler, HUD, klavye/dokunmatik giriş ve oyun akışı.
- `tests/physics.mjs`: sürüş, park, hasar, ödül, ilerleme ve kayıt kontrolleri.

## Varlıklar

Menüdeki iki otomobil görseli bu oyun için yapay zekâyla üretilmiştir. Oynanabilir araçlar ve sahneler kodla oluşturulmuştur. Three.js MIT lisanslıdır. Barlow Condensed, Manrope ve IBM Plex Mono yazı tipleri SIL Open Font License ile kullanılmıştır; lisanslar `assets/licenses/` içindedir.

Referans: [Parking Perfect! — Erkan Yaprak](https://erkanyaprak.itch.io/parking-perfect) · [Oynanış videosu](https://youtu.be/WfJcOrbDuKw).
