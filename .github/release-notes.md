### Türkçe
- Link Notları alanının üst iç boşluğu bir satır yüksekliği artırıldı; ilk bağlantı artık ayraçtan sonraki bağlantıyla aynı görsel aralığa sahip.
- Önceki performans iyileştirmeleri korundu: büyük not gruplarında doğrusal işleme, yinelenen bağlantıların Set ile ayıklanması, ölçüm listelerinin doğrusal birleştirilmesi ve toplu DOM ekleme.
- Web arayüzü ve medya testindeki çift kopyalama etiketi seçicisi düzeltildi.
- Gradle bağımlılıklarında Google Maven Central yansısı önceliklendirildi; ana dal CI ve Release derlemeleri aynı anda Maven indirmeyecek şekilde sıralandı.
- Sürüm 1.3.0 / versionCode 33.

### English
- Added one line-height of top padding to Link Notes so the first link has the same visual breathing room as a link below a divider.
- Retained the previous performance work: linear processing for large note groups, Set-based URL deduplication, linear merging of measurements, and batched DOM insertion.
- Fixed the Web UI/media test selector for duplicate copy tags.
- Prioritized Google's Maven Central mirror and serialized main-branch CI and Release builds to avoid concurrent Maven dependency bursts.
- Version 1.3.0 / versionCode 33.
