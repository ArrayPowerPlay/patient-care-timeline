# patient-care-timeline

Dashboard giúp bác sĩ và nhân viên y tế xem lịch sử chăm sóc, nhập viện, xuất viện của từng bệnh nhân đang nằm viện.
Đây là bản cải tiến của dashboard Chapter 14 (*The Big Book of Dashboards*) theo đúng đề xuất trong slide của nhóm.

- Slide gốc: `/mnt/d/Studying Materials/Trực quan hóa/Khung_slide_Chapter14_ban_du_DA_SUA (1).pptx`. Slide cải tiến: 14, 17, 18, 19, 21, 22.
- Việc cần làm: xem `TASKS.md`.
- File này ghi các quyết định đã chốt. Nếu khác slide thì theo file này.

## Nguyên tắc
- Mỗi bệnh nhân một dòng, mỗi sự kiện một chấm. Không gộp mất sự kiện nào.
- Chỉ có **4 loại sự kiện**. Không chia nhỏ nhập viện thành cấp cứu/theo lịch hay loại nào khác, kể cả trong dữ liệu và bảng chi tiết.
- Giao diện tiếng Việt (mặc định) và tiếng Anh, đổi bằng nút EN/VI cùng tông xanh, nằm trên thanh đầu trang giữa "Quản trị" và tên tài khoản. Không thêm tính năng ngoài phạm vi khi chưa hỏi người dùng.
- Dữ liệu là giả lập, phải ghi rõ trên giao diện (ở cuối trang, không đặt nhãn trên đầu trang). Không dùng logo NHS.

## Ký hiệu (màu slide 21 + hình slide 22)
| Sự kiện | Hình | Màu |
|---|---|---|
| Nhập viện | ▲ | `#CC3311` |
| Xuất viện | ▼ | `#6699CC` |
| Chăm sóc thể chất | ● | `#AADDF5` |
| Chăm sóc tâm thần | ■ | `#C8C8C8` |

Màu giao diện: xanh lá `#377D27` (đậm hơn sách) cho thanh đầu trang và lựa chọn đang bật, xanh nhạt `#E8F3E4` cho nền tiêu đề. Đỏ chỉ dành cho ý nghĩa lâm sàng, khung phóng to, lỗi và nút xoá; không thêm màu nhấn khác. Mọi nút phải đọc rõ cả lúc thường, khi rê chuột và khi bị khoá.

Nhập viện phải luôn nổi bật nhất, kể cả với người mù màu. Khi đè nhau, thứ tự từ trên xuống: ▲, ▼, ■, ●.

## Hành vi đã chốt

### Bố cục
- Hai tầng, mỗi tầng có một ô số lớn: tầng trên là người nhập viện trong N ngày qua (mặc định 1), tầng dưới là người nhập viện trước đó và còn nằm viện.
- Cột: Số lần nhập viện, LOS, Bệnh nhân, Dịch vụ hiện tại, dòng thời gian. Không có cột "Tái nhập sau".

### Bộ lọc
- Khu vực, Nhóm, Phòng khám, Bệnh viện, Nhập viện trong N ngày.
- ICT chăm sóc trong 30/60/90 ngày (mặc định 30).
- "Số lần nhập viện từ" (đặt dưới "Ưu tiên theo"): người dùng tự nhập số, chỉ hiện bệnh nhân có từ bấy nhiêu lần trở lên trong khung đang chọn. Bỏ trống là tất cả (mặc định).
- Nút "Lưu làm mặc định" (lưu theo tài khoản) và "Đặt lại".

### Số lần nhập viện và thứ tự ưu tiên
- Đếm **tất cả ▲** trong khung 5 hoặc 12 tháng đang chọn, tính cả lần đang nằm. Tên cột ghi rõ khung: "Số lần nhập viện (5 tháng)".
- Kéo khung phóng to **không** làm đổi số này hay thứ tự bệnh nhân.
- Từ 3 lần trở lên thì tô đỏ.
- Bác sĩ tự chọn bằng nút "Ưu tiên theo: [Số lần nhập viện] [LOS]". Xếp giảm dần; nếu bằng nhau thì xét cột còn lại. Lần đầu đăng nhập để Số lần nhập viện. Lựa chọn lưu theo tài khoản.

### Dòng thời gian
- Nút 5 tháng (mặc định) / 12 tháng. Dải tổng quan ở trên: kéo ngang ở bất kỳ đâu để vẽ khung đỏ phóng to đúng đoạn đó, bấm một chỗ thì xem 30 ngày quanh đó. Đã phóng to thì có nút "Cũ hơn" / "Mới hơn" và kéo được khung hay hai tay nắm.
- Ngoặc dưới dòng nối ▲ với ▼ của cùng đợt, ghi số ngày. Nhập và xuất cùng ngày thì ghi số giờ, không ghi "0 ngày".
- Đợt thiếu ngày xuất viện (như Patient 103): không vẽ ngoặc, không ghi chú gì.
- Số lần chăm sóc ghi trên từng giai đoạn (trước, trong, sau khi nằm viện), dạng `5 ● / 3 ■`, chữ nhỏ và sát nhau, căn chính giữa hai mốc nhập/xuất viện (quãng trước lần nhập đầu tiên thì căn giữa các chấm). Chỉ có một loại thì chỉ ghi loại đó.
- Giai đoạn ở nhà sau xuất viện mà không có lần chăm sóc nào thì ghi `0` màu đỏ. Trong viện không có lần nào thì để trống (theo slide 19).
- Dấu `*` khi giai đoạn bị mốc đầu khung xem cắt.

