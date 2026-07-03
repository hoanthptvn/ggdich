# 🧠 Bản Đồ Kiến Trúc Lõi & Hướng Dẫn Phát Triển (Project Master Document)

> **Dành cho AI & Developer mới:** Hãy đọc kỹ toàn bộ tài liệu này trước khi viết bất kỳ dòng code nào. Tài liệu này chứa toàn bộ bối cảnh (context), triết lý thiết kế (design philosophy), luồng mã (code flow) và trạng thái hiện tại của dự án. Không tự ý phá vỡ các Core Rules đã được định nghĩa.

---

## 1. Triết Lý Kiến Trúc (Architectural Philosophy)

Ứng dụng **Floating AI Translator** đã trải qua một đợt tái cấu trúc toàn diện (Refactor Stage 2) để chuyển đổi từ mô hình *Reactive Hijacking* (Can thiệp sâu vào HĐH) sang mô hình **Pure Intent-Based System** (Hệ thống dựa trên chủ đích).

**3 Nguyên tắc thiết kế tối thượng:**
1. **Input Isolation (Cô lập đầu vào):** Ứng dụng tuyệt đối không "nghe lén" thao tác bôi đen chuột (`mouseup`) của người dùng. App là một **Passive Observer** (Người quan sát thụ động), chỉ kích hoạt khi có tín hiệu sao chép rõ ràng từ HĐH (`Ctrl+C`) hoặc phím tắt chủ động (`Alt+Z`).
2. **Non-Intrusive UX (Không cướp quyền điều khiển):** Khi app hiện lên để hiển thị kết quả dịch, nó tuyệt đối **KHÔNG** được cướp Focus (con trỏ nháy) của ứng dụng gốc (Word, VSCode, Chrome).
3. **Backend is Single Source of Truth:** Tiến trình Main (Node.js/Electron) nắm giữ toàn bộ trạng thái Job (Pipeline), gọi mạng, và quản lý lỗi. Frontend (React) chỉ là một "Dumb View" (Giao diện ngu) lắng nghe EventBus qua IPC để hiển thị.

---

## 2. Chi Tiết Công Nghệ Lõi (Tech Stack Deep-Dive)

### 2.1. Backend (Main Process - Node.js/Electron)
- **Electron API (`WindowManager`, `ipcMain`)**: Điều khiển vòng đời cửa sổ, ẩn/hiện vô hình (transparent background), và giao tiếp IPC hai chiều.
- **`uiohook-napi` (Global Hook)**: Thư viện Native C++ binding giúp lắng nghe keyboard events toàn cục. Được cấu hình để chỉ lắng nghe thụ động (Passive) tổ hợp `Ctrl+C` hoặc `Alt+Z`, tuyệt đối không dùng để chặn (intercept) hay giả lập (inject) phím lung tung (trừ luồng Replace).
- **`better-sqlite3`**: Database đồng bộ, siêu nhanh, dùng để lưu trữ `HistoryRepository` và `TranslationCache`. Đảm bảo user có thể xem lại lịch sử dịch offline.
- **`uuid` & `AbortController`**: Quản lý State Machine cho các Job dịch. Đảm bảo nếu user spam `Ctrl+C` liên tục, các network request cũ sẽ bị huỷ ngang lập tức, không gây treo máy.
- **Axios & SDK (Gemini / Google)**: Module gọi mạng. Hỗ trợ Streaming response (nhận từng chữ theo thời gian thực).

### 2.2. Frontend (Renderer Process - React/Vite)
- **React 18 & Vite**: Khung giao diện UI siêu nhẹ, build cực nhanh.
- **Zustand (`useTranslationStore.ts`)**: Quản lý trạng thái UI nội bộ (Ví dụ: Đang focus vào `requestId` nào, đang ở chế độ Edit hay View).
- **TailwindCSS**: CSS Framework tiện lợi. UI được thiết kế theo chuẩn **Glassmorphism** (Hiệu ứng kính mờ, đổ bóng mượt mà, Dark mode chuyên nghiệp).
- **Electron IPC (`useTranslationIPC.ts`)**: Custom hook để map các sự kiện từ Backend EventBus vào Zustand Store.

---

## 3. Phân Tích Luồng Code Chuyên Sâu (Deep Code Flows)

Đây là cách dòng chảy dữ liệu (Data Flow) di chuyển qua từng File khi một tính năng được kích hoạt.

### 🌊 Flow 1: Dịch Thuật Thụ Động (Passive Translation qua Ctrl+C)
> *Khi user bôi đen một đoạn text trong VSCode và bấm `Ctrl+C`.*

