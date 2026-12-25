import { usePageTitle } from '../lib/usePage';

const Terms = () => {
  usePageTitle('Kullanım ve gizlilik');
  return (
    <div className="page prose">
      <h1>Kullanım ve gizlilik</h1>
      <p>Flixary, izlediğin film ve dizileri kaydetmen için hazırlanmış ücretsiz bir uygulamadır. Uygulama içinde film ya da dizi yayınlanmaz.</p>
      <h2>Hangi bilgiler kaydedilir?</h2>
      <p>Google ile giriş yaptığında adın, e-posta adresin ve profil fotoğrafın Firebase Authentication tarafından hesabını tanımak için tutulur. E-posta adresin başka kullanıcılara gösterilmez.</p>
      <p>Eklediğin yapımlar, puanların, tarihlerin, bölüm ilerlemen, notların, listelerin, takip ettiğin kişiler, gönderilerin, yanıtların, beğenilerin ve bildirimlerin Google Cloud Firestore veritabanında saklanır.</p>
      <h2>Kim neyi görür?</h2>
      <p>Profil bilgilerin ve takip ilişkilerin herkese açıktır. Arşivin ve özel listelerin varsayılan olarak herkese açıktır; Ayarlar sayfasındaki gizlilik seçeneğiyle yalnızca kendine açabilirsin. Notların, sen tek tek herkese açmadıkça yalnızca sana görünür.</p>
      <p>Topluluktaki gönderiler, yanıtlar ve beğeniler herkese açıktır; istediğin zaman silebilirsin. Profilin açıksa bitirdiğin, başladığın ve puanladığın yapımlar akışta kısa bir satır olarak görünür; bunu Ayarlar sayfasından kapatabilirsin. Bildirimlerini yalnızca sen görürsün.</p>
      <h2>Verilerini alma ve silme</h2>
      <p>Bütün verini Ayarlar sayfasından indirebilir, yapımları ve listeleri istediğin an silebilirsin. Hesabının tamamen silinmesini istersen <a href="https://github.com/mehmettevfikcetin/flixary/issues" target="_blank" rel="noreferrer">GitHub üzerinden</a> yazabilirsin; oradaki yazışmalar herkese açıktır, kişisel bilgi ekleme.</p>
      <h2>Kullanılan kaynaklar</h2>
      <p>Film ve dizi bilgileri TMDB’den, platform bilgileri JustWatch’tan gelir. IMDb puanları OMDb üzerinden alınır. Profil görsellerinde kullanılan GIF’ler Giphy, Tenor ve Imgur’dan yüklenir; bu siteler IP adresini görebilir. Fragmanlar YouTube’da barındırılır ve yalnızca oynat düğmesine bastığında yüklenir. Bu ürün TMDB API’sini kullanır ancak TMDB tarafından onaylanmamış ya da sertifikalandırılmamıştır.</p>
      <h2>Beklentimiz</h2>
      <p>Başkasının adını taklit etme, profiline, gönderilerine ve yanıtlarına hakaret, spam ya da yasa dışı içerik yazma, spoiler’ı işaretle. Uymayan içerikler kaldırılır; gördüğün gönderiyi menüsünden bildirebilirsin. Bilgilerin doğruluğu ve hizmetin kesintisizliği için garanti verilmez.</p>
    </div>
  );
};

export default Terms;
