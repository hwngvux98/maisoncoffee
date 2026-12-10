# Đề xuất cải tiến & lộ trình phát triển Maison ERP

> Ngày lập: 10/12/2026 · Phạm vi: repo `maisoncoffee` (website Next.js 16 + ERP tại `/admin`)
> Mục tiêu: (1) ERP hoàn chỉnh, số hoá sản xuất – hàng hoá – sản phẩm – đơn hàng – khách hàng – thanh toán – tài chính; (2) workflow + hướng dẫn cho người dùng mới (Sale, Kế toán, QC sản xuất); (3) kết nối kho hàng với Shopee.

---

## 1. Hiện trạng (đã đọc kỹ code)

### 1.1 Những gì đã có và làm tốt

| Mảng | Hiện có | File chính |
| --- | --- | --- |
| Website | EN/VI/ZH, shop, giỏ hàng, checkout COD/chuyển khoản, trang Export/Wholesale, brewing guides, SEO (sitemap, JSON-LD) | `app/(en)`, `app/vi`, `app/zh`, `lib/products.ts`, `lib/i18n.ts` |
| Website ↔ ERP | Giá, tồn kho, trạng thái kinh doanh lấy từ ERP; checkout tạo **đơn nháp** kênh Website, giữ hàng, khớp khách theo SĐT/email | `lib/storefront/catalog.ts`, `app/checkout-actions.ts`, `placeWebOrder` trong `lib/erp/ops.ts` |
| Đơn hàng | Nháp → Xác nhận (trừ kho) → Đang giao → Hoàn thành / Hủy (hoàn kho); kênh website/store/shopee/tiktok/b2b; thu tiền gắn đơn; in đơn; CSV | `OrdersView`, `OrderDetailView`, `OrderFormView` |
| Kho & SX | Thành phẩm + NVL, giá vốn bình quân gia quyền, tồn tối thiểu, thẻ kho, lệnh sản xuất theo BOM, kiểm kê/điều chỉnh | `InventoryView`, `createProduction`, `createAdjustment` |
| Mua hàng | NCC, phiếu mua, nhập kho (cập nhật giá vốn), trả công nợ | `PurchasesView` |
| Tài chính | Sổ quỹ tiền mặt/ngân hàng/ví, phiếu thu/chi, chuyển nội bộ, tuổi nợ phải thu, phải trả, lưu chuyển tiền tệ | `FinanceView` |
| Kế toán | Sổ cái kép tự sinh từ chứng từ (TT133 rút gọn): KQKD, CĐKT, cân đối phát sinh, nhật ký chung | `lib/erp/ledger.ts` |
| Kỹ thuật | Mọi thay đổi là *command* có kiểu, chạy trong transaction khoá dòng; log ai làm gì; snapshot trước reset/import | `lib/erp/commands.ts`, `lib/erp/db.ts` |

Thiết kế "chứng từ là nguồn sự thật, sổ sách là dẫn xuất" là nền tảng **rất đúng** cho ERP — nên giữ nguyên triết lý này khi mở rộng.

### 1.2 Điểm nghẽn phải xử lý trước khi mở rộng

| # | Vấn đề | Hậu quả khi có Shopee/nhiều nhân viên | Mức |
| --- | --- | --- | --- |
| A1 | **Toàn bộ dữ liệu ERP là 1 dòng JSONB** (`erp_state`). Mỗi thao tác đọc–ghi cả khối; trình duyệt tải toàn bộ dữ liệu, poll 15s và tải lại toàn bộ khi có thay đổi | Shopee vài chục–vài trăm đơn/ngày ⇒ sau 6–12 tháng khối dữ liệu hàng chục MB, mọi thao tác chậm, mọi người tranh 1 khoá; đồng bộ Shopee chạy nền sẽ chặn nhân viên | **Nghiêm trọng** |
| A2 | `onHand()` cộng dồn *toàn bộ* `stockMoves` cho mỗi lần tra tồn | Chậm tuyến tính theo lịch sử | Cao |
| A3 | **1 mật khẩu chung**, tên người dùng tự gõ khi đăng nhập, không phân quyền | Không giao được quyền riêng cho Sale / Kế toán / QC; log "ai làm" không đáng tin; nghỉ việc phải đổi mật khẩu cả công ty | **Nghiêm trọng** |
| A4 | Xoá cứng chứng từ: `deleteVoucher`, hủy đơn xoá luôn `stockMoves` | Mất dấu vết kiểm toán; không có "phiếu đảo"; sửa được số liệu tháng đã báo cáo thuế | Cao |
| A5 | Không có **khoá sổ kỳ** — chứng từ có thể lập ngày lùi bất kỳ | Báo cáo tháng trước thay đổi sau khi đã nộp | Cao |
| A6 | Sản xuất 1 bước nhân xanh → thành phẩm với **hao hụt rang cố định trong BOM** (0.3 kg nhân/gói 250g) | Không đo được hao hụt thực tế từng mẻ, không có số lô, không truy xuất nguồn gốc, không có QC | Cao (với QC) |
| A7 | Không có test cho `ops.ts`, `ledger.ts` (chỉ có smoke test giao diện) | Mở rộng nghiệp vụ dễ làm sai sổ sách mà không biết | Cao |
| A8 | Sản phẩm website (ảnh, mô tả, bản dịch) nằm trong code `lib/products.ts` | Thêm SP mới phải nhờ lập trình viên; không có biến thể (xay/nguyên hạt, cỡ) | Trung bình |
| A9 | Thiếu tài khoản kế toán: 154 (CP SXKD dở dang), 156, 211/214 (TSCĐ – máy rang), 242, 334/338 (lương, BH), 133 (thuế GTGT đầu vào), 635, 821 | Không lập được BCTC đúng; VAT đầu vào chưa khấu trừ | Trung bình |
| A10 | Không có hoá đơn điện tử, trả hàng/hoàn tiền, nhiều kho, bảng giá theo nhóm khách, hạn mức công nợ | Thiếu nghiệp vụ thường ngày | Trung bình |

