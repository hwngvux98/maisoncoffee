# Phân tích website buicoffeesupply.com: bài học cho Maison Coffee

> Khảo sát ngày 11/12/2026, tổng cộng 25 trang: trang chủ, cửa hàng, 4 trang sản phẩm, bảng giá sỉ, nhân xanh, xuất khẩu (EN), xưởng rang, chứng nhận, về Bui, công cụ, hướng dẫn pha, tin tức, 2 bài blog, nhà phân phối, workshop, bảo dưỡng máy, chính sách khách sỉ, tra cứu đơn, liên hệ và sitemap.
> Tài liệu chỉ dùng để học cách làm. **Không sao chép** câu chữ, hình ảnh, tên bộ sưu tập hay nhận diện của Bui.

---

## 1. Tóm tắt

Bui Coffee Supply là nhà rang tại TP.HCM, có nông trại riêng ở Nam Ban, Lâm Đồng. Website của họ **phục vụ B2B trước, B2C sau**. Mọi trang đều dẫn người đọc tới một trong ba hành động:

1. Mua túi 250g. Trang bán lẻ có COD và miễn phí ship từ 300k.
2. **Gửi yêu cầu báo giá sỉ hoặc xin mẫu 250g.** Họ hứa: "Sales gọi lại trong 2 giờ làm việc".
3. Chat qua Zalo.

Ba điểm mạnh nhất của họ:

| # | Điểm mạnh | Cách họ thể hiện |
|---|---|---|
| 1 | **Niềm tin bằng con số và chứng từ** | Điểm cupping của từng lô (VSC 2024–2026, CQI Q 85.42), số chứng nhận ISO 22000/HACCP/FDA/GACC, "600+ quán", "12+ quốc gia", độ cao 1.080m. |
| 2 | **Công cụ tương tác giữ chân và thu lead** | Quiz chọn hạt, máy tính giá vốn mỗi ly (kết quả gửi về Sales), mô phỏng chiết xuất, bảng cỡ xay. |
| 3 | **Phễu B2B rõ ràng** | Bảng giá sỉ công khai (VND/kg, từ 10kg), chính sách khách sỉ bằng văn bản, form báo giá phân loại theo nhu cầu, bản đồ nhà phân phối, trang xuất khẩu tiếng Anh có quy trình OEM 6 bước. |

**Maison đã có sẵn ba thứ Bui không có:**

- Website 3 ngôn ngữ (EN/VI/ZH).
- Câu chuyện vùng trồng Arabica Sơn La với nông hộ Thái, H'Mông và Kinh.
- **Một ERP có lô, QC và truy xuất nguồn gốc thật.**

Hướng đi đề xuất: Bui khoe *ảnh* chứng nhận, còn Maison có thể khoe *dữ liệu sống* của từng lô qua mã QR trên bao bì. Đây là lợi thế khó bị sao chép.

---

## 2. Phân tích tính năng (features)

### 2.1 Bảng đối chiếu Bui và Maison hiện tại

Ký hiệu: ✅ đã có · ⚠️ có một phần · ❌ chưa có

