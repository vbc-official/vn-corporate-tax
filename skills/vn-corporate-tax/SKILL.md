---
name: vn-corporate-tax
description: >-
  Hỗ trợ khai báo và quyết toán thuế doanh nghiệp Việt Nam theo quy định hiện hành
  năm 2026 (bãi bỏ lệ phí môn bài theo NQ 198/2025/QH15; Luật Thuế GTGT 48/2024/QH15,
  NĐ 181/2025/NĐ-CP ngưỡng không dùng tiền mặt 5 triệu, giảm VAT 8% theo NĐ 174/2025/NĐ-CP;
  HĐĐT theo NĐ 70/2025/NĐ-CP; Luật Thuế TNDN 67/2025/QH15 & NĐ 320/2025/NĐ-CP;
  Luật Thuế TNCN 109/2025/QH15 giảm trừ 15,5tr/6,2tr & biểu 5 bậc; Luật Quản lý thuế
  108/2025/QH15; Chế độ kế toán TT 99/2025/TT-BTC). Dùng khi lập lịch kê khai thuế,
  đối soát HĐĐT lên tờ khai 01/GTGT, tính thuế TNCN 05/KK-TNCN / 05/QTT-TNCN, ước tính
  tạm nộp & quyết toán TNDN 03/TNDN, thuế nhà thầu 01/NTNN, khai bổ sung 01/KHBS hoặc
  chuẩn bị nộp XML HTKK lên thuedientu.gdt.gov.vn.
---

# VN Corporate Tax Skill (v1.0.0 — Chuẩn Pháp lý 2026)

Quy trình 06 bước hỗ trợ doanh nghiệp Việt Nam chuẩn hóa số liệu, đối soát hóa đơn/bảng lương và kiểm tra chéo chỉ tiêu trước khi nhập phần mềm **HTKK** và nộp qua **eTax (`thuedientu.gdt.gov.vn`)**.

## Tài liệu & Công cụ đi kèm
- **Tài liệu nghiệp vụ (`references/`):**
  - [01-lich-va-ky-ke-khai-2026.md](./references/01-lich-va-ky-ke-khai-2026.md) — Bãi bỏ lệ phí môn bài từ 2026, kỳ tháng/quý, hạn nộp, tờ khai không phát sinh, khai bổ sung `01/KHBS` (thời hiệu 5 năm).
  - [02-thue-gtgt-va-hoa-don-dien-tu.md](./references/02-thue-gtgt-va-hoa-don-dien-tu.md) — HĐĐT NĐ 70/2025, ngưỡng không dùng tiền mặt **5 triệu đồng** (gồm gộp trong ngày), VAT 8% đến `31/12/2026`, bảng ánh xạ `[21]`–`[43]` Mẫu `01/GTGT`.
  - [03-thue-tndn-va-uu-dai-sme.md](./references/03-thue-tndn-va-uu-dai-sme.md) — Thuế suất `15%/17%/20%`, miễn 3 năm DNNVV (NQ 198/2025), tạm nộp ≥ 80%, chi phí loại `B4`, chuyển lỗ `03-2/TNDN`.
  - [04-thue-tncn-tien-luong-tien-cong.md](./references/04-thue-tncn-tien-luong-tien-cong.md) — Giảm trừ **15,5 triệu / 6,2 triệu**, biểu lũy tiến **5 bậc mới**, vãng lai 10% (`08/CK-TNCN`), chỉ tiêu `05/KK-TNCN` & `05/QTT-TNCN`.
  - [05-thue-nha-thau-va-bctc-cuoi-nam.md](./references/05-thue-nha-thau-va-bctc-cuoi-nam.md) — Thuế nhà thầu `01/NTNN`, Chế độ kế toán TT `99/2025/TT-BTC` vs TT `133/2016/TT-BTC`, quy trình HTKK XML → eTax.
- **Biểu mẫu (`templates/`):** `tax-profile.sample.json`, `invoices-sample.csv`, `payroll-sample.csv`, [checklist-nop-thue-etax.md](./templates/checklist-nop-thue-etax.md).
- **Công cụ CLI (`scripts/`):** `tax-calendar.cjs`, `vat-reconcile.cjs`, `pit-payroll-calc.cjs`, `cit-estimator.cjs`.

## Quy tắc bắt buộc khi thực thi
1. **Không tự nhẩm tính số học bằng LLM:** Luôn chạy các script Node.js trong `scripts/` để tính chính xác từng đồng VND, làm tròn số nguyên và bắt lỗi điều kiện khấu trừ.
2. **Không tự bịa dữ liệu kế toán:** Chỉ sử dụng số liệu từ chứng từ/tờ khai thật do người dùng cung cấp. Số thuế GTGT còn được khấu trừ kỳ trước chuyển sang (Chỉ tiêu `[22]`) **bắt buộc** đối chiếu đúng Chỉ tiêu `[43]` trên tờ khai chính thức kỳ trước liền kề.
3. **Không vượt rào bảo mật / ký số:** Không tự ý giải CAPTCHA, OTP, đăng nhập eTax hộ hoặc ký số USB Token. Luôn dừng ở bước xuất bảng chỉ tiêu, kiểm tra chéo và hướng dẫn người dùng ký nộp trên HTKK / eTax.

---

## Quy trình 06 bước khai báo thuế doanh nghiệp

