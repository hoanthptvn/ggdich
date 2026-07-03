# Changelog

All notable changes to this project will be documented in this file.

## [1.0.0] - 2026-07-03

### Thêm mới (Added)
- Hệ thống bắt phím tắt và chuột toàn cầu thông qua `uiohook-napi`.
- Tích hợp 2 API Dịch thuật: Google Gemini và Google Translate Free.
- Giao diện người dùng trong suốt (Glassmorphism/Acrylic).
- Tính năng Circuit Breaker tự động bẻ lái sang Google Translate khi Gemini bị giới hạn Quota.

### Sửa đổi (Changed)
- Đổi tên dự án từ "Work From Home" thành "Work".
- Cải thiện cơ chế Debounce (300ms) khi bôi đen để chống Spam API.

### Sửa lỗi (Fixed)
- Lỗi văng ứng dụng (Crash) khi Google Translate chặn IP và trả về HTML Captcha.
- Khắc phục triệt để tình trạng tiêu hao Quota 429 quá nhanh do rung chuột.