| Tính năng của Bui | Mô tả ngắn | Maison hiện tại | Đánh giá cho Maison |
|---|---|---|---|
| Shop lẻ, lọc theo cách pha | Tag "Gu Phin / Coldbrew / Pour over / Espresso" trên từng sản phẩm | ⚠️ Có shop 5 SKU, không có bộ lọc | Thêm tag cách pha khi có từ 2 dòng hạt trở lên |
| Chọn cỡ xay khi đặt | Chọn nguyên hạt, phin, pour over, espresso hoặc coldbrew | ❌ | **Nên làm.** Truyền lựa chọn vào ghi chú đơn trong ERP để xưởng xay đúng |
| Công thức pha theo sản phẩm | Ví dụ: 18g ra 36g, 25–30 giây, 92°C | ✅ Có `brewGuides` | Giữ nguyên, thêm **Phin** |
| Thông số sản phẩm | Vùng trồng, sơ chế, độ cao, mức rang, điểm cupping | ⚠️ Có farm, region, altitude, process, roast | Thêm **điểm cupping, niên vụ, ngày rang của lô đang bán** (lấy từ ERP) |
| Hướng dẫn pha tại nhà | 4 cách pha, so sánh cỡ xay bằng hình ảnh quen thuộc ("như đường cát") | ⚠️ Có 8 phương pháp, **chưa có Phin** | Thêm Phin và bảng so sánh cỡ xay |
| Quiz "Tìm hạt hợp gu" | 4 câu hỏi, gợi ý hạt và kiểu xay | ❌ | Với ít SKU, chuyển thành quiz **chọn định dạng** (hạt, drip, cỡ túi) hoặc quiz cho quán |
| Máy tính giá vốn mỗi ly | Nhập giá, gram mỗi ly, số ly mỗi ngày → giá vốn và lợi nhuận, gửi kết quả cho Sales | ❌ | **Nên làm.** Đây là công cụ thu lead B2B tốt nhất |
| Mô phỏng chiết xuất | Chọn hạt, mức rang, dụng cụ → tỉ lệ, nhiệt độ, thời gian | ❌ | Ưu tiên thấp |
| Bảng giá sỉ công khai | Theo bộ sưu tập, VND/kg, từ 10kg, chưa VAT, có flip-book catalog | ❌ | **Nên làm** bằng bảng HTML lấy từ bảng giá trong ERP (không dùng flip-book) |
| Bậc giá theo khối lượng | Từ 5kg; bậc 10/20/40kg; miễn ship từ 20kg | ❌ | Lấy từ chính sách giá sỉ của ERP |
| Gửi mẫu 250g | Ô tích "Tôi muốn nhận mẫu" trong form | ⚠️ | Thêm vào WholesaleForm và ExportInquiryForm |
| Form báo giá phân loại | Loại nhu cầu, loại hình kinh doanh, kg/tháng, cam kết thời gian gọi lại | ⚠️ Có WholesaleForm và ExportInquiryForm | Chuẩn hoá trường dữ liệu và **đẩy thẳng vào ERP thành lead hoặc khách hàng** |
| Chính sách khách sỉ | Giá, giao hàng, thanh toán 1 ngày, đổi trả 24 giờ, khiếu nại 5 ngày, giám định độc lập | ❌ | **Nên làm.** Giúp Sales trả lời nhanh và giảm tranh chấp |
| Bộ trang chính sách | Bảo mật, giao nhận, đổi trả, thanh toán, kiểm hàng, hoàn tiền | ❌ | **Bắt buộc** cho website TMĐT tại Việt Nam (thông báo Bộ Công Thương, NĐ 52/2013 sửa đổi bởi NĐ 85/2021) |
| Tra cứu đơn hàng | Nhập mã đơn và số điện thoại | ❌ | **Làm nhanh được** vì ERP đã có đơn hàng |
| Bản đồ nhà phân phối | Theo miền và khu vực, có ảnh cửa hàng, số điện thoại, nút "Chỉ đường" | ❌ | Làm khi có từ 3 điểm bán trở lên; lấy danh sách khách có cờ "điểm bán" trong ERP |
| Trang chứng nhận | Số chứng nhận, QC 3 lớp, giải thưởng, điểm theo lô | ⚠️ Export page có nhắc COA | **Nên làm** trang "Chất lượng" lấy số liệu QC thật từ ERP |
| Xuất khẩu / OEM (EN) | Quy trình 6 bước, case study đối tác, Incoterms, hạn dùng bao bì 18–24 tháng | ✅ Có /export 3 ngôn ngữ | Bổ sung **quy trình theo bước, case study, Incoterms, mẫu COA** |
| Trang nhân xanh | Lô theo mùa, bao 60kg, form báo giá | ❌ | Chỉ làm nếu Maison bán nhân xanh |
| Workshop và sự kiện | Gallery theo năm, chuỗi sự kiện New Crop ở 4 thành phố | ⚠️ Có ảnh hội chợ trong `public/assets/coffee-expo` | **Dễ làm**: trang "Sự kiện và hội chợ" từ ảnh có sẵn |
| Tin tức / blog | 4 chuyên mục, có phân trang, schema Article | ❌ | **Nên làm** cho SEO (xem 3.3) |
| Dịch vụ bảo dưỡng máy | Bảng so sánh với thợ sửa máy, form đặt lịch | ❌ | Không ưu tiên, trừ khi Maison có năng lực này |
| Kênh liên hệ nổi | Zalo, điện thoại | ✅ ContactWidget có Zalo, WhatsApp, WeChat, Instagram | Tốt hơn Bui với khách quốc tế |
| Đa ngôn ngữ | VI, cộng một trang EN cho export | ✅ EN/VI/ZH toàn site, có hreflang | **Lợi thế của Maison** |
| Tracking | Facebook Pixel, gtag, TikTok | ? | Thêm GA4 và Meta Pixel; đo sự kiện submit form và add-to-cart |