### Bước 1 — Thiết lập hồ sơ thuế (`tax-profile.json`) & Lập lịch thuế
Thu thập thông tin cơ bản: MST, ngày cấp ĐKDN lần đầu, doanh thu năm trước liền kề (xác định kỳ **Tháng** nếu `> 50 tỷ` hoặc **Quý** nếu `≤ 50 tỷ` / DN mới thành lập), chế độ kế toán (`TT99` hoặc `TT133`), diện DNNVV mới hay Startup ĐMST (để xét miễn/giảm NQ 198/2025/QH15).
- Chạy lịch thuế:
  `node scripts/tax-calendar.cjs --year 2026 --config <duong-dan-tax-profile.json>`

### Bước 2 — Đối soát Hóa đơn điện tử & Lên chỉ tiêu Tờ khai `01/GTGT`
Yêu cầu bảng kê hóa đơn mua vào / bán ra xuất từ `hoadondientu.gdt.gov.vn` hoặc phần mềm kế toán (theo mẫu `templates/invoices-sample.csv`), kèm Chỉ tiêu `[43]` kỳ trước (nếu có).
- Chạy đối soát tự động:
  `node scripts/vat-reconcile.cjs --invoices <file.csv|json> --carryover <chi-tieu-22>`
- Kiểm tra kỹ danh sách cảnh báo do script trả về: hóa đơn lệch tiền thuế, hóa đơn mua vào đơn lẻ hoặc **cộng dồn cùng NCC trong ngày `≥ 5.000.000 đ` thanh toán tiền mặt** (bị loại khấu trừ GTGT và loại chi phí TNDN `B4`), tỷ lệ phân bổ VAT dùng chung (nếu có doanh thu không chịu thuế), và giá trị hàng hóa áp dụng thuế suất `8%` (Phụ lục giảm thuế NĐ 174/2025/NĐ-CP).

### Bước 3 — Tính Thuế TNCN & Lên chỉ tiêu `05/KK-TNCN` / `05/QTT-TNCN`
Yêu cầu bảng lương kỳ tính thuế (theo mẫu `templates/payroll-sample.csv`), lưu ý kiểm tra trạng thái cư trú, số người phụ thuộc đã đăng ký, bảo hiểm bắt buộc và bản cam kết `08/CK-TNCN` (nếu là lao động thời vụ/vãng lai).
- Chạy tính lương & thuế TNCN:
  `node scripts/pit-payroll-calc.cjs --payroll <file.csv|json>`
- Đối chiếu kết quả tổng hợp với các chỉ tiêu trên **Tờ khai `05/KK-TNCN`** (lưu ý: kỳ có trả lương dù không phát sinh thuế khấu trừ vẫn bắt buộc nộp `05/KK-TNCN`).

### Bước 4 — Ước tính Tạm nộp Quý & Quyết toán Thuế TNDN (`03/TNDN`)
Tổng hợp doanh thu, chi phí kế toán, cộng lại các khoản chi phí không được trừ (`Chỉ tiêu B4`, bao gồm các hóa đơn `≥ 5 triệu` trả tiền mặt bị phát hiện ở Bước 2), trừ thu nhập miễn thuế / lỗ kết chuyển (`03-2/TNDN`).
- Chạy ước tính TNDN:
  `node scripts/cit-estimator.cjs --revenue <dt> --expenses <cp> --non-deductible <b4> --license-date <YYYY-MM-DD> --tax-year 2026 --is-sme true --q1-paid ... --q4-paid ...`
- Xác nhận DN có thuộc diện **miễn 3 năm** (DNNVV mới theo NQ 198/2025) hoặc thuế suất ưu đãi `15%` / `17%` (Luật 67/2025/QH15) và kiểm tra ngưỡng **tạm nộp 4 quý ≥ 80%** số quyết toán năm.

### Bước 5 — Rà soát Thuế Nhà thầu (`01/NTNN`) & Báo cáo Tài chính năm
- Nếu trong kỳ có thanh toán dịch vụ phần mềm, lưu trữ, quảng cáo trực tuyến cho nhà cung cấp nước ngoài chưa đăng ký nộp thuế tại Việt Nam: kiểm tra danh sách trên `etaxvn.gdt.gov.vn` và tính khấu trừ nộp thay theo [05-thue-nha-thau-va-bctc-cuoi-nam.md](./references/05-thue-nha-thau-va-bctc-cuoi-nam.md).
- Cuối năm tài chính: lập Bộ BCTC theo **Thông tư `99/2025/TT-BTC`** (thay thế TT 200 từ `01/01/2026`) hoặc **Thông tư `133/2016/TT-BTC`**, đối chiếu khớp bảng cân đối tài khoản với từng tờ khai GTGT, TNCN, TNDN đã nộp trong năm.

### Bước 6 — Nhập HTKK, Kết xuất XML & Kiểm tra trước khi nộp eTax
Hướng dẫn kế toán nhập các chỉ tiêu đã kiểm chứng vào phần mềm **HTKK**, kết xuất file `.xml`, mở kiểm tra bằng **iTaxViewer** và thực hiện đầy đủ các bước trong [checklist-nop-thue-etax.md](./templates/checklist-nop-thue-etax.md) để nhận đủ **02 thông báo** (*Tiếp nhận* và *Chấp nhận*) từ Cơ quan thuế.
