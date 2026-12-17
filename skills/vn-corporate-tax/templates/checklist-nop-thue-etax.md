# Checklist Kiểm Tra Trước Khi Nộp Tờ Khai Thuế Trên HTKK & eTax

## 1. Kiểm tra trước khi nhập HTKK
- [ ] Đã cài phiên bản **HTKK mới nhất** tương thích quy định 2026.
- [ ] Đã đối chiếu bảng kê hóa đơn mua vào / bán ra với Cổng `https://hoadondientu.gdt.gov.vn`.
- [ ] Đã loại khỏi khấu trừ `[25]` (và ghi nhận loại chi phí `B4`) mọi hóa đơn mua vào đơn lẻ hoặc **cộng dồn cùng NCC trong ngày `≥ 5.000.000 đ` (gồm VAT)** thanh toán bằng tiền mặt.
- [ ] Chỉ tiêu `[22]` trên `01/GTGT` khớp đúng **Chỉ tiêu `[43]`** tờ khai chính thức kỳ trước liền kề.
- [ ] Nếu có hàng hóa/dịch vụ chịu thuế `8%` (NĐ `174/2025/NĐ-CP`), đã chọn đúng **Phụ lục giảm thuế GTGT** đi kèm `01/GTGT`.
- [ ] Bảng lương `05/KK-TNCN` đã áp dụng đúng mức giảm trừ **`15.500.000 đ`** (bản thân), **`6.200.000 đ`** (người phụ thuộc) và **biểu 5 bậc mới** (2026); đã lưu bản gốc `08/CK-TNCN` cho các cá nhân vãng lai miễn khấu trừ.

## 2. Kết xuất XML & Kiểm tra trên iTaxViewer
- [ ] Bấm **`Kiểm tra`** trên HTKK (0 lỗi báo đỏ) → **`Ghi`** → **`Kết xuất XML`**.
- [ ] Mở file `.xml` bằng **iTaxViewer**, kiểm tra lại: MST, Tên công ty, Kỳ tính thuế, Lần đầu / Bổ sung, các chỉ tiêu tổng hợp (`[40]`, `[43]`, `[29]`).

## 3. Nộp trên Cổng Thuế Điện Tử (`thuedientu.gdt.gov.vn`)
- [ ] Cắm **USB Token** còn hạn chữ ký số, đăng nhập đúng tài khoản nộp thuế (`<MST>-ql`).
- [ ] Vào `Khai thuế` → `Nộp tờ khai XML` → chọn đúng file `.xml` vừa kết xuất → Ký điện tử → Nộp tờ khai.
- [ ] Vào `Tra cứu` → `Thông báo khai thuế`, kiểm tra đã nhận đủ **02 thông báo**:
  1. *Thông báo tiếp nhận hồ sơ khai thuế điện tử*.
  2. *Thông báo chấp nhận hồ sơ khai thuế điện tử*.
- [ ] Nếu phát sinh thuế phải nộp: vào `Nộp thuế` → `Lập giấy nộp tiền`, kiểm tra đúng **Tiểu mục NSNN**:
  - Thuế GTGT: **`1701`**
  - Thuế TNDN: **`1052`**
  - Thuế TNCN từ tiền lương, tiền công: **`1001`**
- [ ] Lưu trữ file `.xml` + Thông báo chấp nhận + Giấy nộp tiền vào thư mục hồ sơ thuế theo từng kỳ (`ho-so-thue/2026-Q.../`) để phục vụ thanh/kiểm tra thuế.