### 2.2 Những tính năng đáng học nhất, giải thích kỹ

**a) Máy tính giá vốn mỗi ly**
- Chủ quán nhập: giá hạt (VND/kg), số gram mỗi shot, số ly mỗi ngày, giá bán.
- Công cụ trả về: giá vốn cà phê mỗi ly, lợi nhuận gộp mỗi tháng, và so sánh với hạt rẻ hơn.
- Cuối trang có nút "Gửi kết quả cho Sales". Lead nhận được đã kèm sẵn số kg mỗi tháng.
- Với Maison: dùng giá sỉ thật của Maison làm mặc định, và tạo lead trong ERP gắn nhãn `calc`.

**b) Tách rõ đường đi B2B và B2C ngay từ hero**
- Bui đặt 2 nút: "Mua cà phê" và "Giải pháp cho quán".
- Maison hiện có Shop và Wholesale. Nên đặt tên nút theo đúng đối tượng ("Cho quán và nhà rang", "Cho nhà nhập khẩu"), để mỗi nhóm khách tự chọn đúng đường.

**c) Cam kết thời gian phản hồi trên mọi form**
- "Sales liên hệ trong 2 giờ làm việc" giảm do dự rất mạnh.
- Maison chỉ nên hứa khi ERP có cảnh báo lead quá hạn. Có thể đặt SLA trong phân hệ CRM ở giai đoạn sau.

**d) Chính sách khách sỉ viết thành văn bản**
- Thời hạn thanh toán, khung đổi trả, quy trình giám định đều rõ ràng. Sales gửi link thay cho giải thích lại mỗi lần.
- Maison có thể sinh nội dung trang từ cấu hình ERP: điều khoản thanh toán, MOQ, ngưỡng miễn ship.

**e) Quy trình OEM 6 bước trên trang xuất khẩu**
- Các bước: R&D khớp vị theo mẫu → khoá hồ sơ rang → nhãn riêng → xem sản xuất qua CCTV → QC lô và chứng từ → Incoterms FOB/DDP.
- Người mua quốc tế cần thấy quy trình trước khi gửi yêu cầu. Maison có ERP ghi nhận mẻ rang và QC, nên có thể mô tả quy trình bằng dữ liệu thật.

### 2.3 Điểm yếu của Bui để Maison tránh

- **Trang "Về Bui" còn placeholder** ("ẢNH: chân dung founder", "TIÊU ĐỀ: tên founder…"). Đây là lỗi mất uy tín ngay ở trang quan trọng nhất về niềm tin.
- **Catalog dạng flip-book 14 trang.** Nặng, khó đọc trên điện thoại, không SEO được và không cập nhật giá tự động.
- **Nhiều ảnh thiếu alt.** Trang chủ có 20/46 ảnh `alt=""`; trang cửa hàng 10/16; trang sản phẩm 13/22.
- Website chỉ tiếng Việt, ngoài một trang EN. Khách nước ngoài không có đường đi tiếp sau trang xuất khẩu.
- Có nhiều tuyên bố lớn ("99.97% decaf", "đầu tiên tại Việt Nam") mà không dẫn chứng từ hay đường link tới tài liệu kiểm chứng.
- WordPress, Elementor và rất nhiều plugin làm trang nặng. Maison chạy Next.js nên có lợi thế tốc độ; cần giữ lợi thế đó.

---

## 3. Phân tích nội dung (content)

### 3.1 Kiến trúc thông tin của Bui

