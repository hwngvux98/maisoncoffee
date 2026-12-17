# Hướng dẫn sử dụng Maison ERP cho người dùng mới

> Áp dụng cho ERP tại `/admin` từ giai đoạn 0 (12/2026: tài khoản riêng, phân quyền, hủy phiếu bằng phiếu đảo, khóa sổ). Các mục đánh dấu **[Sắp có]** là tính năng trong lộ trình (`docs/de-xuat-phat-trien-erp.md`), chưa dùng được.

## 0. Chung cho mọi người

**Đăng nhập:** vào `https://maisoncoffeevn.com/admin` → nhập **email và mật khẩu của riêng bạn** (Quản trị cấp). Phiên đăng nhập kéo dài 7 ngày. Lần đầu đăng nhập, vào **Tài khoản của tôi** (tên bạn ở góc dưới menu) để **đổi mật khẩu**. Quên mật khẩu → nhờ Quản trị đặt lại. Nhập sai 5 lần → tài khoản tạm khóa 15 phút.

**Mỗi người chỉ thấy phần việc của vai trò mình:**

| Vai trò | Menu thấy được | Được làm |
| --- | --- | --- |
| Quản trị | Tất cả | Mọi thao tác; người dùng; danh mục & giá bán; cài đặt website; sao lưu/khôi phục; mở lại kỳ đã khóa |
| Sale | Tổng quan (không có lãi/tiền), Đơn hàng, Khách hàng, Kho (xem), Website | Khách hàng; tạo/sửa/xác nhận/giao/hủy đơn; thu tiền đơn hàng; thêm/sửa/xóa sản phẩm trên website |
| Kế toán | Tất cả trừ quản lý người dùng & sao lưu (Sản xuất & QC chỉ xem) | Phiếu thu/chi, chuyển tiền, **hủy phiếu**, mua hàng & trả NCC, sổ sách, **khóa sổ** |
| Kho & Sản xuất / QC | Tổng quan (không có lãi/tiền), Đơn hàng, Kho, Sản xuất & QC, Mua hàng | Nhập kho phiếu mua, **mẻ rang, đóng gói, phiếu QC, in nhãn lô, truy xuất**, kiểm kê/điều chỉnh, chuyển đơn sang Đang giao/Hoàn thành |

Mọi thao tác được ghi vào **Nhật ký thao tác** kèm đúng tên tài khoản và vai trò của người làm.

**Menu chính:** Tổng quan · Đơn hàng · Khách hàng · Kho · Sản xuất & QC · Mua hàng · Tài chính · Kế toán · Đề nghị thanh toán · Website · Cài đặt (tùy vai trò).

**Tự bỏ tiền chi cho công ty?** (gửi mẫu, mua vật tư, công tác, trả tiền nhân cho hộ dân…) Vào **Đề nghị thanh toán → Lập đề nghị**: ngày chi, nội dung, người bán, số tiền, VAT và số hóa đơn (hóa đơn phải ghi tên, MST công ty), đã trả bằng tiền mặt hay thẻ/chuyển khoản. Nộp bản gốc hóa đơn/biên lai cho kế toán. Kế toán duyệt rồi chuyển khoản hoàn tiền. Khoản từ 5 triệu đồng trở lên hãy trả người bán bằng thẻ hoặc chuyển khoản, không trả tiền mặt.

**Quy tắc vàng:**
1. Góc trên hiển thị "Dữ liệu dùng chung · đã đồng bộ" — nếu không thấy, **đừng nhập liệu**, báo quản lý.
2. Thay đổi của người khác tự cập nhật sau khoảng 15 giây (hoặc khi bạn quay lại tab).
3. Khi nút đang "Đang lưu…", đợi xong rồi mới thao tác tiếp.
4. Không chia sẻ mật khẩu cho người khác. Nhân viên nghỉ việc → Quản trị **khóa tài khoản** (không xóa, để giữ lịch sử).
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
`Nháp → Đã xác nhận (trừ kho) → Đang giao → Hoàn thành`; có thể **Hủy** từ bất kỳ bước nào trước Hoàn thành.
- Hủy đơn đã xác nhận: hàng được **hoàn kho bằng dòng "Hoàn kho (hủy đơn)"** vào ngày hủy, doanh thu được ghi giảm vào ngày hủy; dòng xuất bán ban đầu vẫn giữ nguyên để tra cứu.
- Không đưa được đơn đã xác nhận về Nháp.
- Đơn đã có phiếu thu thì không hủy được — nhờ Kế toán **hủy phiếu thu** (hoàn tiền) trước.
- Đơn thuộc kỳ đã khóa sổ: không sửa được số tiền/chiết khấu/phí ship (chỉ sửa ghi chú).
- Chỉ sửa sản phẩm/ngày khi đơn còn Nháp.

