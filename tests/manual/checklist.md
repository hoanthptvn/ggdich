# QA Manual Checklist

Đây là kịch bản kiểm thử thủ công dựa trên tiêu chuẩn đã đề ra. Test QA cần check từng mục trước khi Release.

## 1. Installation Test
- [ ] **TC-001 Install:** App cài thành công, không lỗi, có lối tắt (Shortcut) ở Desktop và Start Menu.
- [ ] **TC-002 Uninstall:** Gỡ bỏ xóa sạch thư mục cài đặt, không còn Process chạy nền, Registry không có rác.

## 2. Startup Test
- [ ] **TC-003 Double Click:** Cửa sổ Popup không hiện ngay, App chạy nền êm ái, có biểu tượng Tray Icon.
- [ ] **TC-004 Khởi động cùng Windows:** App tự động Start mà không bị Crash.

## 3. Global Hook (uIOhook)
Bôi đen văn bản trong các môi trường sau và kiểm tra xem Popup có tự nhảy ra không:
- [ ] **TC-005:** Trình duyệt Chrome/Edge/Firefox.
- [ ] **TC-006:** Visual Studio Code.
- [ ] **TC-007:** Microsoft Word/Excel/PowerPoint.
- [ ] **TC-008:** Trình đọc PDF (Acrobat/Foxit).
- [ ] **TC-009:** Windows Terminal / CMD.

## 4. Clipboard Manager
- [ ] **TC-010 Image Backup:** Copy 1 hình ảnh -> Bôi đen chữ để dịch -> Check Clipboard vẫn còn giữ nguyên hình ảnh ban đầu.
- [ ] **TC-011 Text Backup:** Copy 1 đoạn text dài -> Bôi đen chữ ngắn để dịch -> Check Clipboard vẫn còn nguyên đoạn text dài.
- [ ] **TC-012 HTML Backup:** Copy 1 bảng HTML (Excel) -> Bôi đen dịch -> Dán lại bảng HTML nguyên vẹn.

## 5. Translation Accuracy & Stress
- [ ] **TC-013:** Bôi đen "Hello" -> Trả về "Xin chào".
- [ ] **TC-014:** Bôi đen "こんにちは" -> Trả về tiếng Việt/Anh chuẩn.
- [ ] **TC-015:** Bôi đen "你好" -> Trả về tiếng Việt chuẩn.
- [ ] **TC-016:** Bôi đen "안녕하세요" -> Trả về tiếng Việt chuẩn.
- [ ] **TC-017 Emoji:** Bôi đen đoạn text chứa "😀❤️🎉" -> Không bị lỗi crash API.
- [ ] **TC-018 Payload dài:** Bôi đen văn bản 10.000 ký tự -> Không treo máy, báo lỗi hoặc dịch êm.

## 6. Popup Layout & Bounds
- [ ] **TC-019 Giữa màn hình:** Popup hiện đúng vị trí con trỏ.
- [ ] **TC-020 Mé trái:** Popup tự động dời sang phải không tràn lề.
- [ ] **TC-021 Mé phải:** Popup tự động dời sang trái không tràn lề.
- [ ] **TC-022 Mé trên:** Popup tự động dời xuống dưới.
- [ ] **TC-023 Mé dưới:** Popup tự động dời lên trên.

## 7. Window State
- [ ] **TC-024 Click Outside:** Bấm chuột ra ngoài vùng Popup -> Tự động ẩn.
- [ ] **TC-025 ESC Key:** (Optional) Bấm ESC -> Popup ẩn.
- [ ] **TC-026 Alt+Tab:** Bấm phím tắt paste, tự động Alt+Tab để dán -> Không lỗi.

## 8. Google / Gemini API Resiliency
- [ ] **TC-027 Mất kết nối:** Tắt mạng Wifi -> App không crash, hiện lỗi UI đẹp mắt.
- [ ] **TC-028 Timeout:** Tự động retry hoặc hiển thị lỗi "Hệ thống bận".
- [ ] **TC-029 HTTP 429:** Hiển thị thông báo "Hết lượt dịch miễn phí".
- [ ] **TC-030 HTTP 500:** Hiển thị thông báo "Lỗi máy chủ AI".

## 9. Performance & Resource
- [ ] **TC-031 Popup Latency:** Mất chưa tới 100ms để hiện popup từ lúc bôi đen.
- [ ] **TC-032 Translate Latency:** Mất chưa tới 500ms để nhận tín hiệu dịch.
- [ ] **TC-033 RAM Idle:** Khi không dùng, RAM tiêu thụ < 150MB.
- [ ] **TC-034 CPU Idle:** Khi không dùng, CPU tiêu thụ < 1%.

## 10. Stress Test
- [ ] **TC-035 100 lần dịch:** Dịch liên tục 100 lần không có dấu hiệu giật lag.
- [ ] **TC-036 1000 lần dịch:** Kiểm tra Memory Leak (RAM không tăng vô hạn).

## 11. Security
- [ ] **TC-037 Renderer Isolation:** Mở DevTools của React, thử gọi `require("fs")` -> Lỗi (Blocked).
- [ ] **TC-038 Node API:** Các hàm fs/os không dùng được ở Frontend.
- [ ] **TC-039 IPC Validation:** Trực tiếp ném IPC Data bẩn -> Không gây crash Main Process.

## 12. Multi Monitor
- [ ] **TC-040 Hai màn hình:** Bôi đen chữ màn số 2 -> Popup hiện ở màn số 2, không nhảy sang màn số 1.
- [ ] **TC-041 DPI Scale:** (Scale 150%) Popup vẫn giữ đúng tọa độ.

## 13. UX Smoothness
- [ ] **TC-042 Flow mượt mà:** Người dùng bôi đen -> Popup -> Click ngoài -> Biến mất nhanh.
- [ ] **TC-043 Không Flicker:** Cửa sổ không chớp nháy trắng đen lúc khởi tạo.
- [ ] **TC-044 Không Lag:** Khung viền Blur không gây nặng máy khi kéo cửa sổ.

## 14. OS / App Compatibility
Kiểm thử chéo trên các Hệ điều hành và nền tảng:
- [ ] Windows 10
- [ ] Windows 11
- [ ] Trình duyệt (Chrome / Edge / Firefox)
- [ ] Nhóm Office (Word / Excel / PowerPoint)
- [ ] Nhóm Dev (VSCode, Notepad)
- [ ] Nhóm PDF (Adobe Reader)

## 15. Regression
- [ ] Chạy lại toàn bộ bộ test sau mỗi bản sửa lỗi.
