import { FAQItem } from "./google-sheets";

export interface ChatMessage {
  role: "user" | "assistant" | "system";
  content: string;
}

const DEFAULT_MISSING_RESPONSE =
  "Câu hỏi này chưa được cập nhật, để xử lý kịp thời, các bạn gửi lên gr Zalo Hạ Tầng Mạng";

export async function generateStoreAnswer({
  userMessage,
  history = [],
  knowledgeText,
  storeName,
  storePhone,
  storeAddress,
}: {
  userMessage: string;
  history?: ChatMessage[];
  knowledgeText: string;
  faqs?: FAQItem[];
  storeName?: string;
  storePhone?: string;
  storeAddress?: string;
}): Promise<string> {
  const apiKey = process.env.GEMINI_API_KEY;

  if (!apiKey || !apiKey.trim()) {
    return DEFAULT_MISSING_RESPONSE;
  }

  // Nếu là lời chào đơn thuần
  const cleanMsg = userMessage.trim().toLowerCase();
  if (/^(hi|hello|xin chào|chào bạn|chào em|alo|chào|alo bạn)$/i.test(cleanMsg)) {
    return `Xin chào các bạn! 👋 Mình là trợ lý AI thông minh các vấn đề **Hạ tầng mạng**.\n\nMình luôn sẵn sàng hỗ trợ các vấn đề về Hạ tầng mạng:\n- 💻 **Máy tính**\n- 🖨️ **Máy in**\n- 📹 **Camera**\n- 🏷️ **Barcode**\n\nBạn đang gặp sự cố hay cần hỗ trợ vấn đề gì ạ?`;
  }

  const systemInstruction = `
Bạn là Trợ lý AI Thông Minh chuyên hỗ trợ kỹ thuật và giải đáp sự cố **HẠ TẦNG MẠNG & THIẾT BỊ CỬA HÀNG**.

BẢNG DỮ LIỆU SỰ CỐ & HƯỚNG DẪN ĐÃ ĐƯỢC CẬP NHẬT (Từ Google Sheet):
=== BẮT ĐẦU DỮ LIỆU ===
${knowledgeText}
=== KẾT THÚC DỮ LIỆU ===

NGUYÊN TẮC VÀ NĂNG LỰC HIỂU NGÔN NGỮ TỰ NHIÊN:
1. **HIỂU Ý ĐỊNH VÀ TỪ NGỮ TỰ NHIÊN**:
   - Người dùng có thể miêu tả cùng 1 sự cố bằng nhiều cách khác nhau (từ địa phương, từ viết tắt, tiếng lóng, không dấu, mô tả hiện tượng).
   - Ví dụ: Bảng có "Máy in bị mờ" thì người dùng hỏi "máy in ra chữ nhạt", "may in bi mo", "in khong thay chu", "in ra bi soc trang", "sao in ra mo cam vay", "may in het muc" -> Đều hiểu là cùng một vấn đề Máy in bị mờ và trả lời theo hướng dẫn trong bảng.
2. **KHI KHÔNG CÓ TRONG DỮ LIỆU (QUY TẮC TUYỆT ĐỐI)**:
   - Nếu câu hỏi hoặc sự cố KHÔNG liên quan đến bất kỳ mục nào có trong Bảng dữ liệu (Ví dụ: trong bảng chỉ có máy in, nhưng người dùng hỏi về máy tính, màn hình, camera, barcode... mà chưa có thông tin trong bảng):
   - Bạn BẮT BUỘC trả lời ĐÚNG NGUYÊN VĂN câu sau, không thêm bớt:
   "${DEFAULT_MISSING_RESPONSE}"
3. **KHI CÓ TRONG DỮ LIỆU**:
   - Trả lời đúng trọng tâm theo hướng dẫn trong bảng, trình bày rõ ràng, dễ hiểu.
`;

  // Các model Gemini tối ưu và hỗ trợ mới nhất
  const candidateModels = [
    "gemini-3.7-flash",
    "gemini-3.6-flash",
    "gemini-flash-latest",
    "gemini-2.0-flash",
  ];

  for (const modelName of candidateModels) {
    try {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent?key=${apiKey.trim()}`;

      // Xây dựng hội thoại cho Gemini
      const contentsPayload: Array<{ role: string; parts: Array<{ text: string }> }> = [];

      // Đưa system instruction vào prompt đầu tiên
      contentsPayload.push({
        role: "user",
        parts: [{ text: `[HƯỚNG DẪN HỆ THỐNG]:\n${systemInstruction}\n\nHãy ghi nhớ toàn bộ quy tắc trên.` }],
      });
      contentsPayload.push({
        role: "model",
        parts: [{ text: `Dạ mình đã hiểu rõ và sẽ tuân thủ nghiêm ngặt các quy tắc trên.` }],
      });

      // Lịch sử chat gần nhất
      const recentHistory = history.slice(-4);
      for (const msg of recentHistory) {
        contentsPayload.push({
          role: msg.role === "user" ? "user" : "model",
          parts: [{ text: msg.content }],
        });
      }

      // Câu hỏi hiện tại
      contentsPayload.push({
        role: "user",
        parts: [{ text: userMessage }],
      });

      const response = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: contentsPayload,
          generationConfig: {
            temperature: 0.1, // Nhiệt độ thấp để AI chuẩn xác 100% theo quy tắc
            maxOutputTokens: 1000,
          },
        }),
      });

      if (!response.ok) {
        const errJson = await response.json().catch(() => ({}));
        console.warn(`Model ${modelName} trả về lỗi HTTP ${response.status}:`, errJson);
        continue; // Thử model kế tiếp
      }

      const data = await response.json();
      const text = data.candidates?.[0]?.content?.parts?.[0]?.text;

      if (text && text.trim()) {
        return text.trim();
      }
    } catch (err: any) {
      console.warn(`Lỗi khi gọi model ${modelName}:`, err.message);
    }
  }

  // Nếu tất cả các model đều không kết nối được
  return DEFAULT_MISSING_RESPONSE;
}
