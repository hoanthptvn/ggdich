# 🚀 Tổng Quan Kiến Trúc & Công Nghệ Dịch Thuật (Floating AI Translator)

Tài liệu này mô tả chi tiết cách thức ứng dụng hoạt động, luồng xử lý dịch thuật (Translation Flow), và các công nghệ lõi đang được sử dụng để xây dựng dự án.

---

## 🛠 1. Stack Công Nghệ Lõi (Tech Stack)

Dự án được xây dựng theo mô hình **Desktop App** sử dụng các công nghệ Web hiện đại để đảm bảo hiệu năng cao, dung lượng nhẹ và giao diện đẹp mắt:

*   **Lõi Desktop (Backend):** `Electron` + `Node.js` + `TypeScript`.
    *   *Nhiệm vụ:* Quản lý vòng đời ứng dụng, tạo cửa sổ ẩn/hiện (Floating Window), giao tiếp với hệ điều hành (lắng nghe chuột, phím, clipboard).
*   **Giao diện (Frontend):** `React 18` + `Vite` + `TypeScript`.
    *   *Nhiệm vụ:* Hiển thị khung dịch mượt mà (Glassmorphism), quản lý trạng thái hiển thị, và tương tác với người dùng.
*   **Quản lý Trạng Thái (State Management):** `Zustand`.
    *   *Nhiệm vụ:* Đồng bộ dữ liệu dịch thuật, ngôn ngữ, cấu hình AI Model giữa các Component mà không bị giật lag.
*   **Hiệu ứng Đồ Họa (Animation):** `GSAP` (GreenSock).
    *   *Nhiệm vụ:* Tạo các hiệu ứng popup mượt mà, scale/fade-in khi cửa sổ xuất hiện.
*   **Phát Âm (Text-to-Speech):** `Microsoft Edge TTS` (thông qua Node.js).
    *   *Nhiệm vụ:* Tạo giọng đọc AI tự nhiên, mượt mà mà không tốn phí API.

---

## ⚙️ 2. Luồng Hoạt Động Cốt Lõi (How it Works)

Cách ứng dụng bắt được chữ của người dùng và dịch ra kết quả diễn ra hoàn toàn tự động trong khoảng chưa tới **1 giây**. Dưới đây là luồng xử lý chi tiết:

### Bước 1: Bắt sự kiện người dùng (MouseHook & OS Intercept)
Khi người dùng đang ở một ứng dụng bất kỳ (như Chrome, Word, PDF):
1. Thư viện `uiohook-napi` (chạy ngầm trong Electron) lắng nghe thao tác chuột.
2. Nếu phát hiện người dùng **Bôi đen (Drag)** hoặc **Click đúp (Double-click)** vào một đoạn văn bản.
3. Ứng dụng sẽ tự động kích hoạt phím ảo **`Ctrl + C`** để copy đoạn chữ đó vào Clipboard.
4. Lấy chữ từ Clipboard ra và khôi phục lại (Restore) Clipboard cũ của người dùng để không làm mất dữ liệu cũ của họ.

### Bước 2: Kích hoạt Giao Diện (Window Manager & IPC)
1. Tiến trình chính của Electron (`main.ts`) gửi một tín hiệu IPC mang theo đoạn chữ vừa copy sang cho giao diện React (`Popup`).
2. Lúc này, React sẽ gọi `GSAP` để làm mờ dần (fade-in) cửa sổ ứng dụng ngay giữa màn hình.
3. Ứng dụng luôn được đặt thuộc tính `alwaysOnTop: true`, nên nó sẽ nổi lên trên cùng mọi cửa sổ khác.

### Bước 3: Động Cơ Dịch Thuật AI (AI Translation Engine)
Trong kho dữ liệu (`translationStore.ts`), ứng dụng cho phép người dùng chọn 1 trong 3 Model xử lý:
*   **Google Translate:** Nhanh, nhẹ, ổn định nhất.
*   **Gemini 3.1 Flash Lite:** Mô hình AI ngôn ngữ siêu nhẹ của Google, cho văn phong tự nhiên hơn dịch máy truyền thống.
*   **Gemini 2.5 Flash:** Mô hình AI mạnh mẽ, hiểu ngữ cảnh tốt, chuyên dùng cho các đoạn văn bản dài, từ lóng hoặc học thuật.

Luồng dịch:
1. Chữ nguồn được gửi tới **Provider** tương ứng thông qua API.
2. Ứng dụng áp dụng **Streaming** (trả chữ về từng phần), giúp người dùng thấy chữ hiện ra từ từ như người thật đang gõ, thay vì phải chờ dịch xong toàn bộ mới hiện ra.
3. Trong lúc chờ, UI sẽ hiển thị bộ khung tải (Skeleton Loading) rất hiện đại.

### Bước 4: Tương tác & Hậu kiểm (Post-Translation)
Sau khi kết quả dịch hiện ra, người dùng có các quyền lợi:
*   **Copy:** Nhấn nút Copy để sao chép kết quả vào bộ nhớ tạm.
*   **Replace (Thay thế):** Nhấn nút Replace, ứng dụng sẽ giả lập phím `Ctrl + V` để dán đè kết quả dịch thẳng vào vị trí văn bản gốc mà người dùng vừa bôi đen (rất tiện khi chat/viết email).
*   **Phát âm (TTS):** Gửi chữ tới Server của Microsoft Edge, tải file audio dạng `Base64` về và phát trực tiếp bằng HTML5 `<Audio>` với icon nhấp nháy (Pulse).

---

## 🎨 3. Cấu trúc Giao diện (UI Layout)

Hiện tại, ứng dụng đã được tối ưu hóa theo hướng Tối Giản (Minimalism) & Kính mờ (Glassmorphism):

1. **Header (Trên cùng):** Chứa 2 nút điều hướng cốt lõi:
   *   `Translate`: Tab mặc định, thiết kế nền trong suốt, cực kỳ tối giản (Plain), chỉ để đọc và copy kết quả dịch một cách nhanh chóng. Chống chỉnh sửa (Read-only).
   *   `Edit`: Tab dành cho việc trau chuốt ngôn từ. Chia làm 2 nửa màn hình có đồng bộ thanh cuộn tỷ lệ (Proportional Scroll Sync), giúp người dùng dễ dàng so chiếu và chỉnh sửa song ngữ.
2. **Footer (Dưới cùng):** Chứa các công cụ điều khiển:
   *   Bên trái: Chọn Model AI (Google, Gemini) và Ngôn ngữ đích (Target Language).
   *   Bên phải: Các nút hành động nhanh (Copy, Replace).

---

## 🛡 4. Các Biện Pháp Chống Lỗi (Fail-safes) Đã Áp Dụng
*   **Chống treo RAM (OOM - Out of Memory):** Thuật toán Check text đã được tối ưu Regex để không bao giờ bị rơi vào vòng lặp vô hạn gây sập V8 Engine.
*   **Chống kẹt phím (Sticky Keys):** Khi giả lập `Ctrl+C`, luôn có cơ chế giải phóng phím (release) để hệ điều hành Windows không bị kẹt nút Ctrl.
*   **Chống vòng lặp cuộn (Infinite Scroll Loop):** Khi đồng bộ hóa cuộn (Sync scroll) ở tab Edit, luôn có khoảng dung sai (tolerance > 2px) để hai khung dịch không tự kích hoạt sự kiện cuộn của nhau mãi mãi.