### Nhiều sự kiện trong một ngày
- Ký hiệu to hơn một chút, số sự kiện trong ngày nằm trọn bên trong ký hiệu và mờ hơn các số khác.
- Hover (hoặc chạm) hiện khung nhỏ chỉ gồm ký hiệu + giờ, tăng dần từ trên xuống. Bấm vào một dòng thì mở đúng sự kiện đó.

### Bảng chi tiết
Trượt ra từ bên phải, đồng bộ màu và ký hiệu với dashboard. Có nút sự kiện trước/sau và "Mở trang riêng" (URL riêng, in được).

| Loại | Nội dung |
|---|---|
| Chung | Mã bệnh nhân, tuổi, giới tính, dị ứng, bệnh nền, ngày giờ, người phụ trách |
| ▲ Nhập viện | Bệnh viện, khoa, lý do, triệu chứng, chẩn đoán, sinh hiệu, số ngày từ lần xuất viện trước (cảnh báo nếu dưới 30) |
| ▼ Xuất viện | Số ngày nằm, chẩn đoán ra viện, thuốc, nơi về, lịch hẹn, đã có chăm sóc nối tiếp chưa |
| ● Thể chất | Nơi khám, thời lượng, sinh hiệu, việc đã làm, ghi chú, lần hẹn tới |
| ■ Tâm thần | Tại nhà/nội trú, tâm trạng, nhận thức, mức nguy cơ, kế hoạch |

### Ngôn ngữ
- Dịch cả giao diện, nội dung hồ sơ lẫn thông báo lỗi; họ tên giữ nguyên, chỉ đổi chức danh (BS., ĐD.) và tên hiển thị trùng tên vai trò ("Quản trị viên"). Cơ sở dữ liệu chỉ lưu tiếng Việt, frontend dịch khi hiển thị.
- Lựa chọn lưu theo trình duyệt (không theo tài khoản) vì trang đăng nhập cũng cần.
- Thêm câu chữ mới thì thêm bản tiếng Anh vào `frontend/src/i18n/`: `en-ui.ts` cho giao diện, `en-data.json` cho dữ liệu và lỗi từ backend. TypeScript và pytest sẽ báo nếu thiếu.
- Ngày tháng cả hai thứ tiếng đều là ngày/tháng/năm.

### Tài khoản
- Quản trị viên tạo sẵn ở màn hình `/quan-tri` (hoặc bằng lệnh), không có tự đăng ký. Khi tạo phải nhập mật khẩu hai lần. Mọi tài khoản xem được tất cả bệnh nhân.
- Lưu theo tài khoản: bộ lọc, cột ưu tiên, khung 5/12 tháng.
- Mật khẩu được băm, phiên tự hết hạn, API bệnh nhân bắt buộc đăng nhập.

## Dữ liệu giả lập
- 500 bệnh nhân (200 người ban đầu giữ nguyên, thêm 300 người mã 251-625), sinh từ seed cố định, có ít nhất 12 tháng lịch sử, tất cả đang nằm viện.
- Ngày hiện tại của dữ liệu cố định là **19/07/2016** (suy từ hình gốc: nhập 18/07 thì LOS = 1). Không dùng ngày của máy.
- Số người ở hai tầng lấy theo dữ liệu tự sinh, không cần khớp 14 / 124 của sách. Mốc ICT 30 < 60 < 90 ngày, và ở mốc 90 ngày phải thấy đủ 500 người.
- Triệu chứng, chẩn đoán, sinh hiệu, thuốc phải khớp với bệnh: tim mạch, hô hấp, tiểu đường, thận, đột quỵ, gãy xương, nhiễm trùng, sa sút trí tuệ, trầm cảm…
- Ca khó phải có: nhiều sự kiện một ngày, nhập và xuất cùng ngày, xuất rồi tái nhập cùng ngày, nhập viện 5-6 lần, chăm sóc hằng ngày.
- Ba ca dựng theo slide (ngày ước lượng từ slide 17 và 19, năm 2016):

| Bệnh nhân | Các đợt nằm viện | Chăm sóc |
|---|---|---|
| 64 | 13/04 → 04/05 (21 ngày); 18/07 → nay | 22 ● trước đợt đầu, 73 ● giữa hai đợt |
| 103 | 27/03 → 06/04 (10); 09/04 → thiếu ngày xuất; 26/04 → 03/05 (7); 07/06 → 13/06 (6); 18/07 → nay | ● rải rác giữa các đợt |
| 191 | 11/06 → 11/07 (30); 18/07 → nay | 10 ● trước đợt đầu, 3 ■ trong viện, 0 lần giữa hai đợt |

## Công nghệ
- `backend/`: FastAPI + SQLite, quản lý thư viện bằng **uv** (`pyproject.toml` + `uv.lock`, không dùng `requirements.txt`).
- `frontend/`: React + TypeScript + Vite, D3 cho thang đo và khung kéo, vẽ bằng SVG.
- Kiểm thử: pytest, Vitest, Playwright.

## Quy ước
- README có hai bản: `README.md` (tiếng Việt) và `README.en.md` (tiếng Anh). Sửa bản nào thì sửa luôn bản kia.
- Mỗi file có chú thích mục đích ở đầu; mỗi class và hàm đều có mô tả.
- Không thêm tên agent làm đồng tác giả trong commit.
- Sửa lỗi thì tái hiện lỗi như người dùng thật trước, rồi mới sửa.
- Yêu cầu chưa rõ thì hỏi trước khi làm.