1. **`MouseHookManager.ts` (Input Layer)**: 
   - Lắng nghe sự kiện phím `C` đi kèm `Ctrl`.
   - Gọi hàm `waitForClipboardStabilization()`: Async polling mỗi 20ms, chờ khi OS nhả ra 2 lần đọc clipboard giống hệt nhau (chống lỗi lấy hụt text do OS lag).
   - Truyền text sạch vào `TranslationEngine.ts`.
2. **`TranslationPipeline.ts` (Pipeline Layer)**:
   - Tạo `requestId` (UUID) và `AbortController`. Hủy Job đang chạy (nếu có).
   - Khởi tạo `TranslationRequestState` vào `TranslationRequestStore`.
3. **`TranslationEventBus.ts` (UI Activation Layer)**:
   - Bắn sự kiện `translation:activated` qua IPC.
   - Gọi `windowManager.showCenter(false)` $\rightarrow$ Lệnh này gọi `win.showInactive()`, giúp cửa sổ UI **hiện lên nhưng không cướp Focus** của VSCode.
4. **`TranslationRouter.ts` (Routing Layer)**:
   - Chấm điểm **Difficulty Score** (kiểm tra độ dài, có chứa code/kanji không) để tự động chọn chạy qua Google Translate (nhanh) hay Gemini 1.5 (thông minh).
5. **Provider Executor (Network Layer)**:
   - Mở Streaming API. Khi từng chữ trả về, bắn event `translation-stream-updated` qua IPC.
6. **`useTranslationIPC.ts` (React Layer)**:
   - Nhận Stream, đẩy vào Zustand Store, React nối chuỗi (append) để tạo hiệu ứng gõ chữ trên UI. Cuối cùng Backend lưu vào SQLite.

### 🌊 Flow 2: Thay Thế Văn Bản (Atomic Replace/Paste Flow)
> *Khi user bấm nút "Replace" trên UI để chèn bản dịch đè lên văn bản gốc ở ứng dụng đích.*

Luồng này nằm hoàn toàn ở `PasteManager.ts` và tuân thủ mô hình **Single-shot Atomic Transaction**:
1. **Prepare (Chuẩn bị)**: Khóa cờ `isExecuting = true`. Đọc text mới cần dán, ghi vào OS Clipboard. Gọi `mouseHookManager.flushModifiersHard()` để giải phóng mọi phím `Ctrl`, `Shift`, `Alt` đang bị kẹt dính ở HĐH.
2. **Focus Sync (Đồng bộ Focus)**: Bắt buộc gọi `windowManager.hide()` $\rightarrow$ Thao tác này trả Focus về lại cho VSCode/Word. Đợi tĩnh (delay) ~120ms để HĐH hoàn tất việc chuyển Focus.
3. **Execute (Thực thi)**: Dùng `uiohook` giả lập phím gõ `Ctrl` + `V` (hoặc `Shift` + `Insert` làm fallback).
4. **Cleanup (Dọn dẹp)**: Mở khóa `isExecuting`.

### 🌊 Flow 3: Chỉnh sửa và Hiệu đính (Edit & Improve)
> *Khi user tự gõ sửa lại bản dịch trên màn hình UI và bấm Translate lại.*

1. **`Popup/index.tsx`**: React phát hiện user đang sửa ở khung Target (Phải).
2. **`useTranslationIPC`**: Bắn IPC `improve-translation` gửi lên Backend.
3. **`TranslationEngine.ts`**: Bắn vào Pipeline với cờ `isImprove = true`.
4. **Provider**: Gemini sẽ được prompt để đóng vai trò "Proofreader" (Hiệu đính viên), làm mượt lại đoạn text mà user vừa sửa, sau đó Stream ngược lại UI.

---

## 4. Bảng Theo Dõi Trạng Thái Dự Án (Project Status & Checklist)

*(Dành cho AI mới tiếp quản: Hãy đọc kỹ phần này để biết mình đang đứng ở đâu)*