### 1.5 Khách hàng & công nợ
- **Khách hàng → chọn khách**: lịch sử mua, giá trị đơn trung bình, công nợ còn lại.
- Hạn thanh toán mặc định: lẻ 7 ngày · quán 15 ngày · sỉ/đại lý 30 ngày. Khách có điều khoản riêng (VD đại lý 45 ngày): sửa khách → **Hạn thanh toán (ngày)**.
- **Hạn mức công nợ**: khách đang nợ cộng đơn mới vượt hạn mức thì Sale không xác nhận được đơn; thu bớt nợ trước hoặc nhờ Quản trị xác nhận.
- Xem nợ quá hạn ở **Tài chính → Phải thu khách hàng**; nút nhắc nợ (biểu tượng chép) tạo sẵn tin nhắn gửi Zalo/email.

### 1.6 Sản phẩm trên website (menu **Website**)
Trang **Cửa hàng** (`/shop`) lấy nội dung trực tiếp từ đây; bấm **Lưu** là website cập nhật ngay, không cần lập trình viên.
- **Thêm sản phẩm**: **Website → Thêm sản phẩm** → điền tên, phân loại (ví dụ `Washed · Whole Bean`), đường dẫn tự tạo từ tên (sửa được), nhãn trên ảnh (Bestseller, Mới…), hương vị (tối đa 5), thông số, hướng dẫn pha → **Lưu sản phẩm**. Sản phẩm mới ở trạng thái **ẩn**: kiểm tra xong mới tích **Hiển thị trên website**.
- **Ảnh**: **Tải ảnh lên** (JPG/PNG/WebP, chọn nhiều ảnh một lúc, ảnh lớn tự thu nhỏ còn tối đa 2000px và chuyển sang WebP) hoặc **Ảnh có sẵn** để dùng lại ảnh đã có. **Ảnh đầu tiên là ảnh chính** (thẻ sản phẩm, giỏ hàng, khi chia sẻ link); dùng mũi tên hoặc ★ để đổi thứ tự, ✕ để bỏ ảnh. Điền *mô tả ảnh* để Google hiểu ảnh.
- **Sửa**: bấm vào sản phẩm trong danh sách → sửa → **Lưu thay đổi**. Thoát khi chưa lưu, trình duyệt sẽ hỏi lại. Đổi **đường dẫn** làm link cũ (đã chia sẻ, Google) ngừng hoạt động: hạn chế đổi.
- **Ẩn/hiện, thứ tự**: ở danh sách, bấm biểu tượng con mắt để ẩn/hiện; mũi tên lên/xuống để đổi thứ tự trên trang Cửa hàng.
- **Nhân bản**: tạo nhanh sản phẩm tương tự (ví dụ dòng cà phê mới) từ sản phẩm có sẵn, rồi sửa tên/đường dẫn/khối lượng.
- **Xóa**: **Xóa** trong trang sản phẩm. Trang sản phẩm biến mất khỏi website; mặt hàng kho gắn với nó được gỡ liên kết (không mất tồn kho, đơn cũ vẫn giữ). Muốn tạm ngừng bán thì nên **ẩn** thay vì xóa.
- **Khối lượng & giá**: một sản phẩm có thể bán nhiều khối lượng (250g, 500g, 1kg…) trên cùng một trang; khách chọn khối lượng, giá đổi theo. Bấm **Thêm khối lượng** để thêm, thùng rác để bỏ, mũi tên để đổi thứ tự. Mỗi khối lượng là **một mặt hàng kho riêng** (giá và tồn kho riêng): Quản trị chọn *Mặt hàng kho* cho từng khối lượng. **Khối lượng chưa gắn mặt hàng kho: khách xem được nhưng không chọn mua được** (nút gạch ngang, hiện "Tạm hết hàng"). Giá sửa ở **Kho**, không sửa ở đây. Sản phẩm chỉ bán một loại (ví dụ hộp drip) thì để trống tên khối lượng.
- **Mức xay**: tích các mức khách được chọn (Nguyên hạt, Filter, Cold brew, Espresso). Mức xay **không tách tồn kho**: đơn website ghi mức xay ngay dưới tên sản phẩm (ví dụ *Xay Espresso*) để xay khi đóng gói. Bỏ tích hết nếu sản phẩm không có lựa chọn xay.
- Link cũ của từng khối lượng (ví dụ `/shop/whole-bean-500g`) tự chuyển sang trang sản phẩm với khối lượng đó được chọn sẵn.
- Nội dung dùng chung cho cả 3 ngôn ngữ (EN/VI/ZH) nên viết bằng tiếng Anh như các sản phẩm hiện có.

