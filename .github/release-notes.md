### Türkçe
- Ek Komutlar, Komut Zinciri kopyalanırken yalnızca en son komutun sonuna bir kez eklenir; zincirdeki komutlara ayrı ayrı eklenmez. Normal panoya kopyalama davranışı korunur.
- Android 10+ · 1.7.3 · versionCode 55.

- Taslak verileri ile geçmiş/günlük arşivi ayrıştırıldı; kayıt kurtarma ve eski kayıtlarla uyumluluk iyileştirildi.
- İşlem geçmişi 50 kayıtlık sayfalar halinde yüklenir; kapalı komut önizlemesi gereksiz yere yeniden çizilmez.
- Link Notları yapıştırma temizliği ve etiket analizi iyileştirildi; Measure ayraçları SVG yerine CSS ile çizilir.
- Frame JPG ve SClip dosya numaraları komut başına indekslenir; SClip SHA-256 sonuçları komut süresince önbelleğe alınır.
- Medya boyut/yön bilgisi tek FFprobe sorgusuyla alınır; indirilen APK'nin SHA-256 özeti indirme sırasında hesaplanır.
- Yedek içe aktarmada kabuk komutları varsayılan olarak geri yüklenmez; kullanıcı ayrı bir onay verirse içe aktarılır.
- Yedek sürüm bilgisi uygulama sürümünden üretilir; Android yedek içe aktarma istek kodu güncelleyiciden ayrıldı.
- Story kısayolu `kullanıcıadı/sayılar` biçimini de doğrudan Story bağlantısına dönüştürür; Link Notları önizlemesi yalnızca görsel kısaltma uygular.
- Story ve Reel bağlantıları Link Notları'nda kısaltılmış olarak gösterilir; aynı kategoridekiler ` · ` ile birleştirilir ve alan genişliğine göre satır kaydırır.
- Komut Oluşturucu kartı yeniden adlandırıldı; bağlantı giriş alanlarının yazı boyutu 15px olarak eşitlendi.
- Türkçe bağlantı alanı küçültüldü; Yapıştır düğmesi alt placeholder örneklerinin sağına taşındı.
- Android 10+ · 1.7.1 · versionCode 54.

### English
- Extra Commands are appended once after the final command when copying a Command Chain; they are not duplicated in individual chain entries. Normal clipboard copying remains unchanged.
- Android 10+ · 1.7.3 · versionCode 55.

- Separated draft state from history/archive data, improving recovery and compatibility with existing records.
- History loads in pages of 50; closed command previews avoid unnecessary rerendering.
- Improved Link Notes paste cleanup and tag analysis; Measure dividers now use CSS instead of SVG nodes.
- Frame JPG and SClip filename numbers are indexed per command; SClip SHA-256 results are cached for the command lifetime.
- Media dimensions/orientation use one FFprobe query; downloaded APK bytes are hashed while streaming.
- Shell commands in imported backups are excluded by default and require separate user approval.
- Backup version metadata is generated from the app version; Android backup import uses a request code separate from updater permissions.
- The `username/numbers` shortcut is normalized to a canonical Story URL in command input; Link Notes previews remain visual-only.
- Story and Reel routes use compact Link Notes previews; adjacent same-category links join with ` · ` and wrap to available width.
- The command-builder card was renamed; link input text is now consistently 15px.
- The Turkish link field was compacted; the Paste button moved beside the lower placeholder examples.
- Android 10+ · 1.7.1 · versionCode 54.
