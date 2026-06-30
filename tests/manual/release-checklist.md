# Tiêu chuẩn Phát hành (Release Criteria)

Để một phiên bản phần mềm được phép đóng gói và xuất xưởng (Production Build), bắt buộc phải thỏa mãn 100% các tiêu chí dưới đây:

| Hạng mục | Tiêu chí bắt buộc | Kết quả đánh giá |
| :--- | :--- | :--- |
| **Unit Test** | ≥ 90% Pass | [ ] Chưa đạt |
| **Integration Test** | 100% Pass | [ ] Chưa đạt |
| **E2E Test** | 100% Pass | [ ] Chưa đạt |
| **Memory Leak** | Không phát hiện (Stable) | [ ] Chưa đạt |
| **Crash Rate** | 0 Crash trong suốt vòng đời Test | [ ] Chưa đạt |
| **Popup Latency** | < 100 ms (Từ khi bôi đen đến khi vẽ khung) | [ ] Chưa đạt |
| **Translation Latency**| < 500 ms (Phản hồi ban đầu) | [ ] Chưa đạt |
| **Clipboard Restore** | 100% chính xác (Image/RTF/HTML) | [ ] Chưa đạt |
| **Security Checklist** | Đạt chuẩn (Context Isolation, Sandboxed) | [ ] Chưa đạt |
| **Manual QA** | Đạt 100% Checklist (TC-001 -> TC-044) | [ ] Chưa đạt |

> *Ghi chú: Giám đốc QA hoặc Test Leader có quyền chặn Build nếu bất kỳ tiêu chí nào ở trên không được đáp ứng.*