```
Trang chủ
├─ Cửa hàng (B2C, 250g) ─ Sản phẩm (chọn cỡ xay, công thức, thông số, câu chuyện)
├─ Giải pháp cho quán
│   ├─ Cung cấp hạt rang mộc (bảng giá sỉ, catalog)
│   ├─ Nhân xanh
│   ├─ Bảo dưỡng máy
│   └─ Báo giá (form chung)
├─ Xuất khẩu (EN)
├─ Về Bui · Xưởng rang · Chứng nhận
├─ Công cụ · Hướng dẫn pha
├─ Tin tức (4 chuyên mục) · Workshop
├─ Nhà phân phối · Tra cứu đơn · Liên hệ
└─ Chính sách (8 trang)
```

### 3.2 Giọng văn và cách viết

- **Con số đứng trước tính từ.** Họ viết "1.080m", "600+ quán", "ủ yếm khí 180 giờ", "xay như đường cát", thay cho "chất lượng cao".
- **Tiêu đề ngắn, hình ảnh hoá.** Ví dụ: "Một hạt rang mộc. Bốn cách pha." và "Hai mươi lăm giây cho một lớp crema."
- **Mỗi đoạn kết bằng một hành động** (xin mẫu, xem bảng giá, chat Zalo).
- **Nói chuyện với chủ quán bằng bài toán kinh doanh.** Ví dụ: "Chọn hạt theo đúng bài toán kinh doanh", "giá vốn", "giữ vị ổn định cho quán".
- **Câu chuyện có nhân vật và nơi chốn cụ thể:** nông hộ, độ cao từng vùng, tên đối tác quốc tế.

### 3.3 Chiến lược blog / SEO của Bui

Họ có 4 chuyên mục, mỗi tháng 4–6 bài, tiêu đề chứa từ khoá:

| Chuyên mục | Ví dụ chủ đề | Tương đương cho Maison |
|---|---|---|
| Kiến thức chủ quán | Chọn hạt cho quán, giá vốn | "Arabica Sơn La cho quán specialty: giá vốn mỗi ly", "Chọn hạt honey cho cold brew" |
| Phương pháp pha | Công thức theo dụng cụ | Mở rộng 8 brewing guides; thêm Phin và Phin đá |
| Câu chuyện thương hiệu | Lên men, chọn lọc quả chín, kho bảo quản | "Sơ chế honey ở Mai Sơn", "Một mẻ rang được QC thế nào" (dùng ảnh và số liệu từ ERP) |
| Di sản cà phê Việt | Giải thưởng, sự kiện | "Cà phê Sơn La: từ cây chè đến Arabica", hành trình hội chợ (Cafe Show Hà Nội, CIIE Thượng Hải) |

**Gợi ý cho Maison:**
- Viết bài bằng MDX trong repo, xuất bản cả 3 ngôn ngữ, dùng schema `Article`.
- Mỗi bài trỏ link về 1 sản phẩm và 1 form.
- Nhịp đều đặn 2 bài mỗi tháng có giá trị hơn một đợt đăng 10 bài rồi bỏ.

### 3.4 Nội dung Maison nên bổ sung (theo mức độ ưu tiên)

1. **Trang Nguồn gốc / Vùng trồng Mai Sơn**
   - Bản đồ, độ cao, mùa vụ (lịch thu hoạch theo tháng).
   - Giống cây, quy trình honey từng bước.
   - Chân dung nông hộ, có tên và có sự đồng ý của họ.
2. **Trang Chất lượng**
   - Quy trình QC, khớp với các bước QC trong ERP: nhân xanh đầu vào → mẻ rang → thành phẩm.
   - Tiêu chí đạt / giữ lại / loại.
   - Mẫu COA và chứng nhận (nếu có).
   - Thống kê thật, ví dụ "x lô QC trong năm, y% đạt ngay lần đầu", tự động lấy từ ERP.
