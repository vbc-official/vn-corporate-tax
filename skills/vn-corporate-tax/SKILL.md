---
name: vn-corporate-tax
description: >-
  Hỗ trợ khai báo và quyết toán thuế doanh nghiệp Việt Nam năm 2026 (bãi bỏ lệ phí môn bài NQ 198/2025/QH15;
  GTGT 48/2024/QH15, ngưỡng 5 triệu không dùng tiền mặt, giảm VAT 8% NĐ 174/2025; HĐĐT NĐ 70/2025;
  TNDN 67/2025/QH15; TNCN 109/2025/QH15 giảm trừ 15,5tr/6,2tr & biểu 5 bậc; TT 99/2025/TT-BTC).
  Kích hoạt khi đọc gói XML/ZIP hoadondientu.gdt.gov.vn, kết nối API HĐĐT/T-VAN, đối soát GTGT/TNCN/TNDN,
  xuất và kiểm định tờ khai XML chuẩn HTKK/eTax (01/GTGT, 05/KK-TNCN, 03/TNDN).
---

# VN Corporate Tax Skill (v2.0.0 - Chuẩn Pháp lý 2026 & XML HTKK/eTax)

Quy trình 06 bước hỗ trợ doanh nghiệp Việt Nam đọc trực tiếp hóa đơn điện tử từ `hoadondientu.gdt.gov.vn` hoặc API nhà cung cấp (SInvoice, MISA, VNPT, BKAV), đối soát số liệu, **xuất thẳng file `.xml` chuẩn Schema HTKK (`HSoThueDTu`)**, kiểm định toán học và chuẩn bị nộp qua T-VAN hoặc `thuedientu.gdt.gov.vn`.

## Tài liệu & Công cụ đi kèm
- **Tài liệu nghiệp vụ (`references/`):**
  - [01-lich-va-ky-ke-khai-2026.md](./references/01-lich-va-ky-ke-khai-2026.md) - Bãi bỏ lệ phí môn bài từ 2026, kỳ tháng/quý, hạn nộp, khai bổ sung `01/KHBS` (5 năm).
  - [02-thue-gtgt-va-hoa-don-dien-tu.md](./references/02-thue-gtgt-va-hoa-don-dien-tu.md) - HĐĐT NĐ 70/2025, ngưỡng **5 triệu đồng**, VAT 8% đến `31/12/2026`, bảng ánh xạ `[21]`-`[43]` Mẫu `01/GTGT`.
  - [03-thue-tndn-va-uu-dai-sme.md](./references/03-thue-tndn-va-uu-dai-sme.md) - Thuế suất `15%/17%/20%`, miễn 3 năm DNNVV (NQ 198/2025), tạm nộp >= 80%, chi phí loại `B4`.
  - [04-thue-tncn-tien-luong-tien-cong.md](./references/04-thue-tncn-tien-luong-tien-cong.md) - Giảm trừ **15,5 triệu / 6,2 triệu**, biểu **5 bậc mới**, chỉ tiêu `05/KK-TNCN`.
  - [05-thue-nha-thau-va-bctc-cuoi-nam.md](./references/05-thue-nha-thau-va-bctc-cuoi-nam.md) - Thuế nhà thầu `01/NTNN`, Chế độ kế toán TT `99/2025/TT-BTC`.
  - [06-ket-noi-hddt-tvan-va-xml-htkk.md](./references/06-ket-noi-hddt-tvan-va-xml-htkk.md) - Quy trình bóc tách XML/ZIP GDT, kết nối API T-VAN và xuất/kiểm định XML `HSoThueDTu`.
- **Biểu mẫu (`templates/`):** `tax-profile.sample.json`, `invoices-sample.csv`, `payroll-sample.csv`, `gdt-xml-samples/*.xml`, [checklist-nop-thue-etax.md](./templates/checklist-nop-thue-etax.md).
- **Công cụ CLI (`scripts/`):** `tax-calendar.cjs`, `gdt_einvoice_ingest.py`, `vat-reconcile.cjs`, `pit-payroll-calc.cjs`, `cit-estimator.cjs`, `htkk_xml_exporter.py`, `htkk_xml_validator.cjs`, `tvan_einvoice_connector.ts`.

