import { GoogleGenerativeAI } from "@google/generative-ai";
import { FAQItem } from "./google-sheets";

export interface ChatMessage {
  role: "user" | "assistant" | "system";
  content: string;
}

/**
 * Tìm câu trả lời gần nhất trong Google Sheet bằng thuật toán so khớp từ khóa (Fuzzy Matcher)
 * Hoạt động độc lập như giải pháp dự phòng 100% không sợ lỗi mạng hay lỗi AI.
 */
function findBestMatchFromFaqs(userMessage: string, faqs: FAQItem[]): string | null {
  if (!faqs || faqs.length === 0) return null;

  const normalize = (str: string) =>
    str
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^\w\s]/g, " ")
      .trim();

  const cleanUserMsg = normalize(userMessage);
  const userWords = cleanUserMsg.split(/\s+/).filter((w) => w.length > 1);

  let bestMatch: FAQItem | null = null;
  let highestScore = 0;

  for (const item of faqs) {
    const cleanQ = normalize(item.question);
    const cleanA = normalize(item.answer);
    const cleanCat = item.category ? normalize(item.category) : "";

    let score = 0;

    // So khớp chính xác hoặc chứa toàn bộ cụm từ
    if (cleanUserMsg.includes(cleanQ) || cleanQ.includes(cleanUserMsg)) {
      score += 10;
    }

    // Đếm số từ khóa xuất hiện
    for (const word of userWords) {
      if (cleanQ.includes(word)) score += 3;
      if (cleanCat.includes(word)) score += 2;
      if (cleanA.includes(word)) score += 1;
    }

    if (score > highestScore) {
      highestScore = score;
      bestMatch = item;
    }
  }

  if (bestMatch && highestScore >= 2) {
    return (
      `Dạ, đối với vấn đề **"${bestMatch.question}"**, em xin gửi thông tin hướng dẫn như sau ạ:\n\n` +
      `📌 ${bestMatch.answer}` +
      (bestMatch.extra ? `\n\n*(Ghi chú thêm: ${bestMatch.extra})*` : "")
    );
  }

  return null;
}

