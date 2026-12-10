# Hướng dẫn sử dụng Maison ERP cho người dùng mới

> Áp dụng cho phiên bản ERP hiện tại tại `/admin` (12/2026). Các mục đánh dấu **[Sắp có]** là tính năng trong lộ trình (`docs/de-xuat-phat-trien-erp.md`), chưa dùng được.

## 0. Chung cho mọi người

**Đăng nhập:** vào `https://maisoncoffeevn.com/admin` → nhập **tên của bạn** (ghi đúng họ tên, vì tên này được ghi vào nhật ký thao tác) và mật khẩu chung do quản lý cấp. Phiên đăng nhập kéo dài 7 ngày.

**Menu chính:** Tổng quan · Đơn hàng · Khách hàng · Kho & sản xuất · Mua hàng · Tài chính · Kế toán · Cài đặt.

**Quy tắc vàng:**
1. Góc trên hiển thị "Dữ liệu dùng chung · đã đồng bộ" — nếu không thấy, **đừng nhập liệu**, báo quản lý.
2. Thay đổi của người khác tự cập nhật sau khoảng 15 giây (hoặc khi bạn quay lại tab).
3. Khi nút đang "Đang lưu…", đợi xong rồi mới thao tác tiếp.
4. Không dùng *Cài đặt → Nạp dữ liệu mẫu / Khởi tạo trống / Khôi phục* — chỉ quản lý được làm.
5. Ghi rõ **Ghi chú / Lý do** cho mọi điều chỉnh: đó là dấu vết duy nhất khi kiểm tra lại.

---

## 1. Sale (Bán hàng)

### 1.1 Việc mỗi ngày
1. Mở **Tổng quan** → xem mục **Đơn website chờ xác nhận** và **Mặt hàng dưới mức tối thiểu**.
2. Xử lý đơn website (mục 1.3).
3. Nhập đơn từ cửa hàng, Shopee, TikTok, khách sỉ/B2B (mục 1.2).
4. Cuối ngày: kiểm tra đơn *Đang giao* đã giao xong chưa → chuyển *Hoàn thành*.

### 1.2 Tạo đơn hàng
1. **Đơn hàng → Tạo đơn hàng**.
2. Chọn **Khách hàng** (chưa có → *Thêm khách hàng mới*: tên, loại khách lẻ/quán/sỉ/đại lý, SĐT, địa chỉ, MST nếu cần hoá đơn).
3. Chọn **Kênh bán** đúng (Website / Cửa hàng / Shopee / TikTok / B2B) — báo cáo doanh thu theo kênh dựa vào trường này.
4. Thêm sản phẩm, số lượng. Đơn giá mặc định lấy từ danh mục; được sửa cho khách sỉ theo chính sách đã duyệt.
5. Nhập **Chiết khấu**, **Phí vận chuyển**, **Thuế GTGT** (nếu khách lấy hoá đơn).
6. Lưu:
   - **Nháp**: chưa trừ kho nhưng *giữ chỗ* hàng với đơn website. Dùng khi khách chưa chốt.
   - **Xác nhận**: kho bị trừ ngay. Hệ thống báo lỗi nếu không đủ tồn.
   - Nếu khách đã trả tiền ngay, chọn tài khoản nhận tiền để tạo luôn phiếu thu.

### 1.3 Xử lý đơn website
- Đơn khách đặt trên website vào ERP dưới dạng **Nháp**, kênh *Website*, kèm hình thức thanh toán (COD / chuyển khoản) trong ghi chú.
- Gọi/nhắn khách xác nhận địa chỉ, yêu cầu xay → **Xác nhận** đơn.
- **Chuyển khoản**: chỉ giao khi Kế toán xác nhận đã nhận tiền (đã có phiếu thu gắn đơn).
- Khách hủy → đổi trạng thái **Hủy** (đơn nháp có thể *Xóa*).

