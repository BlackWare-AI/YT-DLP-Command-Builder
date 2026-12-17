### Türkçe
- Farklı etiketli Link Notları grupları arasına otomatik eklenen boş satır kaldırıldı.
- Grup içindeki bağlantı aralıkları ve Reels/Stories arasındaki bölüm boşluğu korundu.
- Grup ayraçlarının uçları ovalleştirildi.
- Sürüm 1.3.2 / versionCode 36.

### English
- Removed the automatically inserted blank row between differently tagged Link Notes groups.
- Preserved spacing within each group and the section gap between Reels and Stories.
- Rounded the ends of tag-group divider lines.
- Version 1.3.2 / versionCode 36.

---

### Türkçe
- Link Notları ilk bağlantısının üst boşluğu 8 px'e düşürüldü; gereksiz üst alan kaldırıldı ve boşluk bağlantı-ayraç aralığıyla dengelendi.
- Overlay kaydırması artık her etiket/ayraç için ayrı transform güncellemek yerine tek katman üzerinden yapılıyor.
- Etiket ve ayraç DOM düğümleri DocumentFragment ile tek seferde ekleniyor.
- Günlük not arşivinin normalize/sıralama sonucu, kaynak dizi değişmediği sürece yeniden kullanılıyor. Arşiv satırları da tek DOM parçasıyla ekleniyor.
- Mevcut geçiş/blur animasyonları, renkler, yazı tipleri, etiket stilleri, ayraç çizimi ve veri biçimi korunmuştur. Hiçbir arşiv kaydı silinmez.
- Önceki doğrusal Link Notları işleme, Set tabanlı URL tekilleştirme, doğrusal ölçüm birleştirme ve toplu bağlantı listesi çizimi korundu.
- Sürüm 1.3.1 / versionCode 34.

### English
- Reduced the top inset before the first Link Notes entry to 8 px, removing the excess whitespace and balancing it with the link-to-divider spacing.
- Scrolling now moves the whole overlay layer instead of updating every tag/divider transform separately.
- Tag and divider nodes are inserted together using a DocumentFragment.
- Normalized/sorted daily archive records are reused until the source array changes; archive rows are also inserted as one fragment.
- Existing transitions/blur animations, colors, typography, tag styling, divider drawing and storage format remain unchanged. No archive entries are deleted.
- Retained linear Link Notes processing, Set-based URL deduplication, linear measurement merging and batched link-list rendering.
- Version 1.3.1 / versionCode 34.