**Ảnh các trang** (**Website → Ảnh các trang**, `/admin/website/images`): ảnh ở trang chủ (slideshow đầu trang, bộ ảnh câu chuyện, slideshow hội chợ & sự kiện), trang **Xuất khẩu & Bán sỉ** (ảnh nền, 3 dòng sản phẩm, xưởng rang, hội chợ), ảnh từng **Hướng dẫn pha** và **mã QR WeChat** ở nút liên hệ.
- **Thêm ảnh** (tải lên) hoặc **Ảnh có sẵn** (dùng lại ảnh đã có trên website) với các vị trí nhiều ảnh; **Thay** để đổi một ảnh, giữ nguyên mô tả; mũi tên để đổi thứ tự; ✕ để xóa (mỗi vị trí giữ ít nhất 1 ảnh).
- Mô tả ảnh có 3 ô **VI / EN / 中文**; cần ít nhất VI hoặc EN, ô để trống dùng bản tiếng Anh. Ở *Slideshow hội chợ & sự kiện* mô tả hiện thành chú thích trên ảnh.
- Bấm **Lưu** ở từng ô là website cập nhật ngay. **Hủy thay đổi** bỏ những gì chưa lưu; **Khôi phục ảnh gốc** đưa vị trí đó về ảnh ban đầu của website (ảnh đã tải lên vẫn còn trong *Ảnh có sẵn*).

### 1.7 Không được làm
Hệ thống tự chặn: sửa mặt hàng/giá bán, phiếu chi, hủy phiếu, điều chỉnh kho, xem Tài chính/Kế toán/Cài đặt.

**[Sắp có]**: báo giá PDF, bảng giá theo nhóm khách, tạo vận đơn GHN/GHTK, đơn Shopee tự đồng bộ.

---

## 2. Kế toán

### 2.1 Việc mỗi ngày
1. **Ghi nhận tiền về**: với mỗi khoản chuyển khoản/COD về → mở đơn hàng tương ứng → nút **Thu tiền** (chọn tài khoản nhận: tiền mặt / ngân hàng / ví). Phiếu thu gắn đơn tự giảm công nợ khách.
2. **Phiếu chi**: *Tài chính → Lập phiếu chi* → chọn loại: trả nhà cung cấp (gắn phiếu mua), chi phí bán hàng (6421), chi phí quản lý (6422), nộp thuế, khác → ghi *Khoản mục* (Lương, Thuê mặt bằng, Marketing…) và *Đối tượng*.
3. **Chuyển tiền nội bộ** (VD nộp tiền mặt vào ngân hàng): *Tài chính → Chuyển tiền nội bộ*.
4. Đối chiếu số dư **Sổ quỹ** với sao kê ngân hàng/quỹ tiền mặt thực tế.

### 2.2 Hằng tuần
- **Tài chính → Phải thu khách hàng**: tuổi nợ tính theo **ngày đến hạn** của từng khách (trong hạn / quá hạn 1–30 / 31–60 / >60 ngày), mỗi dòng là một khách, bấm vào để xem từng đơn. Gửi danh sách quá hạn cho Sale; nút nhắc nợ tạo tin nhắn sẵn.
- Khách chuyển một khoản trả nhiều đơn: bấm **Thu tiền** ở dòng khách, nhập số tiền; ERP tự chia vào đơn đến hạn sớm nhất trước, mỗi đơn một phiếu thu.
- **Phải trả nhà cung cấp**: xem ô **Đến hạn trong 7 ngày** để lên lịch chi; **Trả tiền** gộp cũng chia theo phiếu nhập đến hạn sớm nhất.
- **Đối chiếu**: mở sổ chi tiết công nợ của một khách/NCC theo kỳ, in hoặc lưu PDF thành **biên bản đối chiếu công nợ** để hai bên ký (nên làm cuối quý và cuối năm với khách sỉ, đại lý, NCC lớn).
- Đối soát tiền Shopee/TikTok chuyển về với các đơn kênh tương ứng (hiện làm thủ công).

