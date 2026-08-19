# 🤖 Chatbot Giải Đáp & Tư Vấn Cửa Hàng (Google Sheets + Gemini AI)

Chatbot AI thông minh dành riêng cho cửa hàng, cho phép bạn quản lý và cập nhật toàn bộ Câu hỏi & Câu trả lời (FAQ, Bảng giá, Chính sách...) trực tiếp trên **Google Sheets / Google Drive**. AI sẽ tự động phân tích ý định của khách hàng, so khớp với dữ liệu và đưa ra câu trả lời chuẩn xác, lịch sự 24/7.

Deploy miễn phí 100% lên **Vercel** với tên miền dạng `https://ten-shop-cua-ban.vercel.app`.

---

## 🌟 Tính Năng Nổi Bật

1. **Quản lý dữ liệu trên Google Sheets**: Cập nhật câu hỏi, giá tiền hay chính sách ngay trên điện thoại/Google Drive mà không cần biết lập trình hay sửa code.
2. **AI Gemini thông minh**:
   - Hiểu tiếng Việt tự nhiên, từ viết tắt, từ lóng, hỏi thiếu dấu...
   - Trả lời đúng trọng tâm theo dữ liệu của shop, không bịa đặt lung tung.
   - Khi không có dữ liệu, khéo léo hướng dẫn khách gọi Hotline/Zalo của shop.
3. **Giao diện hiện đại & Thân thiện**:
   - Tương thích 100% với điện thoại di động và máy tính.
   - Gợi ý câu hỏi nhanh (Quick Suggestion Chips).
   - Nút "Cập nhật dữ liệu" để đồng bộ ngay lập tức khi bạn vừa sửa Google Sheets.
   - Hỗ trợ định dạng Markdown (in đậm, danh sách, link liên kết).

---

## 📋 Hướng Dẫn Cài Đặt Chi Tiết

### Bước 1: Tạo Google Sheet chứa dữ liệu FAQ của shop
1. Mở [Google Trang tính](https://sheets.new) tạo 1 bảng mới.
2. Tạo các cột như sau:
   - **Cột A (Câu hỏi / Chủ đề)**: Ví dụ: `Phí ship giao hàng`, `Địa chỉ cửa hàng`, `Chính sách bảo hành`, `Bảng giá sản phẩm X`...
   - **Cột B (Câu trả lời)**: Điền nội dung chi tiết giải đáp cho khách hàng.
3. Bấm nút **Chia sẻ (Share)** ở góc trên bên phải ➡️ Mục *Quyền truy cập chung* chọn **"Bất kỳ ai có đường liên kết"** với quyền **"Người xem" (Viewer)** ➡️ Bấm **Sao chép đường liên kết**.

---

### Bước 2: Lấy Gemini API Key (Miễn phí 100%)
1. Truy cập [Google AI Studio](https://aistudio.google.com/app/apikey).
2. Đăng nhập tài khoản Google và bấm **Create API key** (Tạo khóa API).
3. Sao chép đoạn mã API key vừa tạo.

---

### Bước 3: Deploy lên Vercel (Có ngay link web miễn phí)

#### Cách 1: Đẩy mã nguồn lên GitHub rồi Deploy trên Vercel (Khuyên dùng)
1. Đẩy thư mục code này lên GitHub của bạn:
   ```bash
   git init
   git add .
   git commit -m "Initial store chatbot"
   git branch -M main
   git remote add origin https://github.com/tai-khoan-cua-ban/chatbot-cua-hang.git
   git push -u origin main
   ```
2. Đăng nhập [Vercel](https://vercel.com) ➡️ Bấm **Add New... ➡️ Project** ➡️ Chọn repository `chatbot-cua-hang` vừa tải lên ➡️ Bấm **Import**.
3. Tại phần **Environment Variables**, thêm các biến sau:
   - `GEMINI_API_KEY`: Dán mã API key lấy ở Bước 2.
   - `GOOGLE_SHEET_URL`: Dán link Google Sheet lấy ở Bước 1.
   - `NEXT_PUBLIC_STORE_NAME`: Điền tên cửa hàng của bạn (Ví dụ: `Shop Thời Trang Ruby`).
   - `NEXT_PUBLIC_STORE_HOTLINE`: Số điện thoại / Zalo (Ví dụ: `0988.888.888`).
   - `NEXT_PUBLIC_STORE_ADDRESS`: Địa chỉ shop (Ví dụ: `123 Nguyễn Huệ, Q.1, TP. HCM`).
4. Bấm **Deploy**. Sau khoảng 1 phút, Vercel sẽ cấp cho bạn tên miền miễn phí như `https://shop-cua-ban.vercel.app`!

---

### Bước 4: Chạy thử trên máy tính (Local)
Nếu bạn muốn chạy thử nghiệm ngay trên máy tính:
1. Mở file `.env.local` và điền `GEMINI_API_KEY` cùng `GOOGLE_SHEET_URL`.
2. Cài đặt thư viện:
   ```bash
   npm install
   ```
3. Khởi động server phát triển:
   ```bash
   npm run dev
   ```
4. Truy cập [http://localhost:3000](http://localhost:3000) trên trình duyệt để trải nghiệm!
