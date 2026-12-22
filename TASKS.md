# TASKS

Trạng thái: đã bàn xong thiết kế, **chưa có code**. Làm lần lượt từ trên xuống; chi tiết hành vi nằm trong `CLAUDE.md`.

## 0. Xác nhận trước khi code
Các điểm dưới đây do Claude tự chọn, người dùng chưa xác nhận:
- [ ] Bộ lọc lần đầu đăng nhập là "Tất cả" (để thấy đủ 14 / 124), không đặt sẵn theo đội.
- [ ] Số lần chăm sóc từng giai đoạn tính theo khung 5/12 tháng, không đổi khi kéo khung phóng to.
- [ ] Quản trị viên tạo tài khoản bằng lệnh, chưa làm màn hình quản trị.

## 1. Khung dự án
- [ ] Tạo `backend/` bằng uv và `frontend/` bằng Vite.
- [ ] `.gitignore` (gồm file SQLite, `.env`), `README.md` hướng dẫn cài và chạy.
- [ ] Frontend gọi được một API thử của backend.

## 2. Dữ liệu giả lập
- [ ] Thiết kế bảng: bệnh nhân, đợt nằm viện, sự kiện, tài khoản, phiên đăng nhập, cài đặt đã lưu.
- [ ] Viết bộ sinh 200 bệnh nhân với seed cố định, nội dung y khoa khớp theo từng bệnh.
- [ ] Dựng Patient 64, 103, 191 theo bảng trong `CLAUDE.md`.
- [ ] Test: số người 138 / 172 / 200, tầng 14 / 124, có đủ ca khó, chạy lại cho kết quả y hệt.
- [ ] Test: không có đợt nằm viện chồng nhau, xuất viện luôn sau nhập viện.

## 3. Đăng nhập và API
- [ ] Đăng nhập, đăng xuất, phiên hết hạn (cookie httpOnly), băm mật khẩu.
- [ ] Lệnh tạo tài khoản và vài tài khoản demo.
- [ ] API danh sách bệnh nhân kèm sự kiện, API chi tiết sự kiện, API đọc/lưu cài đặt.
- [ ] Test: chưa đăng nhập thì không lấy được dữ liệu; cài đặt của hai tài khoản không lẫn nhau.

## 4. Khung dashboard
- [ ] Trang đăng nhập, đầu trang, nhãn "Dữ liệu giả lập".
- [ ] Thanh bộ lọc, "Lưu làm mặc định", "Đặt lại".
- [ ] Hai tầng với ô số lớn và bảng; chú giải đặt phía trên dot plot.
- [ ] Cột "Số lần nhập viện (5/12 tháng)", tô đỏ từ 3 lần, nút "Ưu tiên theo".
- [ ] Test: thứ tự sắp xếp và xử lý khi bằng nhau, đếm theo khung 5/12 tháng.

## 5. Dòng thời gian
- [ ] Vẽ 4 ký hiệu, trục thời gian, thứ tự đè nhau.
- [ ] Nút 5/12 tháng và dải tổng quan có khung đỏ kéo để phóng to.
- [ ] Ngoặc số ngày/giờ nằm viện.
- [ ] Số lần chăm sóc từng giai đoạn: `5 ● / 3 ■`, `0` đỏ, dấu `*`.
- [ ] Số nhỏ ở góc chấm và khung hover cho ngày nhiều sự kiện.
- [ ] Bấm bắt vào chấm gần nhất khi các chấm quá sát nhau.
- [ ] Kiểm tra cuộn và kéo vẫn mượt khi hiện đủ 200 bệnh nhân.

## 6. Bảng chi tiết
- [ ] Bảng trượt bên phải với nội dung riêng cho 4 loại sự kiện.
- [ ] Nút sự kiện trước/sau, đóng bằng Esc, tô sáng chấm đang xem.
- [ ] "Mở trang riêng" có URL riêng và in được.

## 7. Kiểm tra cuối
- [ ] Playwright: đăng nhập → lọc → lưu → đăng nhập lại vẫn còn; đổi cột ưu tiên; phóng to; hover ngày nhiều sự kiện → mở đúng chi tiết.
- [ ] So Patient 64, 103, 191 trên màn hình với slide 17 và 19.
- [ ] Xem thử ở chế độ mù màu đỏ, mù màu lục và đen trắng: ▲ vẫn nổi nhất.
- [ ] Thử trên màn hình laptop và máy tính bảng.
- [ ] Hoàn thiện `README.md` kèm ảnh chụp dashboard.