export async function generateStoreAnswer({
  userMessage,
  history = [],
  knowledgeText,
  faqs = [],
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

  const systemInstruction = `
Bạn là Trợ lý AI Thông Minh chuyên hỗ trợ và xử lý các vấn đề **HẠ TẦNG MẠNG & THIẾT BỊ CỬA HÀNG** của "${storeName || "Cửa Hàng"}".

CÁC LĨNH VỰC HỖ TRỢ CHÍNH:
- 💻 Máy tính, máy POS, kết nối mạng LAN / Wifi, đường truyền Internet
- 🖨️ Máy in hóa đơn, máy in văn phòng, lỗi kẹt giấy, máy in bị mờ, hết mực
- 📹 Hệ thống Camera an ninh, đầu ghi, mất tín hiệu hình ảnh
- 🏷️ Máy quét Barcode (máy đọc mã vạch), máy in tem mã vạch

THÔNG TIN LIÊN HỆ KHI CẦN HỖ TRỢ TRỰC TIẾP:
- Đơn vị: ${storeName || "Bộ phận IT Cửa Hàng"}
- Hotline / Kỹ thuật hỗ trợ: ${storePhone || "Hotline IT"}
- Địa chỉ / Bộ phận: ${storeAddress || "Hạ tầng mạng"}

BẢNG CÂU HỎI VÀ DỮ LIỆU CỦA SHOP (Từ Google Sheet / Drive):
=== BẮT ĐẦU DỮ LIỆU SHOP ===
${knowledgeText}
=== KẾT THÚC DỮ LIỆU SHOP ===

NGUYÊN TẮC VÀ PHONG CÁCH TRẢ LỜI:
1. Bạn đóng vai là kỹ thuật viên hỗ trợ thân thiện, nhiệt tình, lịch sự (xưng "Mình" hoặc "Em", gọi người hỏi là "bạn" hoặc "các bạn").
2. **SUY ĐOÁN NGỮ NGHĨA TỰ NHIÊN (RẤT QUAN TRỌNG)**: 
   - Nhân viên có thể miêu tả sự cố bằng nhiều cách nói khác nhau (ví dụ: "máy in mờ", "in ko ra chữ", "chữ bị nhạt", "may in bi mo", "bản in bị sọc trắng", "hết mực", "chuột đơ", "chuột ko di chuyển", "chuột bị liệt"...).
   - Hãy linh hoạt suy luận ý định và so khớp ngữ nghĩa với các câu hỏi / hướng dẫn trong Bảng dữ liệu của Shop để đưa ra câu trả lời chuẩn xác.
3. Nếu vấn đề CÓ hướng dẫn trong bảng dữ liệu: Hãy hướng dẫn chi tiết từng bước, gạch đầu dòng rõ ràng, dễ làm theo.
4. **QUY TẮC BẮT BUỘC KHI CHƯA CÓ TRONG CSDL**: 
   - Nếu câu hỏi hoặc sự cố HOÀN TOÀN CHƯA CÓ thông tin / hướng dẫn tương tự trong Bảng dữ liệu: Bạn BẮT BUỘC PHẢI TRẢ LỜI ĐÚNG NGUYÊN VĂN:
   "Câu hỏi này chưa được cập nhật, để xử lý kịp thời, các bạn gửi lên gr Zalo Hạ Tầng Mạng"
   - Tuyệt đối không tự bịa đặt hướng dẫn kỹ thuật không có trong bảng.
5. Nếu là câu chào hỏi đơn thuần: Hãy chào đón niềm nở và liệt kê các mảng có thể hỗ trợ (Máy tính, Máy in, Camera, Barcode...).
6. Trình bày định dạng Markdown sạch đẹp.
`;

  // Thử các model Gemini phổ biến nhất
  const candidateModels = [
    "gemini-1.5-flash-latest",
    "gemini-1.5-flash",
    "gemini-2.0-flash",
    "gemini-pro",
    "gemini-1.5-pro",
  ];

  if (apiKey && apiKey.trim()) {
    const genAI = new GoogleGenerativeAI(apiKey.trim());

    for (const modelName of candidateModels) {
      try {
        const model = genAI.getGenerativeModel({ model: modelName });

        const contents: Array<{ role: string; parts: Array<{ text: string }> }> = [];
        contents.push({
          role: "user",
          parts: [{ text: `[HƯỚNG DẪN HỆ THỐNG]:\n${systemInstruction}\n\nHãy ghi nhớ hướng dẫn này để trả lời các câu hỏi tiếp theo.` }],
        });
        contents.push({
          role: "model",
          parts: [{ text: `Dạ mình đã hiểu rõ vai trò và dữ liệu của Hạ Tầng Mạng. Mình sẵn sàng hỗ trợ chu đáo ạ!` }],
        });

        const recentHistory = history.slice(-6);
        for (const msg of recentHistory) {
          contents.push({
            role: msg.role === "user" ? "user" : "model",
            parts: [{ text: msg.content }],
          });
        }

        contents.push({
          role: "user",
          parts: [{ text: userMessage }],
        });

        const result = await model.generateContent({
          contents,
          generationConfig: {
            temperature: 0.2, // Nhiệt độ thấp giúp AI bám sát dữ liệu và quy tắc
            maxOutputTokens: 1000,
          },
        });

        const responseText = result.response.text();
        if (responseText && responseText.trim()) {
          return responseText;
        }
      } catch (err: any) {
        console.warn(`Model ${modelName} gặp lỗi:`, err.message);
      }
    }
  }

  // Nếu Gemini API gặp sự cố, sử dụng bộ suy đoán dữ liệu thông minh từ Google Sheet
  const fallbackAnswer = findBestMatchFromFaqs(userMessage, faqs);
  if (fallbackAnswer) {
    return fallbackAnswer;
  }

  // Nếu là câu chào hỏi
  if (/^(hi|hello|xin chào|chào shop|alo|chào em|chào bạn|chào)/i.test(userMessage.trim())) {
    return `Xin chào các bạn! 👋 Mình là trợ lý AI hỗ trợ các vấn đề **Hạ tầng mạng & Thiết bị** của shop.\n\nMình luôn sẵn sàng hỗ trợ các vấn đề:\n- 💻 **Máy tính**\n- 🖨️ **Máy in**\n- 📹 **Camera**\n- 🏷️ **Barcode**\n\nBạn đang gặp sự cố hay cần hỗ trợ vấn đề gì ạ?`;
  }

  return "Câu hỏi này chưa được cập nhật, để xử lý kịp thời, các bạn gửi lên gr Zalo Hạ Tầng Mạng";
}