---

## 2. Kiến trúc đề xuất

### 2.1 Chuyển từ "1 khối JSON" sang bảng quan hệ (việc nền tảng số 1)

- Dùng **Drizzle ORM** (nhẹ, TypeScript, hợp Next.js/Vercel + Neon) với migration có version.
- Mỗi loại chứng từ một bảng: `items`, `item_lots`, `stock_moves`, `customers`, `orders`, `order_lines`, `purchases`, `production_orders`, `qc_inspections`, `vouchers`, `journal_entries`, `users`, `audit_log`, `channel_listings`, `channel_orders`, `sync_jobs`…
- **Giữ nguyên lớp `ops.ts`** (luật nghiệp vụ) nhưng đổi chữ ký từ `(data) => data` sang thao tác trên transaction (`tx`) + khoá theo hàng (VD `SELECT … FOR UPDATE` trên dòng tồn của SKU), không còn khoá toàn hệ thống.
- Bảng `stock_balances(item_id, lot_id, warehouse_id, qty)` cập nhật trong cùng transaction → tra tồn O(1); `stock_moves` vẫn là sổ chi tiết.
- Sổ cái: ghi `journal_entries` **tại thời điểm hạch toán** (không dựng lại mỗi lần mở trang) → nhanh, và cho phép khoá kỳ.
- Giao diện ERP chuyển sang tải **theo trang + bộ lọc** (Server Components / server actions trả về danh sách phân trang), bỏ tải toàn bộ dữ liệu về trình duyệt.
- Di trú: script đọc `erp_state.data` hiện tại → đổ vào bảng mới; chạy song song đối chiếu số dư (tồn kho, công nợ, quỹ, sổ cái) trước khi chuyển hẳn.

### 2.2 Người dùng, phân quyền, kiểm soát

- Bảng `users` (email, tên, vai trò, trạng thái), đăng nhập bằng **magic link email qua Resend** (đã có Resend) hoặc Google Workspace của `maisoncoffeevn.com`. Bỏ mật khẩu chung.
- **Vai trò (RBAC)** đề xuất:

| Vai trò | Được làm | Không được làm |
| --- | --- | --- |
| Admin/Giám đốc | Tất cả, duyệt, khoá sổ, cấu hình | — |
| Sale | Khách hàng, báo giá, đơn hàng (tạo/xác nhận/giao), xem tồn khả dụng, ghi nhận thu tiền chờ duyệt | Sửa giá vốn, xoá chứng từ, xem sổ cái/lãi lỗ |
| Kế toán | Phiếu thu/chi, đối soát ngân hàng & Shopee, công nợ, hoá đơn điện tử, sổ cái, khoá kỳ (nếu được giao) | Sửa BOM, duyệt QC |
| Kho | Nhập/xuất, kiểm kê, đóng gói giao hàng | Xem tài chính |
| QC sản xuất | Kiểm nhân xanh đầu vào, mẻ rang, cupping, phê duyệt/giữ/hủy lô | Tạo đơn bán, xem tài chính |
| Sản xuất | Lệnh rang/đóng gói, ghi số liệu mẻ | Duyệt QC lô của chính mình |

