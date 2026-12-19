# 🌌 Kaos Evreni Keşif Simülasyonu (3. Evren Protokolü)

1. şahıs kokpit bakış açısına (POV) sahip, göreli ışık hızı sıçramaları, otomatik gezegen çarpışma fiziği, Kepler yörünge koruması ve zamanlanmış meteor saldırısı finali içeren etkileşimli uzay keşif simülasyonu.

---

## 🚀 Öne Çıkan Özellikler

* **Relativistik Işık Hızı Sıçraması (`Y` Tuşu):** Basılı tutulduğunda uzay-zaman büzülmesi, Doppler mavi/kırmızı kayması ve ışık huzmesi efektleriyle evrenler arası geçiş sağlar.
* **Temiz Kokpit & Minimal HUD:** Görüş alanının %90'ını açık tutan panoramik kokpit yapısı; üst ortada tek satırlık neon kırmızı uyarı şeridi ve sağ üstte tek açılır telemetri menüsü.
* **Otomatik Sinematik Gezegen Çarpışması:** 3. Kaos Evreni'ne girildiğinde kullanıcı müdahalesi beklemeden hızlandırılmış zaman akışıyla (`00:00:00 → 08:00:00`) büyük lav gezegeni **Terra-Infernus** ile **Pyroxis** çarpışır; büyük gövdeden kopan kütle **Pyroluna** uydusunu oluştururken merkezde **Pyro-Terra** şekillenir.
* **Sabit Yörünge Mekaniği:** Genç yıldız **Ignis-Alpha** etrafında dönen tüm volkanik gezegenler, yıldızdan olan uzaklıklarını (AU) koruyarak yörüngelerinde kararlı biçimde döner.
* **Zamanlanmış Gerçekçi Meteor Finali:** 3. evrendeki keşif süresi tamamlandığında sistem kütleçekimsel kararsızlığa girer; yüksek hızlı göktaşı sürüsü kokpite yönelir ve çarpma anında **"SİMÜLASYON BİTTİ"** ekranıyla simülasyon sonlanır.

---

## 🪐 3. Kaos Evreni Gök Cisimleri (Ignis-Alpha Sistemi)

| Gök Cismi | Türü | Yörünge / Konum | Karakteristik Özellik |
| :--- | :--- | :--- | :--- |
| **Ignis-Alpha** | Genç Yıldız | Sistem Merkezi (Uzak) | Aydınlık bulutsu atmosferini besleyen parlak enerji kaynağı |
| **Ignis-Minor** | Volkanik Gezegen | 0.3 AU (En İç Yörünge) | Yüzeyinden taç alevleri fışkıran en hızlı ve sıcak gezegen |
| **Vulkora** | Volkanik Gezegen | 0.6 AU (İç Yörünge) | Sürekli lav püskürten aktif yanardağ kabuğu |
| **Pyro-Terra** | Ana Lav Gezegeni | 1.1 AU (Ana Yörünge) | Çarpışma ve birleşme sonucu oluşan merkezi gezegen |
| **Pyroluna** | Doğal Uydu | Pyro-Terra Yörüngesi | Çarpışma anında Terra-Infernus'tan koparak yörüngeye oturan uydu |
| **Fulgur-IX** | Plazma Gezegeni | 1.8 AU (Orta-Dış) | Kabuk çatlaklarında mavi elektrik/plazma akımları barındırır |
| **Cineris** | Kül Gezegeni | 2.6 AU (Dış Yörünge) | Yoğun koyu kül sütunları ve duman bulutlarıyla çevrili |
| **Caldera-1 / 2 & Solfatara** | Küçük Lav Küreleri | 3.5+ AU (Dış Kuşak) | Enkaz ve asteroit kuşağı sınırındaki uzak volkanik cisimler |

---

## 🎮 Kontroller & Akış

* **İtki & Manevra:** Yörünge kuyularına giriş ve aktif itkiyle kütleçekiminden serbest ayrılma.
* **`Y` Tuşu (Basılı Tutma):** Işık hızı sıçramasını başlatır ve kaos evrenine geçiş yapar.
* **Sağ Üst Menü:** Hedef seçimi, yörünge yarıçapı (AU) takibi ve sistem taraması.

---

## 🛠️ Kurulum

```bash
git clone [https://github.com/kullanici-adi/kaos-evreni-simulasyonu.git](https://github.com/kullanici-adi/kaos-evreni-simulasyonu.git)
cd kaos-evreni-simulasyonu
npm install
npm run dev