### 1.4 Vòng đời đơn
`Nháp → Đã xác nhận (trừ kho) → Đang giao → Hoàn thành`; có thể **Hủy** từ bất kỳ bước nào trước Hoàn thành (hàng được hoàn kho).
- Không đưa được đơn đã xác nhận về Nháp.
- Đơn đã có phiếu thu thì không hủy được — nhờ Kế toán xử lý hoàn tiền trước.
- Chỉ sửa sản phẩm/ngày khi đơn còn Nháp.

### 1.5 Khách hàng & công nợ
- **Khách hàng → chọn khách**: lịch sử mua, giá trị đơn trung bình, công nợ còn lại.
- Hạn thanh toán mặc định: lẻ 7 ngày · quán 15 ngày · sỉ/đại lý 30 ngày. Xem nợ quá hạn ở **Tài chính → Phải thu khách hàng** và nhắc khách.

### 1.6 Không được làm
Sửa giá vốn, sửa mặt hàng, lập phiếu chi, điều chỉnh kho, thao tác trong Cài đặt.

**[Sắp có]**: báo giá PDF, bảng giá theo nhóm khách, tạo vận đơn GHN/GHTK, đơn Shopee tự đồng bộ, tài khoản riêng cho từng Sale.

---

## 2. Kế toán

### 2.1 Việc mỗi ngày
1. **Ghi nhận tiền về**: với mỗi khoản chuyển khoản/COD về → mở đơn hàng tương ứng → nút **Thu tiền** (chọn tài khoản nhận: tiền mặt / ngân hàng / ví). Phiếu thu gắn đơn tự giảm công nợ khách.
2. **Phiếu chi**: *Tài chính → Lập phiếu chi* → chọn loại: trả nhà cung cấp (gắn phiếu mua), chi phí bán hàng (641), chi phí quản lý (642), nộp thuế, khác → ghi *Khoản mục* (Lương, Thuê mặt bằng, Marketing…) và *Đối tượng*.
3. **Chuyển tiền nội bộ** (VD nộp tiền mặt vào ngân hàng): *Tài chính → Chuyển tiền nội bộ*.
4. Đối chiếu số dư **Sổ quỹ** với sao kê ngân hàng/quỹ tiền mặt thực tế.

### 2.2 Hằng tuần
- **Tài chính → Phải thu khách hàng** (tuổi nợ: trong hạn / 1–30 / 31–60 / >60 ngày) → gửi danh sách quá hạn cho Sale.
- **Phải trả nhà cung cấp** → lên lịch thanh toán.
- Đối soát tiền Shopee/TikTok chuyển về với các đơn kênh tương ứng (hiện làm thủ công).

### 2.3 Cuối tháng
1. Phối hợp kho **kiểm kê** (mục 3.4) trước khi chốt số.
2. **Kế toán**: xem *Cân đối phát sinh* (tổng Nợ = tổng Có), *Kết quả kinh doanh*, *Bảng cân đối kế toán*, *Nhật ký chung*, *Sổ cái từng tài khoản*.
3. Xuất CSV khi cần gửi dịch vụ kế toán/thuế.
4. Báo cáo *Lưu chuyển tiền tệ* tháng (Tài chính → Dòng tiền).

### 2.4 Lưu ý quan trọng
- Sổ cái **tự sinh** từ đơn hàng, phiếu mua, lệnh sản xuất, điều chỉnh kho và phiếu thu/chi — không có màn hình nhập bút toán tay. Sai sổ ⇒ sửa ở chứng từ gốc.
- **Xóa phiếu là xóa hẳn**, không có phiếu đảo. Chỉ xóa khi lập nhầm trong ngày; mọi trường hợp khác dùng phiếu ngược chiều có ghi chú. **Hiện chưa có khoá sổ** — không sửa chứng từ của tháng đã báo cáo.
- Hoàn tiền cho khách: xóa phiếu thu (hoặc lập phiếu chi hoàn tiền) rồi mới để Sale hủy đơn.

**[Sắp có]**: khoá sổ tháng, phiếu đảo, đối soát ngân hàng tự động, đối soát Shopee theo escrow, hoá đơn điện tử, khấu hao TSCĐ, lương, thuế GTGT đầu vào (133).

---

## 3. QC sản xuất & Kho