- **Không xoá chứng từ đã ghi sổ** → chỉ "Hủy" kèm bút toán đảo + lý do. Chứng từ Nháp mới được xoá.
- **Khoá sổ theo tháng**: sau khi kế toán khoá, mọi chứng từ ngày ≤ kỳ khoá bị chặn.
- **Duyệt 2 bước** cho: chiết khấu > X%, bán dưới giá vốn, phiếu chi > Y đồng, điều chỉnh kho, xuất hủy.
- `audit_log` ghi trước/sau (diff) cho mọi thay đổi.

### 2.3 Tích hợp & tác vụ nền

- Hàng đợi tác vụ (bảng `sync_jobs` + Vercel Cron, hoặc Inngest/QStash) cho: đồng bộ Shopee, gửi email, làm mới token, đối soát ngân hàng.
- Webhook endpoint có xác thực chữ ký: `/api/webhooks/shopee`, `/api/webhooks/bank` (SePay/Casso), `/api/webhooks/shipping`.
- Bộ test: Vitest cho `ops`, `ledger`, đồng bộ kênh (mô phỏng API Shopee); Playwright cho luồng chính; chạy trên GitHub Actions trước khi merge.

---

## 3. Module & feature đề xuất (theo dòng dữ liệu)

### 3.1 Sản xuất & QC (số hoá toàn bộ chuỗi rang)

Quy trình chuẩn đề xuất:

```
Nhân xanh về ─► [QC đầu vào] ─► Lô nhân xanh (GL-YYMM-xx) ─► Lệnh rang ─► Mẻ rang (RB-…)
   │ độ ẩm, lỗi, sàng, mẫu cupping        │ trạng thái: Chờ QC / Đạt / Giữ / Loại
                                                        │ khối lượng vào/ra → hao hụt thực tế
                                                        ▼
                                  [QC mẻ rang] màu Agtron, cupping, profile
                                                        ▼
                         Lệnh đóng gói ─► Lô thành phẩm (FG-…) + HSD ─► Kho bán
```

Tính năng:
- **Tách 2 công đoạn**: Rang (nhân xanh → cà phê rang mộc, kg) và Đóng gói (rang mộc + bao bì → SKU). BOM đóng gói chỉ còn khối lượng cà phê rang thực, bỏ hao hụt cố định.
- **Mẻ rang** ghi: máy (Probat…), profile, nhiệt độ/thời gian, khối lượng vào/ra, **hao hụt %** tự tính, người rang; giá vốn mẻ = nhân xanh + chi phí chung phân bổ (gas/điện/nhân công theo kg — qua TK 154).
- **Lô & hạn dùng** (lot/expiry) cho NVL và thành phẩm; xuất kho theo **FEFO**; tra ngược "gói này thuộc mẻ rang nào, nhân xanh lô nào, của nhà cung cấp nào".
- **Phiếu QC** với biểu mẫu cấu hình được: nhân xanh (độ ẩm 10–12%, số lỗi/300g, cỡ sàng, mùi), mẻ rang (màu, đều mẻ, điểm cupping SCA), thành phẩm (khối lượng tịnh, hàn mép, nhãn, ngày rang). Kết quả **Đạt / Giữ / Loại** → lô chỉ bán được khi *Đạt*.
- Ảnh đính kèm (Vercel Blob), in **tem lô / QR** dán túi.
- Báo cáo: hao hụt theo nhân xanh/profile, điểm cupping theo thời gian, tỉ lệ lô bị giữ, giá vốn/kg theo mẻ.
- Kế hoạch sản xuất: đề xuất lượng rang tuần tới từ tồn khả dụng + đơn chờ + tốc độ bán (website + Shopee).

### 3.2 Hàng hoá & sản phẩm (PIM)

- **Sản phẩm → biến thể (SKU)**: VD "Arabica Honey" × {250g, 500g, 1kg} × {nguyên hạt, xay pha phin, xay pour-over}. Mỗi SKU có mã vạch, khối lượng đóng gói (cho vận chuyển), giá theo kênh.
- Chuyển ảnh, mô tả, bản dịch EN/VI/ZH, SEO từ `lib/products.ts` vào ERP (bảng `product_content`) → nhân viên tự thêm/sửa sản phẩm trên website; website đọc qua cache tag như hiện tại.
- **Bảng giá** theo nhóm khách (lẻ / quán / sỉ / đại lý / export) và theo kênh (website, Shopee — thường cao hơn để bù phí sàn).
- **Nhiều kho**: Kho xưởng Sơn La, kho Hà Nội/HCM, kho ký gửi; phiếu chuyển kho.

### 3.3 Đơn hàng & bán hàng

