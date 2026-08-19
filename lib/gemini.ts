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
Bạn là Trợ lý Ảo / Chuyên viên Tư Vấn Bán Hàng & CSKH thông minh của "${storeName || "Cửa Hàng"}".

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
2. Hãy SUY ĐOÁN NGỮ NGHĨA câu hỏi của khách. Khách có thể dùng từ ngữ tự nhiên, viết tắt, không dấu hoặc hỏi tắt (Ví dụ: "máy in mờ", "hết mực", "in ko rõ"). Hãy so khớp với câu hỏi và câu trả lời tương ứng trong Bảng dữ liệu của Shop để đưa ra câu trả lời chuẩn xác.
3. Nếu khách hỏi thông tin CÓ trong bảng dữ liệu: Hãy trả lời đầy đủ, rõ ràng, gạch đầu dòng các ý quan trọng nếu cần.
4. Nếu khách hỏi thông tin HOÀN TOÀN KHÔNG CÓ trong bảng dữ liệu: Lịch sự thông báo chưa có thông tin và hướng dẫn liên hệ hotline/Zalo (${storePhone || "của shop"}).
5. Nếu khách chào hỏi ("hi", "hello", "alo"): Hãy chào đón niềm nở và gợi ý một số chủ đề hỗ trợ.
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
          parts: [{ text: `Dạ em đã hiểu rõ vai trò và dữ liệu của shop ${storeName || ""}. Em sẵn sàng hỗ trợ chu đáo ạ!` }],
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
            temperature: 0.3,
            maxOutputTokens: 1000,
          },
        });

        const responseText = result.response.text();
        if (responseText && responseText.trim()) {
          return responseText;
        }
      } catch (err: any) {
        console.warn(`Model ${modelName} gặp lỗi:`, err.message);
        // Tiếp tục thử model tiếp theo trong danh sách candidateModels
      }
    }
  }

  // Nếu Gemini API gặp sự cố (ví dụ lỗi 404 model / mạng), sử dụng bộ suy đoán dữ liệu thông minh từ Google Sheet
  const fallbackAnswer = findBestMatchFromFaqs(userMessage, faqs);
  if (fallbackAnswer) {
    return fallbackAnswer;
  }

  // Nếu là câu chào hỏi
  if (/^(hi|hello|xin chào|chào shop|alo|chào em|chào bạn)/i.test(userMessage.trim())) {
    return `Dạ, em xin chào anh/chị! Em là trợ lý của **${storeName || "Cửa Hàng"}**. Em có thể hỗ trợ anh/chị giải đáp thắc mắc gì về sản phẩm, kỹ thuật hay chính sách ạ?`;
  }

  return (
    `Dạ, hiện tại em chưa tìm thấy thông tin chính xác cho câu hỏi này trong hệ thống dữ liệu của cửa hàng.\n\n` +
    `Anh/chị vui lòng liên hệ trực tiếp qua Hotline/Zalo: **${storePhone || "của shop"}** để nhân viên hỗ trợ xử lý ngay nhé!`
  );
}