> Phiên bản hiện tại chưa có phiếu QC trong hệ thống. Ghi kết quả QC vào sổ/biểu mẫu giấy hoặc Google Sheet theo mẫu ở 3.5, và ghi **số mẻ/lô vào ô Ghi chú** của lệnh sản xuất để truy vết.

### 3.1 Nhận nhân xanh / bao bì
1. **Mua hàng → Tạo phiếu mua hàng** (NCC, mặt hàng, số lượng, đơn giá) — trạng thái *Đã đặt*.
2. Hàng về: lấy mẫu QC đầu vào (3.5). **Chỉ khi Đạt** mới bấm **Nhập kho** trên phiếu (giá vốn bình quân tự cập nhật).
3. Không đạt: không nhập kho, ghi ghi chú, báo quản lý để *Hủy phiếu* hoặc trả hàng.

### 3.2 Lệnh sản xuất (rang & đóng gói)
1. **Kho & sản xuất → Lệnh sản xuất** → chọn thành phẩm (VD túi 250g) và số lượng.
2. Hệ thống trừ nguyên liệu theo **định mức BOM** (nhân xanh + bao bì) và nhập thành phẩm; báo lỗi nếu thiếu nguyên liệu.
3. Ô **Ghi chú**: ghi `Mẻ rang số …, lô nhân …, khối lượng vào/ra …, người rang`.
4. Hao hụt rang thực tế khác định mức nhiều (> ±2%) → báo quản lý cập nhật BOM hoặc điều chỉnh kho.

### 3.3 Định mức (BOM)
Mỗi thành phẩm có định mức trong *sửa mặt hàng*. VD dữ liệu mẫu: túi 250g dùng 0,3 kg nhân xanh (≈ hao hụt rang 17%) + 1 túi 250g. Chỉ quản lý sản xuất sửa BOM.

### 3.4 Kiểm kê / điều chỉnh
- **Kiểm kê định kỳ**: nhập *Số đếm thực tế* → hệ thống tính chênh lệch với *Tồn sổ sách* và tạo phiếu điều chỉnh.
- Hàng hỏng/mẫu thử/QC hủy: điều chỉnh âm, **bắt buộc ghi lý do**.
- **Thẻ kho / Lịch sử nhập xuất** để tra một mặt hàng đi đâu.

### 3.5 Biểu mẫu QC tạm thời (đến khi có module QC)
| Công đoạn | Chỉ tiêu ghi nhận | Kết quả |
| --- | --- | --- |
| Nhân xanh đầu vào | NCC, số phiếu mua, độ ẩm (%), số lỗi/300g, cỡ sàng, mùi, ảnh mẫu | Đạt / Giữ / Loại |
| Mẻ rang | Số mẻ, lô nhân, máy, profile, kg vào, kg ra, hao hụt %, màu, ghi chú cảm quan | Đạt / Giữ / Loại |
| Cupping (theo lịch) | Mẻ, điểm SCA, ghi chú hương vị, người cup | — |
| Đóng gói | Số lệnh SX, khối lượng tịnh mẫu (n=5), hàn mép, nhãn, ngày rang, HSD | Đạt / Giữ |

**[Sắp có]**: phiếu QC trong ERP, lô & hạn dùng, tách công đoạn rang–đóng gói, hao hụt thực tế từng mẻ, tem QR truy xuất, lô chưa Đạt không bán được.

---

## 4. Checklist ngày đầu cho người mới
- [ ] Đăng nhập bằng đúng họ tên.
- [ ] Đọc mục của vai trò mình trong tài liệu này.
- [ ] Xem *Tổng quan* và giải thích được 3 chỉ số chính cho quản lý.
- [ ] Thực hành trên **bản demo cục bộ** (quản lý chạy ERP không có `DATABASE_URL`, dữ liệu mẫu tự nạp và không ảnh hưởng dữ liệu thật): Sale tạo–xác nhận–hoàn thành 1 đơn; Kế toán lập 1 phiếu thu + 1 phiếu chi; QC/Kho tạo 1 phiếu mua → nhập kho → 1 lệnh sản xuất.
- [ ] Biết người cần báo khi gặp lỗi.