- Luồng B2B: **Báo giá → Đơn → Giao (phiếu xuất) → Hoá đơn → Thu tiền**; xuất báo giá PDF song ngữ (dùng cho Export).
- Phân biệt **tồn thực / tồn giữ chỗ / tồn khả dụng** cho mọi kênh (đã có khái niệm draftDemand, cần chuẩn hoá).
- **Trả hàng / hoàn tiền** (nhập lại kho đúng lô, bút toán giảm doanh thu 5212, hoàn tiền).
- Tích hợp vận chuyển **GHN / GHTK / Viettel Post**: tạo vận đơn, in nhãn, theo dõi trạng thái tự chuyển đơn sang *Đang giao / Hoàn thành*; đối soát COD.
- **Thanh toán online**: VietQR động theo mã đơn + webhook ngân hàng (SePay/Casso) để tự gạch nợ; tuỳ chọn VNPay/MoMo.
- Trang **tra cứu đơn** cho khách (mã đơn + SĐT) trên website.

### 3.4 Khách hàng (CRM)

- Hồ sơ 360°: lịch sử mua mọi kênh (website, Shopee, B2B), công nợ, hạn mức tín dụng, điều khoản thanh toán riêng, người phụ trách (Sale).
- Pipeline B2B/Export: Lead (từ form `/api/wholesale` → tạo lead tự động thay vì chỉ gửi email) → Gửi mẫu → Báo giá → Chốt → Chăm sóc.
- Nhắc việc: follow-up, khách lâu chưa mua lại, công nợ sắp quá hạn. (Có thể nối với agent CRM hiện dùng Google Sheets để dần thay Sheets bằng ERP.)

### 3.5 Thanh toán, tài chính & kế toán

- **Đối soát ngân hàng tự động**: webhook SePay/Casso → gợi ý khớp phiếu thu với đơn theo nội dung chuyển khoản (mã đơn).
- **Đối soát Shopee**: mỗi đơn hoàn tất lấy *escrow detail* (doanh thu, phí cố định, phí thanh toán, phí dịch vụ, voucher shop, phí vận chuyển) → bút toán: Nợ 131-Shopee / Có 511; Nợ 641 (phí sàn) / Có 131-Shopee; khi Shopee chuyển tiền về: Nợ 112 / Có 131-Shopee.
- **Hoá đơn điện tử** (NĐ 123/2020, TT 78/2021): tích hợp nhà cung cấp (MISA meInvoice, VNPT, Viettel S-Invoice, EasyInvoice…) — xuất HĐ từ đơn, lưu mã tra cứu.
- Bổ sung hệ thống tài khoản: 133, 154, 211/214 + khấu hao tự động (máy rang, xe), 242 (phân bổ CCDC), 334/338 (lương & bảo hiểm — nhập bảng lương tháng), 5212, 635/515.
- Tờ khai thuế GTGT (bảng kê mua vào/bán ra), xuất dữ liệu sang phần mềm kế toán/HTKK nếu cần.
- Ngân sách & báo cáo quản trị: lãi gộp theo SKU/kênh/khách (sau phí sàn và ship), dòng tiền dự báo 8 tuần, giá vốn/kg theo tháng.

### 3.6 Dashboard theo vai trò

- **Giám đốc**: doanh thu/lãi gộp theo kênh, tiền mặt, tồn kho (ngày tồn), đơn trễ, lô QC đang giữ.
- **Sale**: đơn của tôi, việc cần làm hôm nay, khách cần follow-up, chỉ tiêu tháng.
- **Kế toán**: chứng từ chờ duyệt, giao dịch ngân hàng chưa khớp, công nợ quá hạn, đối soát Shopee lệch.
- **QC/Sản xuất**: lô chờ kiểm, mẻ rang hôm nay, NVL sắp hết, hao hụt bất thường.

---

## 4. Kết nối kho với Shopee (thiết kế chi tiết)

### 4.1 Điều kiện

1. Đăng ký tài khoản **Shopee Open Platform** (open.shopee.com), tạo app loại *Seller In-house System* (ERP tự dùng) → nhận `partner_id`, `partner_key`. Cần hồ sơ doanh nghiệp; thời gian duyệt thường vài ngày – vài tuần.
2. Chủ shop uỷ quyền app cho shop Maison qua link authorization → hệ thống nhận `code` → đổi lấy `access_token` (sống ngắn, vài giờ) + `refresh_token` (khoảng 30 ngày) — phải có job làm mới tự động.
3. Mọi request API v2 ký **HMAC-SHA256** (partner_id + path + timestamp [+ access_token + shop_id]) bằng `partner_key`. Lưu `partner_key`, token trong DB đã mã hoá / biến môi trường, **không** đưa vào code.

