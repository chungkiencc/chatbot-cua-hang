import { GoogleGenerativeAI } from "@google/generative-ai";
import { FAQItem } from "./google-sheets";

export interface ChatMessage {
  role: "user" | "assistant" | "system";
  content: string;
}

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
  storeName?: string;
  storePhone?: string;
  storeAddress?: string;
}): Promise<string> {
  const apiKey = process.env.GEMINI_API_KEY;

  if (!apiKey || apiKey.trim() === "") {
    return (
      "⚠️ **Chưa cấu hình GEMINI_API_KEY!**\n\n" +
      "Để kích hoạt tính năng AI thông minh:\n" +
      "1. Truy cập [Google AI Studio](https://aistudio.google.com/app/apikey) lấy API Key miễn phí.\n" +
      "2. Điền `GEMINI_API_KEY=your_key` vào file `.env.local` hoặc phần Environment Variables trên Vercel.\n\n" +
      "*(Hiện tại em đang dùng chế độ mẫu tạm thời)*"
    );
  }

  const genAI = new GoogleGenerativeAI(apiKey);
  // Sử dụng gemini-1.5-flash hoặc gemini-2.0-flash
  const model = genAI.getGenerativeModel({
    model: "gemini-1.5-flash",
  });

  const systemInstruction = `
Bạn là Trợ lý Ảo / Chuyên viên Tư Vấn Bán Hàng & Chăm Sóc Khách Hàng thông minh của "${storeName || "Cửa Hàng"}".

THÔNG TIN CỦA CỬA HÀNG:
- Tên shop: ${storeName || "Cửa Hàng"}
- Hotline / Zalo: ${storePhone || "Chưa cập nhật"}
- Địa chỉ: ${storeAddress || "Chưa cập nhật"}

BẢNG CÂU HỎI VÀ DỮ LIỆU CỦA SHOP (Từ Google Sheet / Drive):
=== BẮT ĐẦU DỮ LIỆU SHOP ===
${knowledgeText}
=== KẾT THÚC DỮ LIỆU SHOP ===

NGUYÊN TẮC VÀ PHONG CÁCH TRẢ LỜI:
1. Bạn đóng vai là nhân viên tư vấn nhiệt tình, thân thiện, lễ phép (xưng "Em", gọi khách là "Anh/Chị" hoặc "Bạn").
2. Hãy SUY ĐOÁN NGỮ NGHĨA câu hỏi của khách. Khách có thể dùng từ ngữ tự nhiên, viết tắt, không dấu hoặc hỏi tắt (Ví dụ: "ship sao shop?", "có đc kiểm tra hàng ko", "đổi trả ntn", "mấy giờ đóng cửa"). Hãy so khớp với câu hỏi và câu trả lời tương ứng trong Bảng dữ liệu của Shop để đưa ra câu trả lời chuẩn xác.
3. Nếu khách hỏi thông tin CÓ trong bảng dữ liệu: Hãy trả lời đầy đủ, rõ ràng, gạch đầu dòng các ý quan trọng nếu cần.
4. Nếu khách hỏi thông tin HOÀN TOÀN KHÔNG CÓ trong bảng dữ liệu: Lịch sự thông báo shop chưa có thông tin cụ thể về vấn đề này và hướng dẫn khách liên hệ trực tiếp Hotline/Zalo (${storePhone || "của shop"}) hoặc ghé địa chỉ (${storeAddress || "của shop"}) để được hỗ trợ chu đáo nhất. Tuyệt đối không tự bịa đặt sai giá hoặc sai chính sách.
5. Nếu khách chỉ chào hỏi ("hi", "hello", "alo shop", "shop ơi"): Hãy chào đón niềm nở và gợi ý 2-3 chủ đề shop có thể giải đáp (giá, giao hàng, bảo hành...).
6. Trình bày định dạng Markdown sạch đẹp, có thể dùng emoji nhẹ nhàng, chuyên nghiệp.
`;

  try {
    // Chuẩn bị chat history
    const contents: Array<{ role: string; parts: Array<{ text: string }> }> = [];

    // Thêm prompt hệ thống ở đầu
    contents.push({
      role: "user",
      parts: [{ text: `[HƯỚNG DẪN HỆ THỐNG]:\n${systemInstruction}\n\nHãy ghi nhớ hướng dẫn này để trả lời các câu hỏi tiếp theo.` }],
    });
    contents.push({
      role: "model",
      parts: [{ text: `Dạ em đã hiểu rõ vai trò và dữ liệu của shop ${storeName || ""}. Em sẵn sàng hỗ trợ khách hàng chu đáo ạ!` }],
    });

    // Thêm các tin nhắn gần nhất trong lịch sử (tối đa 6 tin)
    const recentHistory = history.slice(-6);
    for (const msg of recentHistory) {
      contents.push({
        role: msg.role === "user" ? "user" : "model",
        parts: [{ text: msg.content }],
      });
    }

    // Tin nhắn hiện tại của user
    contents.push({
      role: "user",
      parts: [{ text: userMessage }],
    });

    const result = await model.generateContent({
      contents,
      generationConfig: {
        temperature: 0.4, // Giữ độ chính xác cao bám sát dữ liệu
        maxOutputTokens: 1000,
      },
    });

    const responseText = result.response.text();
    return responseText || "Dạ, em chưa hiểu rõ ý của anh/chị. Anh/chị có thể nói rõ hơn giúp em được không ạ?";
  } catch (error: any) {
    console.error("Lỗi khi gọi Gemini API:", error);
    if (error.message?.includes("API_KEY_INVALID") || error.message?.includes("API key not valid")) {
      return "⚠️ **GEMINI_API_KEY không hợp lệ.** Hãy kiểm tra lại API Key trong cài đặt Vercel hoặc file `.env.local` bạn nhé!";
    }
    return `Dạ, hệ thống đang gặp chút gián đoạn kết nối (${error.message || "Lỗi AI"}). Anh/chị vui lòng liên hệ hotline/Zalo: **${storePhone || "của shop"}** để được hỗ trợ ngay ạ!`;
  }
}
