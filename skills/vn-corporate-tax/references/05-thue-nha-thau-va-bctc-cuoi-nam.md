# Thuế Nhà Thầu (`01/NTNN`), Chế Độ Kế Toán 2026 & Nộp eTax

## 1. Thuế Nhà Thầu Nước Ngoài (`01/NTNN` - Thông tư `103/2014/TT-BTC`)
Doanh nghiệp Việt Nam mua dịch vụ phần mềm, máy chủ đám mây (Cloud/SaaS), bản quyền, quảng cáo trực tuyến (Google, Meta, TikTok…), tư vấn từ tổ chức/cá nhân nước ngoài cần lưu ý:
1. **Kiểm tra trạng thái đăng ký thuế của Nhà cung cấp nước ngoài (NCCNN):**
   - Tra cứu danh sách NCCNN đã đăng ký trực tiếp tại Việt Nam trên Cổng `https://etaxvn.gdt.gov.vn` (Cổng thông tin dành cho NCCNN).
   - Nếu NCCNN **đã đăng ký và tự kê khai nộp thuế** tại Việt Nam (và có hóa đơn/chứng từ phù hợp): doanh nghiệp Việt Nam không phải khấu trừ nộp thay `01/NTNN`.
   - Nếu NCCNN **chưa đăng ký thuế** tại Việt Nam: doanh nghiệp Việt Nam **bắt buộc phải khấu trừ, kê khai (`Mẫu 01/NTNN`) và nộp thay** trong vòng **10 ngày** kể từ ngày thanh toán (hoặc đăng ký khai theo tháng nếu phát sinh thường xuyên).
2. **Tỷ lệ thuế nhà thầu phổ biến cho dịch vụ số / quảng cáo / phần mềm (phương pháp trực tiếp):**
   - **Dịch vụ thông thường / quảng cáo / cloud hosting:** Thuế GTGT **5%** + Thuế TNDN **5%**.
   - **Bản quyền phần mềm / chuyển giao quyền sở hữu trí tuệ:** Miễn GTGT (hoặc theo phân loại phần mềm tại Việt Nam) + Thuế TNDN **10%**.
   - **Quy đổi giá NET → GROSS** *(khi hợp đồng quy định giá bên nước ngoài thực nhận chưa bao gồm thuế VN)*:
     $$\text{Doanh thu tính TNDN} = \frac{\text{Giá NET}}{1 - \text{Tỷ lệ TNDN}}, \qquad \text{Thuế TNDN} = \text{DT tính TNDN} \times \text{Tỷ lệ TNDN}$$
     $$\text{Doanh thu tính GTGT} = \frac{\text{Giá NET} + \text{Thuế TNDN}}{1 - \text{Tỷ lệ GTGT}}, \qquad \text{Thuế GTGT} = \text{DT tính GTGT} \times \text{Tỷ lệ GTGT}$$
   - *(Lưu ý: Nếu doanh nghiệp không khấu trừ nộp thay `01/NTNN`, phần chi phí mua dịch vụ nước ngoài đó có thể bị loại khỏi chi phí được trừ TNDN).*

---

## 2. Chế độ Kế toán & Bộ Báo cáo Tài chính Năm 2026

| Tiêu chí | Thông tư `99/2025/TT-BTC` *(Mới)* | Thông tư `133/2016/TT-BTC` |
| :--- | :--- | :--- |
| **Đối tượng áp dụng** | Mọi doanh nghiệp (thay thế hoàn toàn **TT `200/2014/TT-BTC`** từ **`01/01/2026`**) | Doanh nghiệp nhỏ và vừa (DNNVV) nếu lựa chọn áp dụng |
| **Điểm mới nổi bật 2026** | Tinh gọn hệ thống TK (bỏ TK `161`, `441`, `611`, `631`; bổ sung TK `215`, `332`…); tăng quyền tự thiết kế chứng từ/sổ theo quy chế nội bộ; bổ sung **`S63-DN` (Sổ chi tiết thuế GTGT được miễn giảm)** | Hệ thống tài khoản gọn nhẹ dành riêng cho DNNVV |
| **Thành phần Bộ BCTC năm** | Bảng cân đối kế toán (`B01-DN`), Kết quả HĐKD (`B02-DN`), Lưu chuyển tiền tệ (`B03-DN`), Thuyết minh BCTC (`B09-DN`) | Tình hình tài chính (`B01a/b-DNN`), Kết quả HĐKD (`B02-DNN`), Lưu chuyển tiền tệ (`B03-DNN` - khuyến khích), Thuyết minh (`B09-DNN`) |

### Đối chiếu 4 điểm trước khi nộp BCTC (hạn `31/03`)
1. Tổng doanh thu trên `B02` khớp với tổng doanh thu bán ra trên **4 quý / 12 tháng Tờ khai `01/GTGT`** (chênh lệch nếu có phải giải trình rõ, VD: doanh thu tài chính, chênh lệch thời điểm xuất hóa đơn).
2. Số dư cuối kỳ **`TK 133`** (Thuế GTGT được khấu trừ) khớp với **Chỉ tiêu `[43]`** trên tờ khai `01/GTGT` kỳ cuối cùng của năm (Quý 4 hoặc Tháng 12).
3. Số dư **`TK 3331`** (Thuế GTGT phải nộp) khớp với Chỉ tiêu `[40]` chưa nộp tính đến `31/12`.
4. Tổng quỹ lương phát sinh trên `TK 334` đối chiếu hợp lý với Tổng TNCT trên Tờ khai Quyết toán **`05/QTT-TNCN`**.

---

## 3. Quy trình HTKK XML → Nộp Cổng Thuế Điện Tử (`thuedientu.gdt.gov.vn`)
1. **Cập nhật HTKK phiên bản mới nhất** (tương thích Luật 2025/2026 và mẫu biểu TT `80/2021/TT-BTC`).
2. **Nhập số liệu đã đối soát** từ các script `vat-reconcile.cjs`, `pit-payroll-calc.cjs`, `cit-estimator.cjs` vào đúng mẫu tờ khai trên HTKK.
3. Bấm **`Kiểm tra`** trên HTKK (đảm bảo không còn ô báo đỏ), bấm **`Ghi`**, sau đó chọn **`Kết xuất XML`**.
4. Mở file `.xml` bằng phần mềm **iTaxViewer** để đọc lại toàn bộ chỉ tiêu lần cuối.
5. Cắm **USB Token chữ ký số**, đăng nhập `https://thuedientu.gdt.gov.vn` (tài khoản `<MST>-ql` hoặc tài khoản thuế điện tử doanh nghiệp), vào **`Khai thuế` → `Nộp tờ khai XML`**, ký điện tử và nộp.
6. Vào **`Tra cứu` → `Thông báo khai thuế`**: chỉ coi là hoàn tất hợp lệ khi đã nhận đủ **02 thông báo** của Cơ quan thuế (*Thông báo Tiếp nhận* và *Thông báo Chấp nhận hồ sơ khai thuế*).
7. Nếu có phát sinh tiền thuế phải nộp (`[40] > 0`, `[29] > 0` hoặc tạm nộp TNDN): vào **`Nộp thuế` → `Lập giấy nộp tiền`** (kiểm tra chính xác **Tiểu mục NSNN**: GTGT `1701`, TNDN `1052`, TNCN từ tiền lương `1001`, Thuế nhà thầu GTGT `1701` / TNDN `1052`).