> Ghi chú: tên endpoint dưới đây theo Shopee Open Platform API v2; cần đối chiếu tài liệu chính thức tại thời điểm triển khai vì Shopee thay đổi định kỳ.

### 4.2 Mô hình dữ liệu

| Bảng | Nội dung |
| --- | --- |
| `channel_accounts` | shop_id, token (mã hoá), hạn token, trạng thái kết nối |
| `channel_listings` | item_id/model_id Shopee ↔ SKU ERP, hệ số quy đổi (VD combo 2 gói = 2 × SKU), "% tồn đẩy lên sàn", tồn đệm an toàn, giá sàn |
| `channel_orders` | order_sn, trạng thái Shopee, payload gốc, liên kết đơn ERP |
| `sync_jobs` / `sync_log` | lịch sử đồng bộ, lỗi, số lần thử lại |

### 4.3 Luồng đồng bộ

**a) Ghép sản phẩm (một lần, có màn hình):** `product.get_item_list` + `product.get_model_list` → danh sách item/biến thể Shopee → tự gợi ý ghép theo SKU người bán (`item_sku`/`model_sku`) = SKU ERP; nhân viên xác nhận.

**b) Đẩy tồn ERP → Shopee:**
- Tồn đẩy lên = `floor((tồn khả dụng − tồn đệm) × % phân bổ)` theo SKU, chỉ tính **lô đã QC Đạt**.
- Kích hoạt khi tồn khả dụng thay đổi (xác nhận/hủy đơn bất kỳ kênh, nhập SX, kiểm kê) → đưa vào hàng đợi, gom theo SKU, gọi `product.update_stock` (debounce vài giây, tôn trọng rate limit).
- Job đối chiếu định kỳ (VD 30 phút) so tồn Shopee với ERP, sửa lệch.

**c) Kéo đơn Shopee → ERP:**
- Nhận **push notification** (webhook trạng thái đơn) + job dự phòng `order.get_order_list` theo `update_time` mỗi 5–10 phút để không sót.
- `order.get_order_detail` → tạo/cập nhật đơn ERP kênh *Shopee*, khách hàng gom chung "Khách Shopee" (hoặc theo tên đăng nhập người mua, tuỳ chính sách dữ liệu cá nhân).
- Ánh xạ trạng thái:

| Shopee | ERP | Tác động kho/sổ |
| --- | --- | --- |
| UNPAID | Nháp (giữ hàng) | Giữ chỗ tồn |
| READY_TO_SHIP | Đã xác nhận | Trừ kho (FEFO theo lô) |
| PROCESSED / SHIPPED | Đang giao | — |
| COMPLETED | Hoàn thành | Lấy escrow → ghi doanh thu, phí sàn, phải thu Shopee |
| CANCELLED / IN_CANCEL | Hủy | Hoàn kho nếu đã trừ |
| Trả hàng/hoàn tiền (returns API) | Phiếu trả hàng | Nhập lại kho (chờ QC), giảm doanh thu |

**d) Giao hàng:** `logistics.get_shipping_parameter` → `logistics.ship_order` (pickup/dropoff) → lấy mã vận đơn & in phiếu giao từ ERP — kho thao tác 1 nơi.

**e) Đối soát tiền:** `payment.get_escrow_detail` cho mỗi đơn hoàn thành + đối chiếu khoản Shopee chuyển về ngân hàng → báo cáo lệch.

**f) (Giai đoạn sau)** Đẩy giá, mô tả, ảnh từ PIM lên Shopee; TikTok Shop dùng cùng khung `channel_*` (đã có kênh `tiktok` trong ERP).

### 4.4 Rủi ro & cách xử lý

- **Bán vượt tồn** giữa 2 kênh: tồn đệm + % phân bổ + đẩy tồn ngay khi có đơn ở kênh khác.
- **Token hết hạn** → mất đồng bộ âm thầm: job làm mới + cảnh báo email/Telegram khi lỗi.
- **Rate limit / lỗi mạng**: hàng đợi có retry + backoff, idempotent theo `order_sn`.
- Phụ thuộc kiến trúc: **phải làm xong 2.1 (bảng quan hệ) trước**, nếu không mỗi đơn Shopee sẽ ghi lại toàn bộ khối JSON.

---

## 5. Workflow chuẩn theo vai trò

### Sale – đơn B2B
1. Nhận lead (form website / Zalo / email) → tạo/khớp khách hàng, gắn người phụ trách.
2. Tạo **báo giá** theo bảng giá nhóm khách → gửi PDF → khách đồng ý → chuyển thành **đơn**.
3. Kiểm tra tồn khả dụng; vượt hạn mức công nợ hoặc chiết khấu vượt ngưỡng → chờ quản lý duyệt.
4. Xác nhận đơn → kho đóng gói & giao (vận đơn) → hoàn thành.
5. Theo dõi thanh toán; công nợ quá hạn → nhắc khách.