### ✅ 4.1. Đã Fix Xong & Đã Kiểm Chứng (Stable - DO NOT BREAK)
Những tính năng này đã đạt chuẩn Production-grade, **tuyệt đối không sửa đổi kiến trúc gốc của chúng**:
- **[x] Dỡ bỏ Reactive Hijacking**: Đã xóa triệt để luồng `mouseup` / tính khoảng cách chuột. App giờ đây 100% tuân thủ mô hình Intent-Based.
- **[x] Trình ổn định Clipboard (Stabilization)**: Khắc phục thành công lỗi đọc Clipboard hụt bằng thuật toán 2-Identical-Reads Async Polling. Không còn dùng delay cứng.
- **[x] Chống cướp Focus (Auto-Focus Hijack Prevention)**: Cửa sổ Dịch thụ động (Passive) chỉ hiện lên bằng `win.showInactive()`. Focus của user được giữ nguyên vẹn ở ứng dụng làm việc gốc.
- **[x] Kích hoạt UI (Activation Hook)**: Tín hiệu `translation:activated` đã được nối thành công từ Pipeline $\rightarrow$ EventBus $\rightarrow$ React UI. App tự động hiện và scroll đúng Job.
- **[x] Giao dịch Paste Nguyên tử (Atomic Replace)**: Tách biệt hoàn toàn luồng Paste khỏi việc đọc Input, có Flush Modifier Keys chống lỗi kẹt phím OS.
- **[x] Abort API Request**: Spam `Ctrl+C` nhiều lần không làm sập RAM/Network. Request cũ bị chặt đứng ngay lập tức bằng `AbortController`.
- **[x] Circuit Breaker (Rate Limit Guard)**: Đã bắt được mã lỗi `429 Too Many Requests` từ Gemini, tự động khóa gọi mạng và Fallback sang Google Translate an toàn.

### 🚧 4.2. Đang Xây Dựng & Cần Tối Ưu (In Progress / Needs Polish)
AI tiếp theo cần tập trung hoàn thiện các hạng mục này:
- **[ ] Giao diện CSS Glassmorphism**: Khung Logic React đã chạy tốt, nhưng CSS cần được làm cho "mượt" hơn, thêm Micro-animations khi chữ Stream ra, làm mượt nút bấm hover.
- **[ ] Image Translation (OCR Snipping)**: Hệ thống phím tắt `Ctrl+Alt+X` để chụp màn hình đang hoạt động (Sinh ra ảnh Base64), nhưng luồng đẩy ảnh Base64 lên Gemini 1.5 Flash cần được monitor lại để đảm bảo không bị quá tải payload (Nên nén ảnh trước khi gọi API).
- **[ ] Text-To-Speech (TTS)**: API gọi `EdgeTtsManager` đã có sẵn, nhưng React UI chưa xử lý tốt hiệu ứng âm thanh (Audio Context) và hiệu ứng UI (Ví dụ: Waveform khi loa đang đọc).

### ❌ 4.3. Chưa Làm / Kế Hoạch Tương Lai (Backlog / To Do)
Đây là các tính năng kiến trúc nâng cao chưa được code, cần lên kế hoạch triển khai:
- **[ ] Smart Queueing System (Hàng đợi thông minh)**: Hiện tại, 1 Request mới sinh ra sẽ Abort Request cũ. Nếu muốn app xử lý dịch nguyên 1 cuốn sách (gửi 50 đoạn text liên tục qua API), cần xây dựng một Job Queue (Hàng đợi) xử lý tuần tự (FIFO) thay vì Abort.
- **[ ] Smart Exponential Backoff Retry**: Nếu Gemini lỗi do mạng đứt quãng (chứ không phải do 429 Limit), cần có cơ chế tự động thử lại 3 lần (đợi 1s, 2s, 4s) trước khi vội vã Fallback sang Google.
- **[ ] Offline LLM (Local AI Support)**: Thêm một Provider thứ 3 (ngoài Google/Gemini) là `LocalOllamaProvider.ts`, kết nối cổng localhost để gọi mô hình `Qwen` hoặc `Llama3` chạy cục bộ dưới máy.
- **[ ] Multi-Monitor Snipping Fix**: Tool chụp màn hình hiện tại (`WindowManager.startSnipping`) có nguy cơ bị sai tọa độ nếu máy user cắm 3 màn hình có độ phân giải Scale khác nhau (Windows DPI issue). Cần thuật toán normalize tọa độ chuẩn xác.
- **[ ] Đóng gói & Auto-Updater**: Chuẩn bị file `electron-builder.yml` và tích hợp `electron-updater` để tự động kéo bản vá lỗi từ Github Releases.

---

> **LỜI KHUYÊN CHO AI:** 
> Khi bắt đầu nhận task mới, hãy dùng tool `search_web` hoặc `view_file` để đọc trực tiếp các file trong thư mục `electron/managers` và `electron/services` để hiểu rõ cấu trúc Class. Tuân thủ tuyệt đối **Rule 2: KHÔNG BAO GIỜ GỌI `win.focus()` TỰ ĐỘNG**. Chúc may mắn!
