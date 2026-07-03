# Floating AI Translator - Tổng Quan Sản Phẩm (Product Overview)

Tài liệu này cung cấp bức tranh toàn cảnh về ứng dụng **Floating AI Translator**, mô tả các tính năng cốt lõi, triết lý trải nghiệm người dùng (UX) và các Use-case thực tế. Tài liệu này đặc biệt hữu ích cho Product Managers, Designers và cả người dùng cuối (End-users) để hiểu rõ "Ứng dụng này sinh ra để làm gì và hoạt động như thế nào?".

---

## 1. Giới thiệu chung (What is Floating AI Translator?)

**Floating AI Translator** là một trợ lý dịch thuật và hiệu đính văn bản thông minh dành riêng cho môi trường Desktop (Windows/macOS). Thay vì phải liên tục copy/paste qua lại giữa trình duyệt và ứng dụng làm việc (như Google Translate hay ChatGPT), ứng dụng mang quyền năng của AI (Gemini 1.5) trực tiếp đến nơi con trỏ chuột của bạn đang đứng.

Được xây dựng trên nền tảng **Electron** và **React**, ứng dụng hoạt động dưới dạng một lớp phủ vô hình (Invisible Overlay). Nó luôn chìm dưới background và chỉ xuất hiện "đúng lúc, đúng chỗ" khi bạn thực sự cần, không bao giờ cản trở luồng công việc của bạn.

---

## 2. Triết lý Trải nghiệm Người dùng (UX Philosophy)

1. **Zero-Friction (Không độ trễ thao tác):** 
   - Không cần mở app, không cần bôi đen rồi kéo thả. Bạn làm việc như bình thường.
   - Thao tác dịch được đồng nhất với thao tác sao chép gốc của hệ điều hành (`Ctrl+C`).
2. **Non-Intrusive (Không xâm phạm):**
   - Ứng dụng **tuyệt đối không** tự động cướp Focus (con trỏ chuột/phím) của phần mềm bạn đang dùng. Khi bản dịch hiện lên, bạn vẫn có thể gõ phím tiếp tục công việc của mình ở ứng dụng gốc.
3. **Glassmorphism Aesthetics (Thẩm mỹ Hiện đại):**
   - Giao diện được thiết kế theo phong cách Neumorphism và Glassmorphism (Kính mờ acrylic), mang lại cảm giác cao cấp, nhẹ nhàng và hòa nhập hoàn toàn vào hệ điều hành.

---

## 3. Các Tính năng Cốt lõi (Core Features)

### 3.1. Dịch thuật Thụ động (Passive Translation)
- **Cách dùng:** Bạn bôi đen đoạn văn bản (trong Word, PDF, Trình duyệt) và bấm `Ctrl+C` như bình thường.
- **Cách hoạt động:** App sẽ nhận diện bạn vừa copy văn bản, tự động đọc clipboard, dùng AI dịch thuật theo thời gian thực (Streaming) và hiển thị một Popup nhỏ gọn tinh tế ngay tại màn hình.
- **Điểm nổi bật:** Hỗ trợ tính năng *Quick Translate*. Nếu bạn tắt tính năng này, `Ctrl+C` chỉ đơn thuần là copy văn bản bình thường.

### 3.2. Dịch thuật Chủ động (Explicit Translation)
- **Cách dùng:** Bạn có thể bấm phím tắt `Alt+Z` bất cứ lúc nào để ra lệnh cho app đọc Clipboard hiện tại và dịch ngay lập tức.
- **Điểm nổi bật:** Dành cho những lúc bạn đã copy sẵn text từ trước và muốn xem lại bản dịch mà không cần bôi đen lại.

### 3.3. Dán đè Thông minh (Atomic Replace)
- **Cách dùng:** Sau khi xem xong bản dịch trên Popup, bạn nhấn nút **Replace**.
- **Cách hoạt động:** Ứng dụng sẽ tự động dán (paste) đoạn văn bản đã dịch ĐÈ LÊN đoạn văn bản gốc mà bạn đang bôi đen ở ứng dụng ban đầu.
- **Điểm nổi bật:** Sử dụng cơ chế *Atomic Transaction* để đảm bảo văn bản cũ không bị mất và văn bản mới được chèn chính xác, kể cả trong các môi trường khó tính như VSCode hay Figma.