### Sale – đơn website / Shopee
1. Đơn tự vào ERP (Nháp/Chờ xác nhận) → gọi/nhắn xác nhận (website COD) → Xác nhận.
2. Đơn chuyển khoản: chờ kế toán/webhook ngân hàng gạch nợ rồi mới giao.
3. Shopee: chỉ xử lý ngoại lệ (hủy, trả hàng, khiếu nại) — trạng thái tự đồng bộ.

### Kế toán – hằng ngày / tháng
- **Hằng ngày**: khớp giao dịch ngân hàng ↔ phiếu thu; duyệt phiếu chi; kiểm đơn đã giao chưa thu tiền.
- **Hằng tuần**: đối soát COD vận chuyển, đối soát tiền Shopee chuyển về; báo cáo công nợ quá hạn cho Sale.
- **Cuối tháng**: kiểm kê kho đối chiếu; trích khấu hao, phân bổ CCDC, lương; xuất hoá đơn còn thiếu; đối chiếu cân đối phát sinh; **khoá sổ tháng**; nộp tờ khai thuế.

### QC sản xuất
1. Nhân xanh về: lấy mẫu → phiếu QC đầu vào → Đạt mới cho nhập kho khả dụng; Giữ/Loại → báo Mua hàng.
2. Mỗi mẻ rang: ghi số liệu mẻ, đo màu, cupping (theo lịch, VD mẻ đầu mỗi lô nhân) → Đạt/Giữ.
3. Đóng gói: kiểm khối lượng tịnh (mẫu ngẫu nhiên), hàn mép, nhãn, ngày rang/HSD → phát hành lô thành phẩm.
4. Khiếu nại khách → tra lô → mở phiếu CAPA (nguyên nhân, khắc phục).

---

## 6. Hướng dẫn người dùng mới (onboarding)

- Trang **`/admin/huong-dan`** trong ERP: hướng dẫn theo vai trò (nội dung khởi đầu đã soạn trong `docs/huong-dan-su-dung-erp.md`), video ngắn quay màn hình 2–3 phút/nghiệp vụ.
- **Checklist ngày đầu** cho từng vai trò (đăng nhập, xem dashboard, tạo đơn thử trên dữ liệu demo…).
- **Môi trường thực hành**: một database "sandbox" nạp dữ liệu mẫu (đã có `seedData`) để người mới tập mà không ảnh hưởng số liệu thật.
- Gợi ý ngay trên màn hình (tooltip "?" giải thích trường, VD *Tồn khả dụng là gì*).
- Thông báo lỗi nghiệp vụ hiện đã bằng tiếng Việt rõ ràng — giữ phong cách này cho mọi tính năng mới.

---

## 7. Cải tiến website (song song)

- Quản lý nội dung sản phẩm từ ERP (mục 3.2); thêm biến thể xay/nguyên hạt trên trang sản phẩm.
- VietQR động + tự xác nhận thanh toán; trang tra cứu đơn; email xác nhận đơn cho khách (hiện mới gửi cho Maison).
- Đổi ảnh placeholder còn lại sang ảnh thật (README ghi `scripts/gen-assets.mjs` vẫn sinh ảnh giả); tối ưu Core Web Vitals.
- Analytics (Vercel Analytics / GA4) + đo chuyển đổi checkout; pixel quảng cáo nếu chạy ads.
- Form Export/Wholesale tạo lead trong CRM của ERP.
- Rà lại bản dịch VI/ZH bởi người bản ngữ (README đã ghi chú).

---

## 8. Lộ trình đề xuất