### 2.3 Cuối tháng
1. Phối hợp kho **kiểm kê** (mục 3.4) trước khi chốt số.
2. **Phiếu kế toán** cho các bút toán không có chứng từ nghiệp vụ (mục 2.6): trích lương, BHXH, khấu hao, phân bổ chi phí trả trước, thuế TNDN. Nhờ người thứ hai duyệt.
3. **Kế toán → Kiểm tra**: không còn phiếu kế toán chờ duyệt; xem các khoản chi tiền mặt từ 5 triệu đ (không được tính chi phí được trừ theo NĐ 320/2025).
4. **Kế toán → Bảng kê 01/TNDN**: bổ sung CCCD, địa chỉ còn thiếu của nông hộ, xuất CSV, in và trình người đại diện theo pháp luật ký.
5. **Kế toán → Thuế GTGT**: bảng kê mua vào/bán ra để lập tờ khai 01/GTGT trên eTax/HTKK.
6. Xem *Cân đối tài khoản (F01-DNN)* (tổng Nợ = tổng Có), *Kết quả kinh doanh (B02-DNN)* kèm bút toán kết chuyển, *Tình hình tài chính (B01a-DNN)*, *Nhật ký chung*, *Sổ cái từng tài khoản*.
7. Xuất CSV khi cần gửi dịch vụ kế toán/thuế.
4. Báo cáo *Lưu chuyển tiền tệ* tháng (Tài chính → Dòng tiền).

### 2.4 Lưu ý quan trọng
- Sổ cái **tự sinh** từ đơn hàng, phiếu mua, lệnh sản xuất, điều chỉnh kho, phiếu thu/chi và **phiếu kế toán đã duyệt**. Sai sổ ⇒ sửa ở chứng từ gốc.
- **Mua hàng có hóa đơn**: khi tạo phiếu mua của doanh nghiệp, nhập số hóa đơn, ký hiệu, ngày và thuế suất GTGT (đơn giá là giá chưa thuế). Thuế vào TK 133, công nợ 331 gồm cả thuế. Có thuế mà không có số hóa đơn thì hệ thống không cho lưu.
- **Mua của nông hộ**: nhà cung cấp loại *Nông hộ* (ghi CCCD, địa chỉ thôn bản, tài khoản ngân hàng). Phiếu mua không có hóa đơn, không thuế, tự vào bảng kê 01/TNDN. Trả từ 5 triệu đ/hộ/ngày phải chuyển khoản.
- **Phiếu không bị xóa.** Lập sai → bấm nút **Hủy phiếu** (biểu tượng mũi tên quay lại) ở Tài chính → Sổ quỹ hoặc trong đơn hàng, chọn **ngày hủy** và nhập **lý do**. Hệ thống lập **phiếu đảo** ngược chiều cùng số tiền (VD hủy PT0012 → tạo PC0045 "Hủy phiếu PT0012"); phiếu gốc hiện gạch ngang với nhãn *Đã hủy*. Sổ quỹ, công nợ và sổ cái trở về như trước. Hủy một phiếu chuyển tiền sẽ đảo cả hai phiếu.
- Hoàn tiền cho khách: hủy phiếu thu của đơn, rồi để Sale hủy đơn.

### 2.5 Khóa sổ (cuối tháng)
1. Sau khi đối chiếu xong tháng (mục 2.3): **Cài đặt → Khóa sổ kế toán** → chọn ngày cuối tháng → **Khóa sổ**.
2. Từ đó không ai tạo, sửa hay hủy được chứng từ có ngày ≤ ngày khóa (kể cả Quản trị, trừ khi mở khóa). Sai sót phát hiện sau → điều chỉnh bằng chứng từ trong kỳ đang mở (VD hủy phiếu với ngày hủy là hôm nay).
3. Kế toán chỉ được **khóa thêm**; muốn **mở lại** kỳ đã khóa phải nhờ Quản trị (và ghi rõ lý do).

