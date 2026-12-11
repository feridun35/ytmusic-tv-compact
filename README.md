# YouTube Music TV Kompakt

YouTube Music web arayüzünü TV veya ikinci ekrandaki dar / yarım ekran Chrome pencereleri için okunaklı ve dengeli hâle getiren hafif bir Chrome eklentisi (Manifest V3).

## Ne yapar?

- **Otomatik devreye girme:** Pencere genişliği `≤ 960 px` olduğunda otomatik çalışır; tam ekrana alınca orijinal YouTube Music'e döner.
- **Kompakt çalma ekranı:** Üstte küçük kapak (veya 16:9 video) + büyük okunaklı şarkı adı/sanatçı ve Şarkı/Video seçici; altta bağımsız kayan tam genişlikte **Sıradaki / Şarkı Sözleri / Yorumlar / Benzer** alanı.
- **Dengeli alt oynatma çubuğu:** Solda hoparlör + ses çubuğu + tekrarla + karıştır, ortada büyük yuvarlak Oynat/Durdur + Önceki/Sonraki, sağda beğen/beğenme + menü; uçtan uca sürüklenebilir ilerleme çubuğu.
- **Dar pencere koruması:** 615 px altında YouTube Music'in açtığı mobil kırılımı bastırır; ~480–960 px arası her genişlikte tutarlı ölçeklenir.
- **Ana sayfa:** Kartlar küçültülüp yazılar büyütülür, yatay kaydırma çubukları gizlenir.
- **Canlı ayarlar (Popup):** Eklenti ikonundan Mod (`Otomatik / Açık / Kapalı`), Yazı Boyutu, Kapak Boyutu ve Sol Menü (`Gizli / Dar / Normal`) sayfa yenilemeden değiştirilebilir.

## Kurulum

1. Bu repoyu indir veya klonla:
   ```bash
   git clone https://github.com/feridun35/ytmusic-tv-compact.git
   ```
2. Chrome'da `chrome://extensions` adresini aç.
3. Sağ üstten **Geliştirici modu**nu aç.
4. **Paketlenmemiş öğe yükle** düğmesine tıklayıp klasörü seç.
5. `https://music.youtube.com` sekmesini yenile (`F5`).

## Lisans

MIT