| Giai đoạn | Thời lượng ước tính* | Nội dung | Kết quả nghiệm thu |
| --- | --- | --- | --- |
| **0. Nền tảng** ✅ *đã làm (12/2026)* | — | Test cho `ops`/`ledger`; chuyển sang lưu theo bảng + migration dữ liệu tự động; người dùng & phân quyền; hủy-đảo thay xoá; khoá sổ; audit log; CI | Số dư cũ = số dư mới; mỗi nhân viên một tài khoản; CI chạy test — xem mục 10 |
| **1. Sản xuất & QC** ✅ *đã làm (12/2026)* | — | Lô/HSD, tách Rang–Đóng gói, mẻ rang & hao hụt thực, phiếu QC, tem QR, truy xuất | Truy được 1 gói bất kỳ về lô nhân xanh; lô chưa Đạt không bán được — xem mục 11 |
| **2. Bán hàng & CRM** | 3 tuần | Biến thể SKU, bảng giá, báo giá, trả hàng, hạn mức công nợ, vận chuyển GHN/GHTK, VietQR + webhook ngân hàng | Sale chạy trọn vòng đơn B2B trên ERP |
| **3. Shopee** | 3–4 tuần (+ thời gian Shopee duyệt app) | Kết nối shop, ghép SKU, đẩy tồn, kéo đơn, giao hàng, escrow & đối soát | Đơn Shopee tự vào ERP < 10 phút; tồn 2 bên khớp |
| **4. Kế toán đầy đủ** | 3 tuần | TK 133/154/211/214/242/334/338/5212, khấu hao, lương, hoá đơn điện tử, bảng kê thuế | Lập BCTC tháng không cần Excel ngoài |
| **5. Onboarding & báo cáo** | 2 tuần (gối đầu) | `/admin/huong-dan`, sandbox, dashboard theo vai trò, PIM website | Nhân viên mới tự dùng được sau 1 ngày |

\*Ước tính cho 1 lập trình viên có hỗ trợ AI; có thể chạy song song giai đoạn 1 và 2 sau khi xong giai đoạn 0.

**Khuyến nghị thứ tự:** Giai đoạn 0 là bắt buộc trước Shopee. Trong lúc làm giai đoạn 0, nên **nộp đăng ký Shopee Open Platform ngay** vì khâu duyệt app mất thời gian.

---

## 9. Cần anh/chị quyết định

1. Số người dùng dự kiến theo từng vai trò, và ai được duyệt/khoá sổ?
2. Đăng nhập bằng email công ty (Google Workspace) hay magic link?
3. Nhà cung cấp hoá đơn điện tử đang dùng (nếu có)?
4. Đơn vị vận chuyển chính và ngân hàng nhận tiền (để chọn SePay/Casso)?
5. Shopee: một shop hay nhiều shop? Có bán combo/quà tặng không (ảnh hưởng ghép SKU)?
6. Chính sách tồn: % tồn đẩy lên Shopee, tồn đệm an toàn mỗi SKU?
7. Tiêu chí QC chuẩn của Maison (ngưỡng độ ẩm, điểm cupping tối thiểu, HSD)?

---

## 10. Giai đoạn 0 đã triển khai (12/2026)

- **Lưu trữ theo bảng:** mỗi loại chứng từ một bảng PostgreSQL (`erp_orders`, `erp_stock_moves`, `erp_vouchers`…), mỗi bản ghi một dòng, có cột tra cứu (mã, ngày, trạng thái…) và index. Mỗi thao tác chỉ ghi các dòng thay đổi; trình duyệt chỉ tải các dòng thay đổi. Dữ liệu cũ (1 khối JSON `erp_state`) được **tự chuyển** ở lần chạy đầu và giữ nguyên bảng cũ làm bản sao lưu. Vẫn dùng Postgres trên Vercel (Neon) — không cần thêm database.
- **Tài khoản & phân quyền:** 4 vai trò Quản trị / Sale / Kế toán / Kho & Sản xuất–QC, kiểm tra trên máy chủ cho từng trang và từng thao tác. Mật khẩu chung chỉ còn dùng để thiết lập lần đầu hoặc khôi phục.
- **Không xóa chứng từ đã ghi sổ:** hủy phiếu thu/chi bằng phiếu đảo; hủy đơn đã xác nhận bằng dòng hoàn kho + bút toán đảo vào ngày hủy.
- **Khóa sổ theo ngày**: Kế toán khóa thêm, chỉ Quản trị mở lại.
- **Nhật ký** ghi tài khoản, vai trò, nội dung và dữ liệu lệnh; ghi cả đăng nhập và thay đổi người dùng.
- **Kiểm thử:** 36 test tự động (quy tắc nghiệp vụ, sổ cái cân, phân quyền, đồng bộ theo dòng, PostgreSQL thật: chuyển dữ liệu, 25 thao tác đồng thời không bán vượt tồn, phiên đăng nhập) + CI GitHub Actions.

**Còn lại / giới hạn đã biết:**
- Trình duyệt vẫn tải **toàn bộ** dữ liệu ở lần mở đầu tiên (sau đó chỉ tải phần thay đổi), và mọi vai trò đều nhận dữ liệu thô (giao diện ẩn theo quyền, máy chủ chặn mọi thao tác ghi trái quyền). Phân trang phía máy chủ + lọc dữ liệu theo vai trò nên làm cùng giai đoạn 2–3, trước khi lượng đơn Shopee lớn.
- Bảng `erp_state` cũ có thể xóa sau khi đã chạy ổn định vài tuần.