### 3.4. Chế độ Chỉnh sửa & Hiệu đính (Edit & Improve Mode)
- **Cách dùng:** Trên Popup, bạn có thể click vào khung văn bản Đích (Target) để tự tay chỉnh sửa bản dịch theo ý muốn.
- **Cách hoạt động:** Sau khi sửa xong một vài từ chưa ưng ý, bạn nhấn lại nút **Translate**. Thay vì dịch lại từ đầu, AI sẽ chuyển sang chế độ *Proofreader* (Hiệu đính viên), nó sẽ đọc cách bạn sửa và giúp bạn "làm mượt" lại toàn bộ câu văn theo đúng văn phong bạn muốn.

### 3.5. Dịch Hình ảnh (OCR Snipping)
- **Cách dùng:** Nhấn tổ hợp phím `Ctrl+Alt+X`.
- **Cách hoạt động:** Màn hình sẽ tối lại (như Snipping Tool của Windows). Bạn kéo chuột cắt một vùng có chứa văn bản (tiếng Nhật, truyện tranh, file PDF bị khóa copy). Hệ thống sẽ chụp ảnh vùng đó, gửi lên mô hình Vision của Gemini 1.5 để đọc chữ và dịch ngay lập tức.

### 3.6. Đọc Văn bản (Text-To-Speech)
- **Cách dùng:** Bấm vào biểu tượng cái Loa trên giao diện.
- **Cách hoạt động:** Tích hợp engine của Microsoft Edge TTS để phát âm thanh giọng đọc chuẩn bản xứ cho cả ngôn ngữ nguồn và ngôn ngữ đích.

### 3.7. Bộ Định tuyến Thông minh (Smart Router)
- Ứng dụng tích hợp thuật toán "Chấm điểm Độ khó" (Difficulty Score).
- Đối với các đoạn text ngắn, cơ bản, hệ thống sẽ tự động dùng Google Translate để lấy tốc độ (chưa tới 0.2s).
- Đối với các đoạn text dài, chứa Code, Kanji phức tạp hoặc yêu cầu ngữ cảnh, hệ thống tự động chuyển sang mô hình Gemini 1.5 Flash để đảm bảo độ thông minh và chính xác.

---

## 4. Đối tượng Sử dụng (Target Audience & Use Cases)

1. **Developers & Lập trình viên:** 
   - Đọc document, copy code có chứa comment tiếng nước ngoài.
   - Ứng dụng không cướp Focus, giúp Dev vẫn giữ được luồng code trong IDE.
2. **Sinh viên & Nghiên cứu sinh:**
   - Đọc các tài liệu PDF chuyên ngành khóa copy. Dùng OCR Snipping để bôi quét và lấy kết quả dịch ngay.
3. **Copywriter & Content Creator:**
   - Sử dụng chế độ **Edit & Improve** để viết nháp bằng tiếng Việt, sau đó chỉnh sửa một chút tiếng Anh và nhờ AI "gọt dũa" lại thành một đoạn văn hoàn chỉnh chuẩn bản xứ.
4. **Nhân viên Văn phòng:**
   - Đọc email tiếng nước ngoài và dùng nút **Replace** để trả lời email nhanh chóng mà không cần chuyển tab.

---

## 5. Các Tính năng Tương lai (Roadmap)
- [ ] Tích hợp tính năng Chat/Hỏi đáp ngữ cảnh dựa trên đoạn text vừa dịch.
- [ ] Hỗ trợ mô hình ngôn ngữ chạy hoàn toàn Offline (Local LLM - Llama 3) để đảm bảo quyền riêng tư 100% cho các tài liệu nội bộ công ty.
- [ ] Tích hợp bộ Từ điển cá nhân (Glossary) để ép AI dịch đúng thuật ngữ chuyên ngành của riêng người dùng.
