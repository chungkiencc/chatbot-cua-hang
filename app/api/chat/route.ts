import { NextRequest, NextResponse } from "next/server";
import { getStoreKnowledgeBase } from "@/lib/google-sheets";
import { generateStoreAnswer, ChatMessage } from "@/lib/gemini";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { message, history = [] } = body;

    if (!message || typeof message !== "string" || !message.trim()) {
      return NextResponse.json(
        { error: "Tin nhắn không được để trống" },
        { status: 400 }
      );
    }

    // 1. Lấy dữ liệu FAQ từ Google Sheet / Cache
    const sheetData = await getStoreKnowledgeBase();

    const storeName = process.env.NEXT_PUBLIC_STORE_NAME || "Cửa Hàng";
    const storePhone = process.env.NEXT_PUBLIC_STORE_HOTLINE || "Hotline Cửa Hàng";
    const storeAddress = process.env.NEXT_PUBLIC_STORE_ADDRESS || "Địa Chỉ Cửa Hàng";

    // 2. Gọi Gemini AI xử lý và so khớp ngữ nghĩa (kèm fallback thông minh từ Sheet)
    const answer = await generateStoreAnswer({
      userMessage: message.trim(),
      history: history as ChatMessage[],
      knowledgeText: sheetData.rawText,
      faqs: sheetData.faqs,
      storeName,
      storePhone,
      storeAddress,
    });

    return NextResponse.json({
      answer,
      source: sheetData.source,
      lastUpdated: sheetData.lastUpdated,
      faqCount: sheetData.faqs.length,
    });
  } catch (error: any) {
    console.error("Lỗi API /api/chat:", error);
    return NextResponse.json(
      {
        error: "Đã có lỗi xảy ra trong quá trình xử lý tin nhắn.",
        details: error.message,
      },
      { status: 500 }
    );
  }
}
