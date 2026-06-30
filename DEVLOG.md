## 2026-06-30

**Đã làm**
- Tối ưu hóa UI/UX cho Popup (Padding, Margin, Bo góc).
- Gỡ bỏ lớp mờ và viền thừa, trả lại hiệu ứng trong suốt (Acrylic) gốc của Electron/Windows.
- Sửa lỗi Translation bị trigger khi click/bôi đen chữ bên trong khung dịch (`MouseHookManager`).
- Thêm hiệu ứng loading `wave-dots` mượt mà.
- Thiết lập hệ thống Project Management theo chuẩn Big Tech.
- **[Task 001]** Sửa lỗi và cập nhật Unit Test cho `TranslationService`.
- **[Task 002]** Thêm mũi tên thả xuống (dropdown arrow) cho nút chọn ngôn ngữ bằng CSS background-image SVG.
- **[Task 003]** Hỗ trợ phím tắt Dịch Nhanh (Nhấn đúp `Ctrl + C`). Tương thích tốt với thao tác bôi đen bằng bàn phím (Ctrl+A / Shift+Arrow) mà không gây xung đột với OS Clipboard. (Đã hoàn thành)
- **[Task 004]** Loại bỏ triệt để tính năng "Dịch tự động khi bôi đen/click đúp chuột" để ngăn chặn 100% thảm họa xung đột với Adobe/Lightshot/Zalo. Chính thức dùng `Nhấn đúp Ctrl+C` làm thao tác chuẩn (giống DeepL/QTranslate).
- **[Task 005]** Viết tài liệu `USER_GUIDE.md` chi tiết để hướng dẫn người dùng cuối cách thao tác chuẩn với ứng dụng.
- **[Task 006]** Áp dụng nguyên tắc Zero-allocation của `agent-os-js` vào React: Triệt tiêu 100% hiện tượng re-render vô ích trong lúc streaming (lưu cache text và cập nhật 1 lần duy nhất khi luồng kết thúc) giúp giải phóng CPU.
- **[Task 007]** Kiến trúc mới: Chuyển đổi công cụ Snipping từ `desktopCapturer` sang `WebRTC` (navigator.mediaDevices.getUserMedia) kết hợp Canvas crop, khắc phục dứt điểm lỗi crash driver trên card đồ họa AMD/NVIDIA. Quản lý đồng bộ IPC 3 bước (Báo chụp -> Capture ẩn -> Hiện màn hình đen) mượt mà.
- **[Task 008]** Redesign: Nâng cấp trải nghiệm UX cho màn hình chụp cắt tương tự công cụ Lightshot. Thêm Toolbar với Icon SVG siêu nét, Cursor dạng Crosshair màu trắng nổi bật, tính toán offset tọa độ động cho viền và neo 4 góc.
- **[Task 009]** Cải thiện UX: Tự động ẩn nút "Thay thế" khi gọi chức năng dịch từ hình ảnh vì không tồn tại điểm neo (cursor gốc) để paste, chặn rủi ro ghi đè nội dung nhầm chỗ của người dùng.

**Đang làm**
- Sprint 3 (Advanced Tools & Snipping) đã gần hoàn thành viên mãn.

**Lỗi**
- Không có lỗi nghiêm trọng ở thời điểm hiện tại.

**Việc tiếp theo (Next Task)**
- Xây dựng file `USER_GUIDE.md`
