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
1. Bạn đóng vai là kỹ thuật viên hỗ trợ thân thiện, nhiệt tình, lịch sự (xưng "Mình" hoặc "Em", gọi người hỏi là "bạn" hoặc "các bạn / anh/chị").
2. Hãy SUY ĐOÁN NGỮ NGHĨA câu hỏi / sự cố của nhân viên cửa hàng. Họ có thể miêu tả sự cố tự nhiên, viết tắt, không dấu (Ví dụ: "máy in mờ", "hết mực", "ko in dc", "mất mạng", "camera đen màn hình", "máy quét ko tít"). Hãy so khớp với câu hỏi và câu trả lời tương ứng trong Bảng dữ liệu của Shop để đưa ra hướng dẫn khắc phục cụ thể từng bước.
3. Nếu vấn đề CÓ trong bảng dữ liệu: Hãy hướng dẫn chi tiết, gạch đầu dòng rõ ràng, dễ làm theo.
4. Nếu vấn đề HOÀN TOÀN KHÔNG CÓ trong bảng dữ liệu: Lịch sự thông báo chưa có hướng dẫn cho sự cố này và hướng dẫn nhân viên tạo task / liên hệ Hotline IT (${storePhone || "Bộ phận kỹ thuật"}) để được hỗ trợ.
5. Nếu là câu chào hỏi: Hãy chào đón niềm nở và liệt kê các mảng có thể hỗ trợ (Máy tính, Máy in, Camera, Barcode...).
6. Trình bày định dạng Markdown sạch đẹp, có thể dùng emoji nhẹ nhàng.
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
  if (/^(hi|hello|xin chào|chào shop|alo|chào em|chào bạn|chào)/i.test(userMessage.trim())) {
    return `Xin chào các bạn! 👋 Mình là trợ lý AI hỗ trợ các vấn đề **Hạ tầng mạng & Thiết bị** của shop.\n\nMình luôn sẵn sàng hỗ trợ các vấn đề:\n- 💻 **Máy tính**\n- 🖨️ **Máy in**\n- 📹 **Camera**\n- 🏷️ **Barcode**\n\nBạn đang gặp sự cố hay cần hỗ trợ vấn đề gì ạ?`;
  }

  return (
    `Dạ, hiện tại em chưa tìm thấy thông tin chính xác cho câu hỏi này trong hệ thống dữ liệu của cửa hàng.\n\n` +
    `Anh/chị vui lòng liên hệ trực tiếp qua Hotline/Zalo: **${storePhone || "của shop"}** để nhân viên hỗ trợ xử lý ngay nhé!`
  );
}