3. **Câu chuyện người sáng lập và đội ngũ.** Ảnh thật, tên thật. Tránh lặp lại lỗi placeholder của Bui.
4. **Chính sách:** bán lẻ (giao hàng, đổi trả, thanh toán, bảo mật) và khách sỉ. Footer thêm MST, địa chỉ và thông báo Bộ Công Thương.
5. **Bổ sung cho trang xuất khẩu:**
   - Quy trình theo bước.
   - Incoterms (EXW/FOB Hải Phòng/CIF).
   - MOQ và lead time.
   - Hạn dùng theo từng loại bao bì.
   - Case study đối tác (đặc biệt Trung Quốc, vì đã có bản ZH và đã dự CIIE).
6. **FAQ** cho cả B2C và B2B, có schema `FAQPage`.

---

## 4. Phân tích hình ảnh (visual)

### 4.1 Bui làm gì

| Hạng mục | Cách làm | Nhận xét |
|---|---|---|
| Hero | Video flycam nông trại, có poster webp 3 kích thước (540 mobile, 960, 1600) | Cảm xúc mạnh, tải nhanh nhờ poster |
| Định dạng | ~110 tham chiếu webp trên trang chủ, mỗi ảnh có 2–3 kích thước | Chuẩn về hiệu năng |
| Ảnh sản phẩm | Packshot PNG của túi 250g trên nền trơn, đồng bộ | Nhất quán, nhưng PNG nặng và thiếu ảnh lifestyle |
| Ảnh chứng nhận | Chụp/scan giấy chứng nhận, đặt trong carousel | Tăng niềm tin, dù số trên ảnh không đọc được bằng máy |
| Ảnh con người | Nông dân, QC, cupping, mẻ rang ra lò, cửa hàng nhà phân phối | Rất thật, không dùng ảnh stock |
| Nhận diện | Font Montserrat, mascot SVG trên timeline | Đơn giản; mascot tạo điểm nhớ |
| Gallery sự kiện | Ảnh theo năm, link album | Chứng minh cộng đồng |
| Lỗi | Thiếu alt, có placeholder ảnh founder, catalog dạng ảnh | Hại SEO và khả năng tiếp cận |

### 4.2 Hiện trạng ảnh của Maison

**Đang có trong `public/assets`:**
- Nông trại: `farm-harvest`, `farm-hillside`, `coffee-hill`, `coffee-fruit`, `Cherry_32_16`.
- Xưởng: `roaster`, `roaster-probat`, `roasted-bean`.
- Sản phẩm: túi hạt và hộp drip (VI/EN), ảnh lifestyle trên mật ong.
- 8 ảnh hướng dẫn pha.
- Khoảng 9 ảnh hội chợ.

**Còn thiếu:**
- Chân dung nông hộ.
- Quy trình honey (giàn phơi, độ ẩm).
- Khu QC / cupping.
- Ảnh đóng gói và dán nhãn lô (QR).
- Ảnh tại quán đối tác.
- Đội ngũ.
- Video ngắn.

### 4.3 Danh sách cần chụp (shot list) cho Maison

| # | Cảnh | Dùng ở đâu | Ghi chú |
|---|---|---|---|
| 1 | Flycam đồi cà phê Mai Sơn lúc sương sớm, 10–15 giây | Hero trang chủ (video + poster) | Khớp tagline "grown in the clouds" |
| 2 | Chân dung 3–5 nông hộ, cầm quả chín | Trang Nguồn gốc, About | Xin phép bằng văn bản; ghi tên và dân tộc nếu họ đồng ý |
| 3 | Giàn phơi honey, cận cảnh lớp nhầy, đo độ ẩm | Nguồn gốc, blog sơ chế | |
| 4 | Máy rang Probat lúc xả mẻ, màn hình đường cong rang | Trang Xưởng rang | |
| 5 | Cupping table, phiếu điểm, cân, máy đo độ ẩm | Trang Chất lượng | Dùng cùng quy trình QC trong ERP |
| 6 | Tem lô có QR trên túi, điện thoại quét ra trang truy xuất | Chất lượng, trang sản phẩm | Ảnh "chứng minh" cho tính năng truy xuất |
| 7 | Packshot đồng bộ toàn bộ SKU (nền be thương hiệu, 3 góc) | Shop, Shopee, catalog | Xuất webp/avif; dùng chung cho Shopee |
| 8 | Lifestyle: pha phin, pour over, drip tại bàn làm việc | Brewing guides, mạng xã hội | |
| 9 | Quán đối tác dùng hạt Maison | Trang Cho quán, case study | Xin phép quán |
| 10 | Đội ngũ / founder | About | |
| 11 | Đóng thùng hàng sỉ / xuất khẩu, pallet | Export | |