---

## 11. Giai đoạn 1 đã triển khai (12/2026)

- **Lô hàng (lô) & hạn dùng.**
  - Mỗi mặt hàng có thể bật *Quản lý theo lô*, *Lô mới phải Đạt QC* và *Hạn dùng (ngày)*.
  - Nhập mua, mẻ rang, đóng gói và kiểm kê thừa đều tạo lô (mã `LOyymmdd-nnnn`) có nguồn, NCC, lô cha và hạn dùng.
  - Mọi dòng nhập/xuất kho ghi lô. Xuất kho lấy lô hết hạn trước (**FEFO**) hoặc lô được chọn đích danh.
- **Tách 2 công đoạn.**
  - **Mẻ rang** (mã `MR…`): nhân xanh → *bán thành phẩm cà phê rang mộc*, ghi kg vào/kg ra thực tế, hao hụt %, máy, profile, người rang. Toàn bộ giá trị nhân chuyển vào cà phê rang, nên hao hụt làm tăng giá thành/kg.
  - **Đóng gói** (mã `SX…`): cà phê rang + bao bì theo BOM → thành phẩm.
  - Tài khoản **154** giữ giá trị cà phê rang chưa đóng gói. Bút toán: rang Nợ 154/Có 152, đóng gói Nợ 155/Có 154, 152.
- **Phiếu QC** cho 3 công đoạn, với chỉ tiêu và chuẩn mặc định (ngoài chuẩn thì báo đỏ):
  - *Nhân xanh*: độ ẩm 10–12%, lỗi/300g ≤ 5, cỡ sàng, mùi.
  - *Sau rang*: Agtron, cupping SCA ≥ 80, hạt non, hương vị.
  - *Đóng gói*: khối lượng, hàn kín, van, nhãn.

  Kết quả **Đạt / Giữ / Loại**; Giữ và Loại bắt buộc ghi lý do.
- **Chặn bán & dùng lô chưa Đạt.**
  - Sản xuất, đơn hàng ERP và **đơn website** chỉ lấy hàng từ lô Đạt QC còn hạn.
  - Số "còn hàng" trên website và ô "bán được" khi tạo đơn tính theo quy tắc này.
- **Truy xuất.**
  - Từ một mã lô bất kỳ: truy ngược tới lô nhân xanh + NCC + phiếu nhập, kèm QC từng bước; truy xuôi tới mọi lô làm ra từ nó và mọi đơn/khách đã mua (để thu hồi).
  - **Nhãn lô 60 × 40 mm có QR**: quét mở thẳng trang truy xuất.
- **Màn hình Sản xuất & QC** gồm:
  - Ô việc cần làm: lô chờ QC, lô đang giữ, hao hụt rang 30 ngày, lô sắp hết hạn.
  - Danh sách lô, sổ mẻ rang (CSV), lệnh đóng gói, truy xuất.

  Vai trò Kho & Sản xuất/QC thao tác, Kế toán xem.
- **Dữ liệu:** bảng mới `erp_lots`, `erp_qc_checks` (migration `004_lots_qc`, tự chạy). Dữ liệu giai đoạn 0 giữ nguyên: tồn cũ chưa có lô vẫn dùng/bán được (dùng trước). Cách chuyển sang dùng lô xem *Hướng dẫn sử dụng 3.5*.
- **Kiểm thử:** thêm 12 test, tổng 48. Các test bao gồm:
  - QC chặn rang/đóng gói/bán, FEFO, hết hạn, hủy đơn trả về đúng lô.
  - Truy xuất 2 chiều, ghi sổ cân.
  - Mọi gói bán trong dữ liệu mẫu đều truy được về nhân xanh.
  - Migration trên PostgreSQL thật.

**Còn lại / giới hạn đã biết:**
- Chưa đính kèm **ảnh mẫu QC**. Cần chỗ lưu file (Vercel Blob), nên làm cùng giai đoạn 2.
- Giá vốn vẫn là **bình quân gia quyền theo mặt hàng**, chưa tính giá đích danh theo lô. Lô chỉ dùng để truy xuất và kiểm soát QC/HSD, không đổi số liệu kế toán.
- Chuẩn QC là mặc định chung. Cần anh/chị chốt ngưỡng của Maison (mục 9, câu 7) để chỉnh trong `lib/erp/labels.ts`.
- Trang truy xuất cần đăng nhập ERP. Trang truy xuất công khai cho khách (quét QR trên bao bì xem nguồn gốc) có thể làm thêm ở giai đoạn website.

