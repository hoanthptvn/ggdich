# Domain-Driven Unit Test Specification (Stage 1 & 2)

Dựa trên kiến trúc Core Translation (Stage 1) và Database (Stage 2), dự án áp dụng chiến lược **Domain-Driven Unit Test**. Trọng tâm kiểm thử được đặt vào Business Logic (Main Process) thay vì UI (React Components).

## 1. Cấu trúc thư mục Test
\`\`\`text
tests/
│
├── managers/
│   ├── TranslationRequestManager.test.ts
│   ├── MouseHookManager.test.ts
│   └── ClipboardManager.test.ts
│
├── services/
│   ├── TranslationEngine.test.ts
│   ├── TranslationRouter.test.ts
│   ├── TranslationCache.test.ts
│
├── providers/
│   ├── GeminiTranslator.test.ts
│   └── GoogleTranslator.test.ts
│
├── repositories/
│   ├── HistoryRepository.test.ts
│   └── DictionaryRepository.test.ts
│
├── renderer/
│   ├── translationStore.test.ts
│   └── EditTabWorkflow.test.ts
│
└── integration/
    ├── TranslateWorkflow.test.ts
    └── ImproveWorkflow.test.ts
\`\`\`

## 2. Unit Test Specifications

### TranslationRequestManager
- **TRM-001 Debounce**: Given 100 requests in 100ms -> Expect chỉ request cuối cùng được tạo.
- **TRM-002 Deduplicate**: Given "Hello" -> When "Hello" -> Expect return null (duplicate), không gọi Engine.
- **TRM-003 Abort Previous**: Given Request A đang chạy -> When Request B tới -> Expect `AbortController.abort()` cho A, Request B running.
- **TRM-004 New Session**: Expect Request mới sinh ra sessionId và AbortController mới.
- **TRM-005 Finish Success**: Expect status chuyển từ `pending` -> `running` -> `success`.
- **TRM-006 Finish Error**: Expect status là `error` và không bị ghi đè thành `success`.
- **TRM-007 Duplicate Never Lock UI**: Given duplicate request -> Expect status được force thành `success` để UI không bị treo (Loading mãi).

### TranslationEngine
- **ENG-001 Cache Hit**: Given Cache có dữ liệu -> Expect không gọi Provider, gọi `saveToHistory` với flag `cached: true`.
- **ENG-002 Dictionary Hit**: Given Dictionary có từ khóa -> Expect override lập tức, ghi History `provider: local-dictionary`.
- **ENG-003 Cache Miss**: Expect Provider.translateStream() được gọi.
- **ENG-004 Streaming**: Mock các chunk A, B, C -> Expect Session được cập nhật lũy tiến: A -> AB -> ABC.
- **ENG-005 Gemini 429**: Mock lỗi 429 -> Expect Circuit Breaker ON, block Gemini.
- **ENG-006 Retry Delay**: Given RetryInfo 53s -> Expect `blockedUntil = Date.now() + 53s`.
- **ENG-007 Fallback**: Mock Gemini 429 -> Expect tự động chuyển sang `GoogleTranslator.translateStream`.
- **ENG-008 AbortError**: Mock AbortError -> Expect bị triệt tiêu, không throw, không update UI thành error.

### TranslationRouter
- **ROUTER-001**: Fast mode -> Google.
- **ROUTER-002**: Best mode -> Gemini.
- **ROUTER-003**: Smart mode (khó) -> Gemini.
- **ROUTER-004**: Smart mode (dễ) -> Google.

### TranslationCache
- **CACHE-001**: Put -> Get hoạt động đúng.
- **CACHE-002**: TTL 24h -> Expect dữ liệu hết hạn bị từ chối.
- **CACHE-003**: Normalize -> "Hello", " Hello", "HELLO" chung 1 cache key.
- **CACHE-004**: Language isolation -> EN→VI phải khác EN→JP.
- **CACHE-005**: Provider/Model Isolation -> Gemini "Hello" phải khác Google "Hello".
- **LRU-001**: Insert 201 items -> Kỳ vọng size = 200, item 1 biến mất.
- **LRU-002**: A -> B -> C -> Access A -> Insert D -> Kỳ vọng B bị xóa chứ không phải A.

### Repository & Database (Stage 2)
- **REPO-001**: HistoryRepository lưu trùng bản dịch trong 5 phút -> Expect UPDATE bản ghi cũ, không INSERT mới.
- **REPO-002**: DictionaryRepository upsert -> Tự động ghi đè bản dịch cũ nếu trùng source.
- **REPO-003**: Search Query -> LIKE query hoạt động đúng (case-insensitive).
- **REPO-004**: Clear History -> Expect xóa toàn bộ ngoại trừ Favorite (`favorite = 1`) và Pinned (`pinned = 1`).
- **CLEANUP-001**: `autoCleanup(500)` -> Kỳ vọng còn đúng 500 records (non-favorite, non-pinned).
- **CLEANUP-002**: `favorite=1` (1000 records) -> Cleanup -> Expect favorite không bị xóa.
- **CLEANUP-003**: History 480 records (29 ngày) -> Cleanup -> Không xóa.
- **CLEANUP-004**: Favorite 100, Normal 2000 -> Cleanup(500) -> Favorite còn nguyên, Normal còn 500.
- **CLEANUP-005**: Nếu Cleanup đang chạy -> Gọi lần 2 -> Skip.
- **CLEANUP-006**: deleted=50 -> Không trigger Vacuum.
- **CLEANUP-007**: deleted=150 -> Vacuum được trigger.

### Edit Workflow (Renderer)
- **EDIT-001**: Edit Left -> Translate -> Expect IPC `translate-text`.
- **EDIT-002**: Edit Right -> Translate -> Expect IPC `improve-translation`.
- **EDIT-003**: lastEditedField logic -> Sửa khung nào thì ưu tiên lấy data khung đó.

### IPC & Store
- **STORE-001**: Trạng thái chuyển đổi mượt mà `pending` -> `running` -> `success`.
- **STORE-002**: Cập nhật từ session ID cũ bị ignore (Race condition protection).
- **STORE-003**: Listen to `history-updated` event -> Gọi `loadHistory()`.

### Background Scheduler
- **WORKER-001**: User đang thao tác (Translate liên tục) -> Scheduler không chạy Cleanup.
- **WORKER-002**: Ứng dụng nhàn rỗi (Idle) 30s -> Task Queue bắt đầu thực thi.

### Stage 3: Resilience & Health Monitor
- **HEALTH-001**: Bắn lỗi 401/403 -> Kỳ vọng ProviderHealth chuyển sang `DEAD`.
- **HEALTH-002**: Bắn lỗi 429 -> Kỳ vọng ProviderHealth chuyển sang `BLOCKED` (60s).
- **HEALTH-003**: Timeout -> Retry -> Success -> Trạng thái vẫn `HEALTHY`.
- **HEALTH-004**: `healthCheck()` Ping Success -> Trạng thái `DEAD` phục hồi thành `HEALTHY` (Revive).
- **HEALTH-005**: Provider `DEAD` -> Request mới đến -> Bỏ qua, trượt thẳng sang Google.
- **HEALTH-006**: Average Latency lên tới 6000ms -> Health Score rớt dưới 50 -> `DEGRADED`.
- **REGISTRY-001**: `providerRegistry.get('gemini')` -> Trả về GeminiTranslator.
- **RETRY-001**: Lỗi 500 -> Retry 1 lần thành công -> Dịch thành công, không Fallback.
- **RETRY-002**: Lỗi 500 liên tục -> Retry hết budget hoặc maxRetries -> Quăng lỗi -> Kích hoạt Fallback.
- **ROUTER-001**: Trạng thái Gemini `HEALTHY` -> Router chốt Gemini.
- **ROUTER-002**: Trạng thái Gemini `BLOCKED` -> Router bẻ lái ngay sang Google.
- **ROUTER-003**: Trạng thái Gemini `DEGRADED` (Score < 50) -> Router bẻ lái sang Google.
- **FALLBACK-006**: Gemini (fail) -> Google (fail) -> Không rơi vào vòng lặp vô hạn, quăng `Service Unavailable`.
- **METRICS-002**: Gọi 101 request lỗi -> Rolling Window loại bỏ request đầu tiên, giữ đúng kích thước mảng 100.

## 3. Integration Tests
- **FLOW-001 (Happy Path)**: MouseHook -> Clipboard -> RequestManager -> Router -> Engine -> Provider -> History DB -> IPC -> Store -> React -> Expect UI hiển thị đúng, History có bản ghi mới.
- **FLOW-002 (Circuit Breaker Path)**: Gemini -> 429 -> CircuitBreaker -> Google -> Success -> Lưu History là Google.
- **FLOW-003 (Spam Path)**: Trigger 100 lần -> Chỉ có 1 kết nối mạng được mở, 99 cái trước bị abort.

## 4. Mục tiêu Coverage
- TranslationRequestManager: **100%**
- TranslationEngine: **95%+**
- TranslationRouter: **100%**
- Cache & Repositories: **100%**
- IPC Layer & Zustand Store: **95%+**
- Integration Workflow: Phủ kín các luồng Happy Path và Fallback Path.
