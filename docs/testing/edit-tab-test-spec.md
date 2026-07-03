# TEST SUITE: Edit Tab Translation & Improve Workflow

## Mục tiêu
Đảm bảo Edit Tab hoạt động đúng trong mọi trường hợp:
- Dịch lại Source
- Hiệu đính Translation
- Không loading vô hạn
- Không gửi sai IPC
- Không dùng sai Draft
- Không bị Deduplicate làm treo UI
- Không mất Session
- Không mất Streaming

---

## TEST CASE 01: Translate Edited Source
### Preconditions
- Popup mở
- Translate Tab đã có
  - Source: `Hello`
  - Translated: `Xin chào`

### Steps
1. Chuyển Edit Tab
2. Sửa khung trái thành `Hello everyone`
3. Nhấn Translate

### Expected
- `lastEditedField` = `source`
- IPC được bắn: `translate-text`
- Payload text = `Hello everyone`
- KHÔNG ĐƯỢC bắn `improve-translation`
- **Expected UI**: Spinner $\rightarrow$ Streaming $\rightarrow$ `Xin chào mọi người`

---

## TEST CASE 02: Improve Edited Translation
### Preconditions
- Source: `Hello`
- Translation: `Xin chào`

### Steps
1. Sửa bên phải thành `Xin chào các bạn.`
2. Nhấn Translate

### Expected
- `lastEditedField` = `translated`
- IPC được bắn: `improve-translation`
- Payload = `Xin chào các bạn.`
- KHÔNG ĐƯỢC gửi `translate-text`
- **Expected UI**: AI trả kết quả (vd: `Xin chào tất cả các bạn!`) và hiển thị đè lên bên phải.

---

## TEST CASE 03: Verify IPC Routing
- **Source Edited** $\rightarrow$ Expected: `translate-text`
- **Translation Edited** $\rightarrow$ Expected: `improve-translation`
- **FAIL Condition**: Nếu gõ khung `translated` nhưng bắn `translate-text` $\rightarrow$ FAIL.

---

## TEST CASE 04: Verify lastEditedField
### Steps
1. Sửa trái
2. Sửa phải
3. Nhấn Translate

### Expected
- `lastEditedField` = `translated` (Không phải `source`)

---

## TEST CASE 05: Streaming
### Expected
- Trạng thái session: `pending` $\rightarrow$ `running` $\rightarrow$ `success`
- **FAIL Condition**: `pending` $\rightarrow$ loading forever (Không bao giờ về success).

---

## TEST CASE 06: Deduplicate
### Steps
1. Mở Edit Tab
2. Không thay đổi chữ (hoặc gõ y hệt chữ cũ)
3. Nhấn Translate

### Expected
- RequestManager return null (duplicate).
- Session status tự động ép về `success`.
- Spinner tắt ngay lập tức (OFF).
- KHÔNG ĐƯỢC Loading mãi.

---

## TEST CASE 07: Session Generation
- Translate lần 1 $\rightarrow$ `requestId`: 10
- Translate lần 2 $\rightarrow$ `requestId`: 11
- **Expected**: Luôn sinh ID mới, không được reuse session cũ.

---

## TEST CASE 08: AbortController
- Nhấn Translate
- Ngay lập tức nhấn Translate lần nữa

### Expected
- Request 1: `Abort`
- Request 2: `Running`
- Không có 2 request chạy song song.

---

## TEST CASE 09: Improve không ghi đè Source
- Sau khi thực hiện Improve (TEST CASE 02)

### Expected
- Khung Source: `Hello` (Không đổi).
- Khung Translation: `Xin chào tất cả các bạn!` (Được cập nhật).

---

## TEST CASE 10: Translate không ghi đè Draft sai
- Sửa Edit Source $\rightarrow$ Nhấn Translate

### Expected
- `draftSource`: `Hello everyone` (Giữ nguyên).
- `draftTranslation`: `Xin chào mọi người` (Được cập nhật).

---

## TEST CASE 11: Error Fallback & Circuit Breaker
- Mock API Gemini trả `429 Too Many Requests`

### Expected
- Circuit Breaker = ON
- Fallback tự động sang Google
- Session = Success
- Không hiển thị Error Toast nếu Fallback thành công.

---

## TEST CASE 12: Improve API Error
- Mock Gemini trả lỗi `500` khi Improve

### Expected
- Session status = `error`
- Spinner = OFF
- Có hiển thị Toast báo lỗi: "Không thể hiệu đính văn bản."

---

## TEST CASE 13: Cache Hit
- Chạy Improve $\rightarrow$ Chạy Improve lại lần 2 với cùng text.

### Expected
- Trúng Cache Hit (Lấy từ `TranslationCache`).
- Không gọi lên mạng (Network requests = 0).

---

## TEST CASE 14: History (Chờ triển khai ở Stage 2)
- Sau mỗi lần Translate hoặc Improve

### Expected
- Database History lưu đủ: `Source` $\rightarrow$ `Translation` $\rightarrow$ `Provider` $\rightarrow$ `Timestamp`.

---

## TEST CASE 15: Regression (End-to-End Stress Test)
### Thực hiện chuỗi thao tác liên tục:
1. Translate
2. Edit Source
3. Translate
4. Edit Translation
5. Improve
6. Edit Source
7. Translate
8. Đổi ngôn ngữ
9. Translate
10. Undo
11. Redo
12. Translate

### Expected Results:
- Không crash.
- Không loading vô hạn.
- `lastEditedField` luôn phản ánh đúng ô được chỉnh sửa cuối cùng.
- `TranslationSession` luôn tạo mới cho mỗi lần dịch/hiệu đính.
- Không gửi sai IPC (`translate-text` và `improve-translation`).
- Spinner luôn tắt khi request kết thúc (thành công, lỗi hoặc bị Deduplicate).
- Không còn request cũ chạy ngầm sau khi request mới được tạo.
