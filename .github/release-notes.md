### Türkçe
- Link Notları yazımında her tuşta tam metin normalizasyonu çalıştırılması kaldırıldı. Otomatik sıralama yalnızca gerekli Reel/Stories sıralaması için yapısal değişiklikte; biçim etiketi gruplaması ise yapıştırma veya editörden çıkışta yapılır; doğal yazma, IME ve seçim davranışı korunur.
- Görsel etiket/ayraç katmanının yeniden ölçümü, yazma sırasında daha az kesinti oluşturması için 420 ms boşta kalma süresine alındı.
- Etiket grupları arasındaki geçici 3 px görsel ayraç boşluğu artık noktalı çizginin tamamını kapatmaz; ayraç ortasında 3 px'lik küçük bir kesinti bırakır. Grup silinince otomatik kaybolur ve not metnine karakter/satır eklemez.
- Nokta ayıracı 2.5 px yuvarlak işaretler ve 7 px merkez aralığıyla korunur. Kaydedilen not, panoya kopyalama ve Reel/Stories bölümü değişmez.
- Sürüm 1.3.6 / versionCode 41.

### English
- Removed full-note normalization from every keystroke in Link Notes. Automatic ordering now runs only for necessary Reel/Stories ordering at structural boundaries; format-tag grouping runs on paste or when leaving the editor; native typing, IME and selection behavior remain intact.
- Delayed visual tag/divider remeasurement until 420 ms of idle time to reduce interruptions while typing.
- The temporary 3 px visual gap between tagged groups no longer masks the entire dotted divider; it leaves a small 3 px break at the divider center. It disappears automatically when the group is removed and never inserts characters or rows into note text.
- Divider dots remain 2.5 px round marks with 7 px center-to-center spacing. Saved notes, clipboard output and the Reel/Stories section divider remain unchanged.
- Version 1.3.6 / versionCode 41.