### 2.6 Phiếu kế toán khác (lập – duyệt)
1. **Kế toán → Phiếu kế toán → Lập phiếu**: ngày, diễn giải, các dòng Nợ/Có (tổng Nợ phải bằng tổng Có). VD trích lương: Nợ 6422 / Có 334; thuế TNDN tạm tính: Nợ 821 / Có 3334.
2. Phiếu ở trạng thái **Chờ duyệt**, chưa vào sổ. Một người **khác** người lập (Kế toán hoặc Quản trị) bấm **Duyệt** thì phiếu mới vào sổ cái. Người lập không tự duyệt được, kể cả Quản trị; tên người lập và người duyệt do máy chủ ghi theo tài khoản đăng nhập.
3. Phiếu nháp xóa được. Phiếu đã duyệt không sửa, không xóa: bấm **Hủy** để lập phiếu đảo.
4. Tiền mặt/ngân hàng (111, 112), công nợ (131, 331) và hàng tồn kho (152–156) không ghi bằng phiếu kế toán, để sổ quỹ, công nợ và thẻ kho luôn khớp sổ cái.

### 2.7 Đề nghị thanh toán, tạm ứng, hoàn ứng (menu **Đề nghị thanh toán**)
1. **Nhân viên tự chi trước:** người chi lập đề nghị (chỉ được lập cho khoản mình chi; Kế toán/Quản trị lập hộ được). Đề nghị **Chờ duyệt** chưa vào sổ.
2. **Duyệt:** Kế toán hoặc Quản trị (khác người lập) bấm **Duyệt** sau khi đối chiếu hóa đơn gốc, hoặc **Từ chối** kèm lý do. Khi duyệt, sổ ghi vào **ngày chi**: Nợ 6421/6422/153/242/635/811 (+ Nợ 133 nếu có VAT) / Có 338 (công ty nợ người chi). Nếu người đó đang giữ tạm ứng, phần đó trừ vào tạm ứng trước (Có 141).
3. **Trả tiền một phiếu nhập** (VD anh trả tiền nhân cho hộ dân bằng tiền túi): chọn "Trả tiền một phiếu nhập hàng" → Nợ 331 / Có 338; phiếu nhập được tính là đã trả phần đó.
4. **Hoàn tiền:** bảng **Công nợ theo người** → **Hoàn tiền** → phiếu chi loại "Chi hoàn ứng" (Nợ 338 / Có 112). Nên chuyển khoản vào tài khoản của người được hoàn.
5. **Tạm ứng trước:** nút **Chi tạm ứng** (Nợ 141 / Có 111, 112). Người nhận tiêu xong thì lập đề nghị để quyết toán; tiền thừa nộp lại bằng **Thu lại tạm ứng** (Nợ 111 / Có 141).
6. Đề nghị đã duyệt không xóa: Kế toán bấm **Hủy**, sổ ghi bút toán đảo vào ngày hủy. Không hủy được khi đã hoàn tiền phần đó (hủy phiếu chi hoàn ứng trước).
7. Đề nghị trả người bán bằng tiền mặt từ 5 triệu đồng trở lên hiện ở **Kế toán → Kiểm tra** (không được trừ chi phí, không được khấu trừ VAT).

**[Sắp có]**: luồng duyệt chi theo hạn mức, đối soát ngân hàng tự động, đối soát Shopee theo escrow, hoá đơn điện tử, khấu hao TSCĐ, bảng lương, xuất khẩu bằng USD.

---

## 3. QC sản xuất & Kho

**Quy trình:** Nhân xanh về → **QC đầu vào** → **Mẻ rang** (cân vào/cân ra) → **QC sau rang** (màu, cupping) → **Đóng gói** → **QC đóng gói** → bán.
Mỗi bước tạo một **lô** (mã dạng `LO261210-0101`). **Chỉ lô Đạt QC và còn hạn mới được dùng cho bước sau hoặc bán.** Lô *Chờ QC*, *Giữ*, *Loại* hay *hết hạn* thì hệ thống tự chặn, kể cả đơn website.

Màn hình chính: **Sản xuất & QC** (menu trái). Ô **Lô chờ QC** và **Lô đang giữ** ở đầu trang là việc cần làm trong ngày.

