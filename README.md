# VN Corporate Tax - Hỗ trợ Khai báo Thuế Doanh nghiệp Việt Nam (Chuẩn 2026)

Bộ công cụ dòng lệnh (Node.js thuần, không phụ thuộc thư viện ngoài) và AI Skill (`SKILL.md`) dành cho Antigravity, Claude Code, Gemini CLI, Cursor… giúp kế toán và chủ doanh nghiệp **lập lịch nghĩa vụ thuế, đối soát hóa đơn điện tử, tính toán và kiểm tra số liệu tờ khai** trước khi nhập lên HTKK và nộp qua Cổng Thuế điện tử (`thuedientu.gdt.gov.vn`).

## Điểm mới pháp lý năm 2026 được tích hợp sẵn
- **Bãi bỏ Lệ phí môn bài từ `01/01/2026`** theo Khoản 7 Điều 10 **Nghị quyết `198/2025/QH15`** (không nộp tờ khai `01/LPMB` và tiền môn bài từ 2026).
- **Thuế GTGT (Luật `48/2024/QH15`, NĐ `181/2025/NĐ-CP`, NĐ `174/2025/NĐ-CP`):**
  - Ngưỡng bắt buộc thanh toán không dùng tiền mặt **từ `5.000.000 đồng` trở lên (đã gồm GTGT)**, bao gồm cộng dồn nhiều hóa đơn cùng người bán trong cùng một ngày.
  - Chính sách giảm 2% thuế suất GTGT (`10% → 8%`) đến hết **`31/12/2026`**.
- **Hóa đơn điện tử (NĐ `70/2025/NĐ-CP` sửa đổi NĐ `123/2020/NĐ-CP`):** Thời điểm lập hóa đơn hàng hóa, dịch vụ, xuất khẩu và quy trình xử lý hóa đơn sai sót.
- **Thuế TNDN (Luật `67/2025/QH15`, NĐ `320/2025/NĐ-CP`, NQ `198/2025/QH15`):**
  - 3 bậc thuế suất theo tổng doanh thu năm: **15%** (`≤ 3 tỷ`), **17%** (`> 3 – 50 tỷ`), **20%** (`> 50 tỷ`).
  - **Miễn thuế TNDN 03 năm** kể từ ngày cấp GCN ĐKDN lần đầu cho DNNVV đăng ký mới; miễn 2 năm + giảm 50% trong 4 năm tiếp theo cho DN khởi nghiệp đổi mới sáng tạo.
  - Ngưỡng chi phí được trừ thanh toán không dùng tiền mặt **`≥ 5.000.000 đồng`** (kể cả gộp trong ngày) và quy tắc tạm nộp 4 quý `≥ 80%`.
- **Thuế TNCN (Luật `109/2025/QH15`, NQ `110/2025/UBTVQH15`):**
  - Mức giảm trừ gia cảnh mới từ kỳ tính thuế 2026: **15.500.000 đ/tháng** (bản thân) và **6.200.000 đ/tháng** (mỗi người phụ thuộc).
  - **Biểu thuế lũy tiến từng phần 5 bậc mới:** `≤ 10tr (5%)`, `10–30tr (10%)`, `30–60tr (20%)`, `60–100tr (30%)`, `> 100tr (35%)`.
- **Quản lý thuế & Kế toán:** Thời hạn khai bổ sung **05 năm** và sử dụng CCCD 12 số làm MST cá nhân (**Luật Quản lý thuế `108/2025/QH15`**, hiệu lực `01/07/2026`); Chế độ kế toán doanh nghiệp mới (**Thông tư `99/2025/TT-BTC`** thay thế TT `200/2014/TT-BTC`, hiệu lực `01/01/2026`) và **Thông tư `133/2016/TT-BTC`**.

## Cài đặt

**Tải nhanh:** [Bản phát hành mới nhất (v1.0.0)](https://github.com/vbc-official/vn-corporate-tax/releases/latest), hoặc clone:

```bash
git clone https://github.com/vbc-official/vn-corporate-tax.git
```

### Antigravity (dạng Plugin)
Chép toàn bộ thư mục `vn-corporate-tax/` vào:
- Windows: `%USERPROFILE%\.gemini\config\plugins\vn-corporate-tax\`
- macOS / Linux: `~/.gemini/config/plugins/vn-corporate-tax/`

### Antigravity / Claude Code / Gemini CLI / Cursor (dạng Skill độc lập)
Chép thư mục `skills/vn-corporate-tax/` vào thư mục skills tương ứng (`~/.gemini/config/skills/`, `~/.claude/skills/`, hoặc `.claude/skills/` trong dự án).

## Công cụ CLI đi kèm (Yêu cầu Node.js 18+)

```bash
# 1. Lập lịch nghĩa vụ thuế năm 2026 (tự động dời ngày nghỉ/lễ)
node skills/vn-corporate-tax/scripts/tax-calendar.cjs --year 2026 --config skills/vn-corporate-tax/templates/tax-profile.sample.json

# 2. Đối soát hóa đơn điện tử & tính chỉ tiêu [21]..[43] Tờ khai 01/GTGT
node skills/vn-corporate-tax/scripts/vat-reconcile.cjs --invoices skills/vn-corporate-tax/templates/invoices-sample.csv --carryover 2500000

# 3. Tính thuế TNCN biểu 5 bậc (2026) & tổng hợp chỉ tiêu 05/KK-TNCN
node skills/vn-corporate-tax/scripts/pit-payroll-calc.cjs --payroll skills/vn-corporate-tax/templates/payroll-sample.csv

# 4. Ước tính thuế TNDN (15%/17%/20%, ưu đãi NQ 198) & kiểm tra tạm nộp >= 80%
node skills/vn-corporate-tax/scripts/cit-estimator.cjs --revenue 2400000000 --expenses 1950000000 --non-deductible 12000000 --license-date 2026-04-01 --tax-year 2026 --is-sme true --q1-paid 0 --q2-paid 0 --q3-paid 0 --q4-paid 0
```

## Lưu ý pháp lý
Bộ công cụ này hỗ trợ tính toán, đối soát và chuẩn hóa dữ liệu kế toán — thuế, **không thay thế tư vấn thuế chuyên sâu hoặc đại lý thuế có chứng chỉ hành nghề**. Doanh nghiệp tự chịu trách nhiệm kiểm tra lại chứng từ gốc trước khi kết xuất XML từ HTKK và ký số nộp lên Cổng Thuế điện tử. Tuyệt đối không đưa file chứa MST thật, hóa đơn thật hoặc bảng lương nhân sự lên kho mã công khai.

## Giấy phép
Phát hành theo giấy phép **[MIT License](./LICENSE)** — Copyright (c) 2026 Cộng đồng Doanh nghiệp Việt Nam.