### 4.4 Quy chuẩn kỹ thuật ảnh

- Luôn dùng `next/image` với `sizes` đúng (Next tự sinh nhiều kích thước). Không đưa PNG lớn lên cho ảnh chụp.
- **Alt text bắt buộc, viết theo 3 ngôn ngữ.** Mô tả cảnh thật; không nhồi từ khoá.
- Video hero:
  - `preload="none"` kèm poster.
  - Tôn trọng `prefers-reduced-motion`. Repo đã có `use-prefers-reduced-motion.ts`.
- Đặt tên file theo nội dung (`farm-honey-drying-2026.webp`). Tránh tên như `Cherry_32_16.jpg`.
- Lưu ảnh gốc (RAW/JPEG lớn) ngoài repo, trong Drive. Repo chỉ chứa bản đã tối ưu.

---

## 5. Lợi thế riêng của Maison: biến ERP thành nội dung

Bui phải *tự viết* để chứng minh chất lượng. Maison đã có dữ liệu thật trong ERP Giai đoạn 1: lô, hạn dùng, mẻ rang, QC và truy xuất nguồn gốc. Có thể đưa dữ liệu này ra website như sau:

| Tính năng web | Nguồn dữ liệu ERP | Giá trị |
|---|---|---|
| **Trang truy xuất công khai `/lot/[mã]`** (quét QR trên túi) | `lib/erp/lots.ts` (truy ngược), `LotLabel.tsx` (QR đã có) | Khách thấy ngày rang, lô nhân xanh, vùng trồng, kết quả QC và điểm cupping. Bui không có tính năng này |
| "Lô đang bán" trên trang sản phẩm | Lô FEFO còn hàng của SKU | Hiện ngày rang thật, tạo cảm giác tươi |
| Số liệu trên trang Chất lượng | Bảng QC (đạt, giữ lại, loại) | Con số tự cập nhật, không cần viết lại |
| Bảng giá sỉ, bậc giá | Bảng giá trong ERP | Một nguồn dữ liệu duy nhất; Sales không gửi nhầm giá cũ |
| Form báo giá, quiz, máy tính giá vốn | Ghi vào ERP thành lead hoặc khách hàng | Sales nhận lead ngay trong `/admin`, có SLA |
| Tra cứu đơn | Đơn hàng ERP (mã đơn + SĐT) | Giảm tin nhắn "đơn tới đâu rồi" |
| Bản đồ điểm bán | Khách hàng có cờ "điểm bán" | Tự cập nhật khi thêm đối tác |
| Tồn kho shop / Shopee | `availableQty` (đã có) | Không bán vượt tồn, đồng bộ với Shopee (giai đoạn sau) |

> **Lưu ý bảo mật cho trang `/lot/[mã]`:**
> - Chỉ đọc qua một API công khai riêng, trả về đúng các trường an toàn: ngày rang, vùng trồng, quy trình sơ chế, kết quả QC đã duyệt, điểm.
> - **Không** lộ nhà cung cấp, giá vốn, khách hàng hay danh sách đơn của truy xuất xuôi.
> - Mã lô khó đoán, hoặc QR chứa token ký.
> - Giới hạn tần suất gọi (rate limit).

---

## 6. Lộ trình đề xuất

### Đợt A: làm nhanh, 1–2 tuần, chi phí thấp

1. Bộ trang **chính sách** bán lẻ và khách sỉ; footer có MST và địa chỉ. Đây là yêu cầu pháp lý.
2. **Brewing guide Phin** và bảng so sánh cỡ xay. Thêm **chọn cỡ xay** ở trang sản phẩm, ghi vào ghi chú đơn hàng.
3. Chuẩn hoá **WholesaleForm và ExportInquiryForm**:
   - Thêm: loại nhu cầu, loại hình, kg/tháng, ô "nhận mẫu".
   - Ghi vào ERP thành lead.
   - Hiện câu cam kết thời gian phản hồi.
