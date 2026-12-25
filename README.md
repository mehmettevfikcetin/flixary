# Flixary

Film ve dizi günlüğü: ne izledin, nerede kaldın, sırada ne var. Canlı sürüm: [flixary.vercel.app](https://flixary.vercel.app)

[English summary](#english)

## Neler yapar?

- **Arşiv:** Filmleri ve dizileri beş durumla kaydeder; puan, tarih, not ve favori ekler.
- **Bölüm takibi:** Sezon sezon bölüm işaretler, sıradaki bölümü ana sayfada gösterir.
- **Takvim:** Arşivindeki dizilerin yeni bölümlerini ve beklediğin filmlerin vizyon tarihlerini sıralar.
- **Ne izlesem?:** İzleyeceklerinden, yeni yapımlardan ya da bir arkadaşınla ortak listenizden rulet çevirerek seçim yapar.
- **Puanlar:** TMDB ve IMDb puanlarını yan yana, dizilerde bölüm bölüm puan haritasını gösterir.
- **Keşif:** Platform, tür, yıl, puan ve dile göre süzer. Filtreler adres çubuğunda durur, bağlantı olarak paylaşılabilir.
- **Nerede izlenir:** Yapımın Türkiye'de hangi platformda olduğunu gösterir (JustWatch verisi).
- **Topluluk:** Akış, yanıtlar, beğeniler, haftanın sorusu, takipçiye yapım önerme ve bildirimler. Listeler paylaşılır ve kopyalanır; iki kişinin zevk uyumu hesaplanır.
- **Profil:** Renk, GIF ya da afiş duvarı kapak, hareketli efektler, avatar çerçeveleri, vitrin ve arşivden hesaplanan rozetler.
- **İstatistik ve yıl özeti:** İzleme dökümünü çıkarır, yılı sahne sahne anlatır ve paylaşılabilir bir kart üretir.
- **Gizlilik:** Arşiv tamamen gizlenebilir. Notlar, tek tek herkese açılmadıkça yalnızca sahibine görünür. Veriler CSV ve JSON olarak indirilir.

Telefona uygulama olarak yüklenebilir. Koyu ve açık tema vardır.

## Kurulum

Node.js 20.19 ya da üstü gerekir.

```bash
git clone https://github.com/mehmettevfikcetin/flixary.git
cd flixary
npm install
```

Kök klasörde `.env` dosyası oluştur:

```env
VITE_TMDB_API_KEY=
VITE_FIREBASE_API_KEY=
VITE_FIREBASE_AUTH_DOMAIN=
VITE_FIREBASE_PROJECT_ID=
VITE_FIREBASE_STORAGE_BUCKET=
VITE_FIREBASE_MESSAGING_SENDER_ID=
VITE_FIREBASE_APP_ID=
```

IMDb puanları için Vercel'de `OMDB_API_KEY` ortam değişkeni tanımlanır ([omdbapi.com](https://www.omdbapi.com/apikey.aspx)); tanımlı değilse puan yerine IMDb bağlantısı görünür. Bu anahtar yalnızca sunucudaki `api/imdb.js` işlevinde kullanılır.

TMDB anahtarı [TMDB ayarlarından](https://www.themoviedb.org/settings/api), diğerleri Firebase konsolundaki proje ayarlarından alınır.

| Komut | Ne yapar |
| --- | --- |
| `npm run dev` | `.env` dosyasındaki Firebase projesiyle çalışır |
| `npm run emulators` | Yerel Firebase'i başlatır (Java 11 ya da üstü gerekir) |
| `npm run seed` | Yerel Firebase'i deneme verisiyle doldurur |
| `npm run dev:test` | Siteyi yerel Firebase ile açar, canlı veriye dokunmaz |
| `npm test` | Birim testleri |
| `npm run test:rules` | Firestore güvenlik kuralı testleri |
| `npm run lint` | Kod denetimi |
| `npm run build` | Yayın derlemesi |

## Yapı

```
firestore.rules     Veritabanı erişim kuralları
api                 Sunucuda çalışan işlev (IMDb puanı)
src/lib             Arayüzden bağımsız mantık, TMDB ve Firestore erişimi
src/state           Oturum, arşiv ve ortak pencereler
src/components      Ortak parçalar
src/pages           Sayfalar
src/styles          Renk, yazı ve yerleşim
tests               Birim ve güvenlik kuralı testleri
```

React 19, Vite 7, React Router 7, Firebase 13 (Authentication, Firestore) ve TMDB API v3 kullanır. `main` dalına gönderilen kod Vercel'de yayınlanır. `firestore.rules` dosyası kendiliğinden yayınlanmaz; Firebase konsolundan ya da `firebase deploy --only firestore:rules` ile ayrıca yayınlanır.

## English

Flixary is a film and TV diary with a Turkish interface: track status, episodes, ratings and dates, see upcoming episodes in a calendar, find where a title streams in Türkiye, build shareable lists and compare taste with friends. Built with React, Vite, Firebase and the TMDB API. Setup is the same as above: `npm install`, fill in `.env`, then `npm run dev`. Use `npm run emulators`, `npm run seed` and `npm run dev:test` to work against a local Firebase.

## Lisans ve kaynaklar

[MIT](LICENSE). Geliştiren: [Mehmet Tevfik Çetin](https://github.com/mehmettevfikcetin).

Film ve dizi bilgileri [TMDB](https://www.themoviedb.org/)'den, IMDb puanları [OMDb](https://www.omdbapi.com/)'den, platform bilgileri [JustWatch](https://www.justwatch.com/)'tan gelir. Bu ürün TMDB API'sini kullanır ancak TMDB tarafından onaylanmamış ya da sertifikalandırılmamıştır.