### 3.1 Nhận nhân xanh / bao bì
1. **Mua hàng → Tạo phiếu mua hàng** (NCC, mặt hàng, số lượng, đơn giá) — trạng thái *Đã đặt*.
2. Hàng về: bấm **Nhập kho** trên phiếu. Nhân xanh vào **một lô mới, trạng thái Chờ QC** (ghi luôn NCC, phiếu nhập, hạn dùng). Bao bì không quản lý theo lô.
3. Lấy mẫu → **Sản xuất & QC → Kiểm QC** trên dòng lô đó → nhập độ ẩm, lỗi/300g, cỡ sàng, mùi → chọn **Đạt / Giữ / Loại**.
   - Chỉ tiêu ngoài chuẩn (VD độ ẩm ngoài 10–12%) được báo đỏ trên phiếu. Người QC vẫn là người quyết định.
   - **Giữ** / **Loại** bắt buộc ghi lý do. Lô Giữ có thể *Kiểm lại* sau khi xử lý (sấy lại…).
   - Lô **Loại**: không dùng được nữa. Báo Kế toán/Quản lý để trả NCC, hoặc xuất hủy bằng **Kho → Kiểm kê / điều chỉnh** (chọn đúng lô, đếm 0, ghi lý do).

### 3.2 Mẻ rang
1. **Sản xuất & QC → Mẻ rang**: chọn nhân xanh và **lô** (để *Tự động* = lô hết hạn trước dùng trước, FEFO). Nhập **kg nhân vào**, **kg cân ra thực tế**, máy, profile, người rang, ghi chú.
2. Hệ thống tự tính **hao hụt %** và **giá thành/kg**. Toàn bộ giá trị nhân xanh chuyển sang cà phê rang, nên hao hụt cao làm giá thành tăng.
   - Hao hụt ngoài 12–20% được báo đỏ. Trên 35% hệ thống từ chối, coi như cân sai.
3. Cà phê rang vào **lô Chờ QC**. Sau khi nguội/cup: **Kiểm QC** → màu Agtron, điểm cupping SCA (≥ 80), hạt non, hương vị → Đạt/Giữ/Loại.
4. Tab **Mẻ rang** là sổ mẻ rang: hao hụt, giá thành, Agtron, cupping từng mẻ; xuất CSV để xem xu hướng.

### 3.3 Đóng gói
1. **Sản xuất & QC → Đóng gói** → chọn thành phẩm (VD túi 250g) và số lượng. Hệ thống trừ **cà phê rang + bao bì theo định mức (BOM)**. Có thể chọn đích danh lô cà phê rang, hoặc để FEFO.
2. Thành phẩm vào **lô mới, Chờ QC**, hạn dùng tính tự động (dữ liệu mẫu: 365 ngày).
3. **Kiểm QC đóng gói**: cân mẫu, hàn kín, van, nhãn (ngày rang, HSD, mã lô). Bỏ tick mục nào là mục đó không đạt. **Đạt** thì Sale mới bán được lô này (ô *SL (bán được …)* trên đơn hàng chỉ tính hàng Đạt, còn hạn).
4. **In nhãn lô**: nút máy in ở mỗi dòng lô. Nhãn 60 × 40 mm có tên sản phẩm, mã lô, ngày rang, ngày đóng gói, HSD và **mã QR**. Quét QR bằng điện thoại (đã đăng nhập ERP) sẽ mở thẳng trang truy xuất của lô.

### 3.4 Truy xuất nguồn gốc
- **Sản xuất & QC → Truy xuất**: gõ/quét mã lô bất kỳ.
  - **Truy ngược**: túi → lô cà phê rang (mẻ, máy, người rang, hao hụt, cupping) → lô nhân xanh → **NCC, phiếu nhập**, kèm kết quả QC từng bước.
  - **Truy xuôi**: từ một lô nhân xanh (hoặc lô rang) ra mọi lô đã làm từ nó và **mọi đơn hàng/khách hàng đã mua** (tên, SĐT, số lượng). Dùng khi cần thu hồi.
- Click mã lô ở bất kỳ bảng nào để mở truy xuất.

### 3.5 Định mức (BOM) & cài đặt lô (Quản trị)
- Mỗi thành phẩm có định mức trong **Kho → sửa mặt hàng**. Dữ liệu mẫu: túi 250g dùng **0,25 kg cà phê rang** + 1 túi; drip 10 gói dùng 0,1 kg rang + 10 túi lọc + 1 hộp.
  - Hao hụt rang nay tính theo từng mẻ thực tế, không cộng vào BOM nữa.
