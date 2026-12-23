# TASKS

Trạng thái: **đã làm xong**. Chi tiết hành vi nằm trong `CLAUDE.md`, cách chạy nằm trong `README.md`.

## 0. Xác nhận trước khi code
Người dùng đã xác nhận cả ba điểm:
- [x] Bộ lọc lần đầu đăng nhập là "Tất cả" (để thấy đủ mọi bệnh nhân), không đặt sẵn theo đội.
- [x] Số lần chăm sóc từng giai đoạn tính theo khung 5/12 tháng, không đổi khi kéo khung phóng to.
- [x] Người dùng đã yêu cầu có màn hình quản trị: làm ở `/quan-tri`, vẫn giữ lệnh tạo tài khoản.

## 1. Khung dự án
- [x] Tạo `backend/` bằng uv và `frontend/` bằng Vite.
- [x] `.gitignore` (gồm file SQLite, `.env`), `README.md` hướng dẫn cài và chạy.
- [x] Frontend gọi được một API thử của backend.

## 2. Dữ liệu giả lập
- [x] Thiết kế bảng: bệnh nhân, đợt nằm viện, sự kiện, tài khoản, phiên đăng nhập, cài đặt đã lưu.
- [x] Viết bộ sinh 200 bệnh nhân với seed cố định, nội dung y khoa khớp theo từng bệnh.
- [x] Dựng Patient 64, 103, 191 theo bảng trong `CLAUDE.md`.
- [x] Test: số người tăng dần theo mốc 30 / 60 / 90 ngày và đủ 200 ở mốc 90, có đủ ca khó, chạy lại cho kết quả y hệt.
- [x] Test: không có đợt nằm viện chồng nhau, xuất viện luôn sau nhập viện.

## 3. Đăng nhập và API
- [x] Đăng nhập, đăng xuất, phiên hết hạn (cookie httpOnly), băm mật khẩu.
- [x] Lệnh tạo tài khoản và vài tài khoản demo.
- [x] API danh sách bệnh nhân kèm sự kiện, API chi tiết sự kiện, API đọc/lưu cài đặt.
- [x] Test: chưa đăng nhập thì không lấy được dữ liệu; cài đặt của hai tài khoản không lẫn nhau.

## 4. Khung dashboard
- [x] Trang đăng nhập, đầu trang, nhãn "Dữ liệu giả lập".
- [x] Thanh bộ lọc, "Lưu làm mặc định", "Đặt lại".
- [x] Hai tầng với ô số lớn và bảng; chú giải đặt phía trên dot plot.
- [x] Cột "Số lần nhập viện (5/12 tháng)", tô đỏ từ 3 lần, nút "Ưu tiên theo".
- [x] Test: thứ tự sắp xếp và xử lý khi bằng nhau, đếm theo khung 5/12 tháng.

## 5. Dòng thời gian
- [x] Vẽ 4 ký hiệu, trục thời gian, thứ tự đè nhau.
- [x] Nút 5/12 tháng và dải tổng quan có khung đỏ kéo để phóng to.
- [x] Ngoặc số ngày/giờ nằm viện.
- [x] Số lần chăm sóc từng giai đoạn: `5 ● / 3 ■`, `0` đỏ, dấu `*`.
- [x] Số nhỏ ở góc chấm và khung hover cho ngày nhiều sự kiện.
- [x] Bấm bắt vào chấm gần nhất khi các chấm quá sát nhau.
- [x] Kiểm tra cuộn và kéo vẫn mượt khi hiện đủ 200 bệnh nhân.

## 6. Bảng chi tiết
- [x] Bảng trượt bên phải với nội dung riêng cho 4 loại sự kiện.
- [x] Nút sự kiện trước/sau, đóng bằng Esc, tô sáng chấm đang xem.
- [x] "Mở trang riêng" có URL riêng và in được.

## 7. Kiểm tra cuối
- [x] Playwright: đăng nhập → lọc → lưu → đăng nhập lại vẫn còn; đổi cột ưu tiên; phóng to; hover ngày nhiều sự kiện → mở đúng chi tiết.
- [x] So Patient 64, 103, 191 trên màn hình với slide 17 và 19.
- [x] Xem thử ở chế độ mù màu đỏ, mù màu lục và đen trắng: ▲ vẫn nổi nhất.
- [x] Thử trên màn hình laptop và máy tính bảng.
- [x] Hoàn thiện `README.md` kèm ảnh chụp dashboard.

## 8. Chỉnh theo góp ý
- [x] Dòng cao hơn, chữ to hơn, các nút đủ tương phản, gọn lại nhãn số lần và số trong ký hiệu.
- [x] Phóng to được đoạn lịch sử bất kỳ; lọc theo số lần nhập viện tự nhập.
- [x] Sửa góc tài khoản, bỏ nhãn "Dữ liệu giả lập" ở đầu trang, nhập lại mật khẩu khi tạo tài khoản.
- [x] Tăng lên 500 bệnh nhân.
- [x] Nút EN/VI đổi ngôn ngữ giao diện và nội dung hồ sơ.
- [x] Làm lại giao diện: thanh đầu trang xanh, đỏ chỉ dành cho ý nghĩa lâm sàng, hai tầng thành khung trắng.