## Quy tắc bắt buộc khi thực thi
1. **Không tự nhẩm tính số học bằng LLM:** Luôn chạy các script Python/Node/TS trong `scripts/` để bóc tách XML, tính toán từng đồng VND và kiểm định đẳng thức XML.
2. **Không tự bịa dữ liệu kế toán:** Chỉ sử dụng số liệu từ gói XML/ZIP hoặc chứng từ thật do người dùng cung cấp. Chỉ tiêu `[22]` kỳ này phải khớp `[43]` tờ khai kỳ trước.
3. **Không vượt rào bảo mật / ký số:** Không tự vượt CAPTCHA, OTP hay tự ký USB Token. Dừng ở bước xuất `.xml` đã kiểm định + manifest SHA-256 để kế toán mở iTaxViewer / HTKK hoặc tải lên `thuedientu.gdt.gov.vn` bấm Ký & Nộp.

---

## Quy trình 06 bước khai báo thuế doanh nghiệp

### Bước 1 - Thiết lập hồ sơ thuế (`tax-profile.json`) & Lập lịch thuế
`node scripts/tax-calendar.cjs --year 2026 --config <duong-dan-tax-profile.json>`

### Bước 2 - Nhập dữ liệu HĐĐT từ `hoadondientu.gdt.gov.vn` / API T-VAN & Đối soát `01/GTGT`
- Bóc tách gói `.zip` hoặc thư mục `.xml` tải từ GDT:
  `python scripts/gdt_einvoice_ingest.py --input <zip-hoac-thu-muc-xml> --profile <tax-profile.json> --out-csv <invoices.csv>`
- Hoặc đồng bộ từ API SInvoice / MISA / VNPT / BKAV (mặc định `--mode mock`, chuyển `--mode live` khi có `TAX_PROVIDER_BASE_URL` & `TAX_PROVIDER_TOKEN`):
  `node scripts/tvan_einvoice_connector.ts --action sync-invoices --provider sinvoice --mode mock`
- Đối soát hóa đơn & lên chỉ tiêu `[21]`..`[43]`:
  `node scripts/vat-reconcile.cjs --invoices <invoices.csv> --carryover <chi-tieu-22> --format json`

### Bước 3 - Tính Thuế TNCN & Lên chỉ tiêu `05/KK-TNCN`
`node scripts/pit-payroll-calc.cjs --payroll <payroll.csv>`

### Bước 4 - Ước tính Tạm nộp & Quyết toán TNDN (`03/TNDN`)
Liên kết trực tiếp tổng hóa đơn tiền mặt >= 5 triệu từ Bước 2 vào `B4`:
`node scripts/cit-estimator.cjs --revenue <dt> --expenses <cp> --non-deductible <b4> --license-date <YYYY-MM-DD> --tax-year 2026 --is-sme true`

### Bước 5 - Xuất Tờ khai XML chuẩn HTKK (`HSoThueDTu`) & Kiểm định Toán học
- Xuất `01/GTGT`: `python scripts/htkk_xml_exporter.py --form 01/GTGT --profile <tax-profile.json> --period Q4/2026 --period-type Q --invoices <zip-hoac-csv> --output 01_GTGT.xml`
- Xuất `05/KK-TNCN`: `python scripts/htkk_xml_exporter.py --form 05/KK-TNCN --profile <tax-profile.json> --period Q4/2026 --period-type Q --payroll <payroll.csv> --output 05_KK_TNCN.xml`
- Xuất `03/TNDN`: `python scripts/htkk_xml_exporter.py --form 03/TNDN --profile <tax-profile.json> --period 2026 --period-type Y --revenue <dt> --expenses <cp> --vat-json <vat.json> --output 03_TNDN.xml`
- Kiểm định XML trước khi nộp: `node scripts/htkk_xml_validator.cjs --xml 01_GTGT.xml`

### Bước 6 - Đóng gói Ký số T-VAN / Nộp lên `thuedientu.gdt.gov.vn`
`node scripts/tvan_einvoice_connector.ts --action prepare-submission --xml 01_GTGT.xml --provider sinvoice --mode mock`
Hướng dẫn kế toán mở **iTaxViewer** kiểm tra trực quan hoặc tải thẳng `.xml` lên `thuedientu.gdt.gov.vn` để ký USB Token / SmartCA và lưu đủ **02 thông báo** (Tiếp nhận & Chấp nhận).