4. **Tra cứu đơn** `/order-status` bằng mã đơn và SĐT.
5. Rà toàn bộ **alt text**, đổi tên file ảnh, kiểm tra `sizes` của `next/image`.
6. Trang **Sự kiện và hội chợ** từ ảnh `coffee-expo` có sẵn.

### Đợt B: tạo khác biệt, 3–6 tuần

7. **Trang truy xuất lô công khai** `/lot/[mã]`, liên kết với QR trên tem lô.
8. Trang **Chất lượng** có số liệu QC thật, và trang **Nguồn gốc Mai Sơn** (cần shot list mục 4.3).
9. Trang **Cho quán**: bảng giá sỉ và bậc khối lượng lấy từ ERP, chính sách sỉ, **máy tính giá vốn mỗi ly** gửi lead.
10. Bổ sung trang **xuất khẩu**: quy trình theo bước, Incoterms, MOQ, lead time, mẫu COA, case study.

### Đợt C: tăng trưởng dài hạn

11. **Blog MDX** 3 ngôn ngữ, 4 chuyên mục, nhịp 2 bài mỗi tháng, schema `Article` và `FAQPage`.
12. **Hero video** flycam và bộ packshot đồng bộ, dùng chung cho Shopee.
13. **Bản đồ điểm bán** khi có từ 3 đối tác trở lên.
14. Tracking: GA4 và Meta Pixel, sự kiện `generate_lead`, `add_to_cart`, `purchase`; báo cáo phễu B2B.
15. Workshop / cupping cho chủ quán tại Hà Nội và Sơn La. Đây là nội dung cho blog và gallery.

### Không nên làm (lúc này)

- Flip-book catalog: dùng trang HTML hoặc PDF sinh tự động từ bảng giá.
- Dịch vụ bảo dưỡng máy, trang nhân xanh: chỉ làm khi có năng lực thật.
- Quiz chọn hạt nhiều nhánh khi mới có 1 dòng hạt. Khi có thêm dòng (ví dụ Robusta hoặc lô đặc biệt), làm sau.
- Tuyên bố "đầu tiên", "duy nhất" khi chưa có chứng từ kèm link.

---

## 7. Đo lường thành công

| Chỉ số | Cách đo | Mục tiêu tham khảo sau 3 tháng |
|---|---|---|
| Số lead B2B mỗi tháng | Lead trong ERP theo nguồn (form, máy tính, export) | Gấp đôi mức hiện tại |
| Thời gian phản hồi lead | Thời điểm tạo lead → lần liên hệ đầu, trong ERP | Dưới 4 giờ làm việc |
| Tỉ lệ mẫu thành đơn | Lead có cờ "mẫu" → đơn sỉ đầu tiên | ≥ 25% |
| Lượt quét QR lô | Log của API `/lot` | Tăng đều theo số túi bán ra |
| Traffic tự nhiên từ blog | GA4 / Search Console | Tăng đều mỗi tháng |
| Core Web Vitals | Vercel Speed Insights | LCP < 2,5 giây trên mobile |

---

## Phụ lục: các trang Bui đã khảo sát

`/`, `/cua-hang`, `/san-pham/{bui-blend, fine-robusta-nam-ban-len-men-muoi, arabica-cau-dat, mit-chua-liberica-arabica-cau-dat}`, `/cung-cap-ca-phe-rang-moc`, `/cung-cap-ca-phe-nhan-xanh`, `/bao-gia`, `/en/export`, `/ve-bui`, `/xuong-rang`, `/chung-nhan`, `/cong-cu`, `/huong-dan-pha`, `/tin-tuc` (và 2 bài viết), `/nha-phan-phoi`, `/workshop-ca-phe`, `/bao-duong-bui-service`, `/chinh-sach-khach-si`, `/tra-cuu-don`, `/lien-he`, `sitemap_index.xml`.

Nền tảng của Bui:
- WordPress, WooCommerce và Elementor, với theme tuỳ biến "bui-coffee".
- Font Montserrat; ảnh webp nhiều kích thước.
- Theo dõi: Zalo OA, PixelYourSite (Meta), gtag, TikTok.
- Schema: Organization, WebSite, SearchAction, Article.
