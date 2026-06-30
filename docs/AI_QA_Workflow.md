# AI Windows Desktop Testing Standard (AI-QA Workflow)

**Version 1.0**

## Phase 0 — Preparation
AI luôn phải chuẩn bị môi trường trước khi test.

**Checklist:**
- [x] Kiểm tra Windows đã khởi động
- [x] Kiểm tra màn hình (Độ phân giải, Scale Display)
- [x] Ngôn ngữ
- [x] Internet
- [x] Quyền Administrator
- [x] Thư mục Output
- [x] Xóa log cũ
- [x] Đóng các chương trình không liên quan

*Nếu có lỗi → Dừng test*

## Phase 1 — Launch Application
AI phải:
1. Mở EXE
2. Chờ load
3. Xác nhận process đã chạy

*Nếu không mở được: Retry 3 lần → Fail*

## Phase 2 — Initial Observation
**Không click ngay. AI cần quan sát.**

**Thu thập:**
- Screenshot toàn màn hình & cửa sổ
- Accessibility Tree
- Window Title
- Menu, Button, Text, Icon, Status Bar, Scroll Bar, Popup

**Mục tiêu:** Hiểu giao diện trước khi thao tác. Đây cũng là workflow Microsoft đang khuyến nghị cho AI Agent trên Windows.

## Phase 3 — Understand UI
AI cần tạo sơ đồ (DOM/Tree).

**Ví dụ:**
```text
Main Window
├── File
├── Translate
├── Settings
├── History
├── Text Input
├── Output
├── Speaker
└── Exit
```
*Không được click khi chưa hiểu layout.*

## Phase 4 — Read Test Case
AI cần phân tích Test Case:
- **Input:** "Hello"
- **Action:** Bấm Translate
- **Expected:** "Xin chào"
- **Validation:** Kiểm tra kết quả

## Phase 5 — Execute Step
Mỗi bước thực hiện cần độ chính xác cao.
**Ví dụ:** `Find Textbox` (Confidence 99%) → `Click` → `Type: Hello`.
*Sau mỗi thao tác: Screenshot → Verify.*

## Phase 6 — Smart Waiting
**Không dùng `Sleep 5000`**. Thay bằng **Wait Until**:
- Button Enabled
- Window Ready
- CPU Idle
- Progress / Spinner Hidden
- Status Changed

*(Maximum timeout: 30 seconds)*

## Phase 7 — Validation
AI luôn kiểm tra đa chiều (Không chỉ nhìn, phải xác minh):
- Visual (Hình ảnh)
- Text
- UI Elements (Window, Button, Icon)
- OS Level (Clipboard, File, Database, Log, API)

## Phase 8 — Screenshot Strategy
Lưu ảnh sau mỗi bước:
- `001_OpenApp.png`
- `002_Input.png`
- `003_Click.png`
- `004_Result.png`
- *Nếu lỗi:* `Error_001.png`

## Phase 9 — OCR Validation
Đối với Desktop App, AI nên:
1. Đọc text bằng OCR
2. So sánh: `Expected` vs `Actual`
*(Không nên chỉ dựa vào hình ảnh UI).*

## Phase 10 — Retry Strategy
- **Nếu click lỗi:** Retry 1 → 2 → 3 → Fail.
- **Nếu popup che:** Đóng popup → Retry.
- **Nếu loading:** Wait → Retry.

## Phase 11 — Unexpected Dialog
AI luôn kiểm tra sự xuất hiện của: Popup, Update, Error, Warning, Permission.
*Nếu có: Screenshot → Log → Xử lý theo Rule.*

## Phase 12 — Performance Check
Trong quá trình test, AI ghi lại:
- CPU, RAM, Disk, GPU
- Startup Time
- Response Time
- Translate Time / Average Delay

## Phase 13 — Regression (Hồi quy)
Nếu có bản build mới, AI sẽ:
1. Mở bản cũ → Screenshot
2. Mở bản mới → Screenshot
3. So sánh: Text, Layout, Color, Spacing, Control, Button.

## Phase 14 — Accessibility Check
Kiểm tra: Keyboard, Tab Order, Shortcut, Focus, Contrast, Screen Reader, Automation ID.
> Theo khuyến nghị của Microsoft, việc sử dụng Accessibility Tree và AutomationId giúp AI tương tác ổn định hơn nhiều so với chỉ dựa vào tọa độ chuột.

## Phase 15 — Error Collection
Nếu có lỗi, AI phải lưu:
- Screenshot & Video
- Stack trace, Exception
- Windows Event, Application Log
- Time & Current Step

## Phase 16 — AI Analysis
Không chỉ ghi "Fail", AI cần phân tích nguyên nhân.
**Ví dụ:**
- **Expected:** Xin chào | **Actual:** Xin Chao
- **Reason:** Unicode mất dấu
- **Possible Cause:** Encoding UTF8
- **Severity:** Medium
- **Recommendation:** Check UTF8 Output

## Phase 17 — Generate Report
Xuất báo cáo `QA_Report.md` bao gồm:
- Summary (Passed, Failed, Skipped)
- Execution Time, Performance
- Bug List, Recommendation
- Đính kèm: Screenshots, Logs, Videos

---

## Folder Structure
```text
TestRun/
├── Build/
├── Config/
├── Screenshots/
├── Logs/
├── OCR/
├── Videos/
├── Reports/
├── Temp/
├── Baseline/
├── Compare/
└── AI/
```

## AI Rules (Quan trọng)
**AI không được:**
❌ Click liên tục
❌ Đoán vị trí Button
❌ Bỏ qua Popup
❌ Ignore Exception
❌ Chỉ dựa vào Screenshot

**AI phải:**
✅ Quan sát
✅ Phân tích
✅ Verify
✅ Retry
✅ Ghi log
✅ Chụp ảnh
✅ Xuất báo cáo
✅ Giải thích nguyên nhân lỗi

---

## Mô hình AI Testing Tối Ưu (Đề xuất)
Pipeline tiêu chuẩn cho AI tự kiểm thử ứng dụng Windows (.exe):

```mermaid
graph TD
    A[Launch Application] --> B[Inspect UI - UI Automation Tree]
    B --> C{Có AutomationId?}
    C -->|Có| D[Điều khiển bằng UI Automation]
    C -->|Không| E[Vision AI + OCR]
    E --> F[Mouse / Keyboard Action]
    D --> G[Verify Result]
    F --> G
    G --> H{Kết quả}
    H -->|PASS| I[Lưu Report & END]
    H -->|FAIL| J[Retry 3 lần]
    J --> K[Root Cause Analysis]
    K --> L[Generate Report]
    L --> M[END]
```
