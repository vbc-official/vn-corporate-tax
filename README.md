# VN Corporate Tax (v2.0.0) - Khai báo Thuế Doanh nghiệp Việt Nam & Cầu nối XML HTKK/eTax

Bộ công cụ không phụ thuộc thư viện ngoài (zero external dependencies: **Node.js, Python 3.12, TypeScript, Bash, PowerShell**) và AI Skill (`SKILL.md`) giúp kế toán và doanh nghiệp Việt Nam **đọc gói XML/ZIP từ `hoadondientu.gdt.gov.vn`, kết nối API HĐĐT/T-VAN, đối soát số liệu chuẩn 2026, xuất thẳng tờ khai `.xml` chuẩn HTKK/iTaxViewer/eTax và kiểm định toán học** trước khi ký số nộp lên `thuedientu.gdt.gov.vn`.

## Điểm mới nổi bật ở phiên bản v2.0.0

- **Đọc trực tiếp gói `.zip` / `.xml` từ `hoadondientu.gdt.gov.vn` (`gdt_einvoice_ingest.py`):** Tự động phân loại Mua vào / Bán ra theo MST, xử lý hóa đơn thay thế (`TCHDon=1`), hóa đơn điều chỉnh (`TCHDon=2`), kiểm tra chữ ký số `DSCKS` và bắt lỗi hóa đơn tiền mặt `>= 5.000.000 đ` cộng dồn trong ngày.
- **Xuất tờ khai `.xml` chuẩn Schema HTKK / eTax (`htkk_xml_exporter.py`):** Kết xuất trực tiếp cấu trúc `HSoThueDTu` (`http://kekhaithue.gdt.gov.vn/TKhaiThue`) cho **3 tờ khai cốt lõi**:
  - `01/GTGT` (`maTKhai="842"`, kèm Phụ lục giảm thuế GTGT `8%` theo NĐ `174/2025/NĐ-CP`).
  - `05/KK-TNCN` (`maTKhai="864"`, biểu thuế TNCN 5 bậc & giảm trừ 15,5 triệu / 6,2 triệu năm 2026).
  - `03/TNDN` (`maTKhai="892"`, thuế suất `15%/17%/20%` Luật `67/2025/QH15`, ưu đãi DNNVV 3 năm NQ `198/2025`, tự động liên kết chi phí loại `B4` từ hóa đơn tiền mặt `>= 5 triệu`).
- **Kiểm định `.xml` trước khi ký nộp (`htkk_xml_validator.cjs`):** Kiểm tra thẻ bắt buộc, định dạng MST và toàn bộ đẳng thức toán học giữa các chỉ tiêu (`[27]`, `[28]`, `[34]`, `[36]`, `[40]`, `[43]`, v.v.).
- **Connector API HĐĐT & T-VAN (`tvan_einvoice_connector.ts`):** Chuẩn hóa đấu nối Viettel SInvoice, MISA meInvoice/mTax, VNPT Invoice, BKAV eHoadon/TVAN qua biến môi trường (`--mode mock` an toàn mặc định, `--mode live` dùng token thật của doanh nghiệp) và đóng gói manifest SHA-256 phục vụ ký số.

## Điểm mới pháp lý năm 2026 được tích hợp sẵn
- **Bãi bỏ Lệ phí môn bài từ `01/01/2026`** (Khoản 7 Điều 10 **Nghị quyết `198/2025/QH15`**).
- **Thuế GTGT (Luật `48/2024/QH15`, NĐ `181/2025/NĐ-CP`, NĐ `174/2025/NĐ-CP`):** Ngưỡng thanh toán không dùng tiền mặt **từ `5.000.000 đ` trở lên**, giảm VAT `10% -> 8%` đến hết `31/12/2026`.
- **Thuế TNDN (Luật `67/2025/QH15`, NĐ `320/2025/NĐ-CP`, NQ `198/2025/QH15`):** Thuế suất `15% / 17% / 20%`, miễn 3 năm đầu cho DNNVV đăng ký mới.
- **Thuế TNCN (Luật `109/2025/QH15`, NQ `110/2025/UBTVQH15`):** Giảm trừ **15.500.000 đ/tháng** (bản thân), **6.200.000 đ/tháng** (người phụ thuộc) và biểu lũy tiến **5 bậc mới**.
- **Chế độ kế toán:** **Thông tư `99/2025/TT-BTC`** (thay thế TT 200 từ `01/01/2026`) và **Thông tư `133/2016/TT-BTC`**.