- Loại mặt hàng: *Thành phẩm* (155), *Bán thành phẩm – cà phê rang mộc* (154), *Nguyên vật liệu/bao bì* (152).
- Phần **Lô hàng & QC** trong mặt hàng:
  - **Quản lý theo lô**: bật cho cà phê.
  - **Lô mới phải Đạt QC**: bật nếu cần kiểm trước khi dùng/bán.
  - **Hạn dùng (ngày)**.
- **Dữ liệu đang chạy từ giai đoạn 0** (chưa có lô): Quản trị làm 3 bước.
  1. Tạo mặt hàng *Bán thành phẩm* "Cà phê rang mộc" (kg).
  2. Bật lô + QC cho nhân xanh, cà phê rang và thành phẩm.
  3. Sửa BOM thành phẩm từ nhân xanh sang cà phê rang.

  Tồn kho cũ chưa có lô vẫn dùng/bán bình thường (dùng trước) cho đến khi hết.

### 3.6 Kiểm kê / điều chỉnh
- **Kho → Kiểm kê / điều chỉnh**: với hàng quản lý theo lô, **chọn lô** rồi nhập *Số đếm thực tế* → hệ thống tạo phiếu điều chỉnh chênh lệch cho đúng lô đó.
- Hàng thừa không rõ lô → chọn *Hàng thừa không thuộc lô nào*. Hệ thống tạo lô mới (Chờ QC).
- Hàng hỏng/mẫu thử/lô Loại: điều chỉnh âm, **bắt buộc ghi lý do**.
- **Thẻ kho** (click tên mặt hàng) có cột Lô để tra hàng đi đâu.

**[Sắp có]**: đính kèm ảnh mẫu QC, lịch cupping, báo cáo hao hụt theo máy/người rang.

---

## 4. Quản trị: thiết lập lần đầu và quản lý người dùng
1. Lần đầu (chưa có tài khoản nào): đăng nhập bằng **mật khẩu quản trị chung** (`ADMIN_PASSWORD`) → **Cài đặt → Người dùng & phân quyền → Thêm người dùng** → tạo tài khoản **Quản trị cho chính mình**.
2. Ngay sau đó mật khẩu chung **ngừng hoạt động**, bạn được chuyển sang trang đăng nhập → đăng nhập bằng email vừa tạo → tạo tài khoản cho từng nhân viên (họ tên, email, vai trò, mật khẩu ban đầu). Gửi mật khẩu ban đầu qua kênh riêng (Zalo cá nhân, gặp trực tiếp), yêu cầu nhân viên đổi ngay.
3. Nhân viên nghỉ → bỏ chọn *Đang hoạt động* (khóa tài khoản, đăng xuất ngay trên mọi thiết bị). Đổi vai trò hoặc đặt lại mật khẩu cũng đăng xuất người đó.
4. Hệ thống luôn giữ ít nhất **một Quản trị** đang hoạt động. Nếu Quản trị duy nhất quên mật khẩu: đặt biến môi trường `ADMIN_RECOVERY=1` trên Vercel, deploy lại, đăng nhập bằng mật khẩu chung, đặt lại mật khẩu, rồi **xóa** `ADMIN_RECOVERY`.

## 5. Checklist ngày đầu cho người mới
- [ ] Đăng nhập bằng email được cấp và **đổi mật khẩu** (Tài khoản của tôi).
- [ ] Đọc mục của vai trò mình trong tài liệu này.
- [ ] Xem *Tổng quan* và giải thích được 3 chỉ số chính cho quản lý.
- [ ] Thực hành trên **bản demo cục bộ** (quản lý chạy ERP không có `DATABASE_URL`, dữ liệu mẫu tự nạp và không ảnh hưởng dữ liệu thật): Sale tạo–xác nhận–hoàn thành 1 đơn; Kế toán lập 1 phiếu thu + 1 phiếu chi; QC/Kho tạo 1 phiếu mua → nhập kho → QC đầu vào → 1 mẻ rang → QC → đóng gói → QC → truy xuất lô vừa đóng.
- [ ] Biết người cần báo khi gặp lỗi.
