# Kết nối Dữ liệu Hóa đơn điện tử, API T-VAN & Xuất Tờ khai XML Chuẩn HTKK / eTax

## 1. Luồng liên kết dữ liệu hợp pháp với Cơ quan Thuế (Cập nhật 2026)

1. **Nguồn dữ liệu đầu vào chính thức:**
   - **Tải trực tiếp từ Cổng Hóa đơn điện tử (`hoadondientu.gdt.gov.vn`):** Doanh nghiệp tra cứu hóa đơn mua vào / bán ra theo kỳ, tải gói `.zip` hoặc thư mục `.xml` chuẩn Quyết định `1450/QĐ-TCT` & `1510/QĐ-TCT` (NĐ `123/2020/NĐ-CP` & NĐ `70/2025/NĐ-CP`).
   - **Kết nối API Nhà cung cấp HĐĐT / T-VAN:** Đấu nối qua REST API chính thức của Viettel SInvoice, MISA meInvoice/mTax, VNPT Invoice, BKAV eHoadon/TVAN bằng token của doanh nghiệp (`TAX_PROVIDER_BASE_URL`, `TAX_PROVIDER_TOKEN`).
2. **Xử lý vòng đời hóa đơn & Đối soát tự động (`gdt_einvoice_ingest.py` + `vat-reconcile.cjs`):**
   - Phân loại `PURCHASE` / `SALE` theo `NBan/MST` và `NMua/MST`.
   - Loại bỏ hóa đơn bị thay thế (`TTHDLQuan/TCHDon = 1`) hoặc hóa đơn hủy để tránh cộng trùng.
   - Giữ nguyên giá trị điều chỉnh tăng/giảm (`TCHDon = 2`) và kiểm tra chữ ký số `DSCKS/NBan`.
   - Tự động phát hiện hóa đơn mua vào trả tiền mặt (`HTTToan = TM`) đơn lẻ hoặc cộng dồn trong ngày `>= 5.000.000 đ` (đã gồm VAT) để loại khấu trừ GTGT và chuyển sang chỉ tiêu `B4` của tờ khai `03/TNDN`.
3. **Xuất & Kiểm định Tờ khai XML chuẩn `HSoThueDTu` (`htkk_xml_exporter.py` + `htkk_xml_validator.cjs`):**
   - Sinh file `.xml` namespace `http://kekhaithue.gdt.gov.vn/TKhaiThue` tương thích trực tiếp với **HTKK 5.x**, **iTaxViewer** và **Cổng Thuế điện tử (`thuedientu.gdt.gov.vn`)**:
     - `01/GTGT` (`maTKhai="842"`, kèm Phụ lục giảm thuế `8%` NĐ `174/2025/NĐ-CP`).
     - `05/KK-TNCN` (`maTKhai="864"`).
     - `03/TNDN` (`maTKhai="892"`).
   - Kiểm tra chéo toàn bộ đẳng thức toán học trước khi ký số.

## 2. Ranh giới bảo mật & Ký số bắt buộc

- **Không tự vượt CAPTCHA / OTP / VNeID:** Kế toán đăng nhập cổng `thuedientu.gdt.gov.vn` (hoặc qua phần mềm T-VAN), tải file `.xml` đã kiểm định lên, kiểm tra bằng iTaxViewer và bấm **Ký điện tử** bằng USB Token (PKCS#11 / eTax Signer) hoặc SmartCA.
- **Lưu trữ chứng từ:** Luôn lưu đủ file `.xml` tờ khai đã ký nộp và **02 thông báo điện tử** (*Thông báo tiếp nhận* và *Thông báo chấp nhận hồ sơ khai thuế*) từ Cơ quan thuế.