## Cài đặt

```bash
git clone https://github.com/vbc-official/vn-corporate-tax.git
cd vn-corporate-tax
```

- **Antigravity Plugin:** Chép thư mục `vn-corporate-tax/` vào `%USERPROFILE%\.gemini\config\plugins\vn-corporate-tax\` (Windows) hoặc `~/.gemini/config/plugins/vn-corporate-tax/` (macOS/Linux).
- **Standalone Skill (Antigravity / Claude Code / Gemini CLI / Codex / Cursor):** Chép `skills/vn-corporate-tax/` vào `.agents/skills/vn-corporate-tax` hoặc `.claude/skills/vn-corporate-tax`.

## Quy trình chạy nhanh End-to-End

```bash
# 1. Đọc & bóc tách thư mục/ZIP XML từ hoadondientu.gdt.gov.vn sang CSV chuẩn
python skills/vn-corporate-tax/scripts/gdt_einvoice_ingest.py --input skills/vn-corporate-tax/templates/gdt-xml-samples --profile skills/vn-corporate-tax/templates/tax-profile.sample.json --out-csv invoices-out.csv

# 2. Đối soát GTGT & tính chỉ tiêu [21]..[43]
node skills/vn-corporate-tax/scripts/vat-reconcile.cjs --invoices invoices-out.csv --carryover 2500000

# 3. Xuất thẳng Tờ khai XML chuẩn HTKK (01/GTGT, 05/KK-TNCN, 03/TNDN)
python skills/vn-corporate-tax/scripts/htkk_xml_exporter.py --form 01/GTGT --profile skills/vn-corporate-tax/templates/tax-profile.sample.json --period Q4/2026 --period-type Q --invoices invoices-out.csv --output 01_GTGT.xml
python skills/vn-corporate-tax/scripts/htkk_xml_exporter.py --form 05/KK-TNCN --profile skills/vn-corporate-tax/templates/tax-profile.sample.json --period Q4/2026 --period-type Q --payroll skills/vn-corporate-tax/templates/payroll-sample.csv --output 05_KK_TNCN.xml

# 4. Kiểm định XML trước khi tải lên thuedientu.gdt.gov.vn hoặc mở bằng iTaxViewer
node skills/vn-corporate-tax/scripts/htkk_xml_validator.cjs --xml 01_GTGT.xml
node skills/vn-corporate-tax/scripts/htkk_xml_validator.cjs --xml 05_KK_TNCN.xml

# 5. Đóng gói & chuẩn bị ký số qua API HĐĐT / T-VAN (chế độ mock an toàn)
node skills/vn-corporate-tax/scripts/tvan_einvoice_connector.ts --action prepare-submission --xml 01_GTGT.xml --provider sinvoice --mode mock
```

## Lưu ý pháp lý & Bảo mật
- Bộ công cụ **không tự vượt CAPTCHA, OTP hay ký USB Token thay người nộp thuế**. Sau khi xuất và kiểm định file `.xml`, kế toán mở kiểm tra trên **iTaxViewer** / **HTKK** hoặc tải lên `thuedientu.gdt.gov.vn` để ký số hợp lệ.
- Tuyệt đối không đưa file chứa MST thật, hóa đơn thật, bảng lương thật hoặc API Token lên kho mã công khai.

## Giấy phép
Phát hành theo giấy phép **[MIT License](./LICENSE)** - Copyright (c) 2026 Cộng đồng Doanh nghiệp Việt Nam (VBC).
