import { NextRequest, NextResponse } from "next/server";
import { getStoreKnowledgeBase } from "@/lib/google-sheets";
import { matchFaqFromSheet } from "@/lib/matcher";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { message } = body;

    if (!message || typeof message !== "string" || !message.trim()) {
      return NextResponse.json(
        { error: "Tin nhắn không được để trống" },
        { status: 400 }
      );
    }

    // 1. Lấy dữ liệu FAQ trực tiếp từ Google Sheet (cache ngắn 5s, không dính cache Next.js)
    const sheetData = await getStoreKnowledgeBase();

    // 2. So khớp trực tiếp đúng hoặc gần đúng với câu hỏi trên Google Sheet (phản hồi tức thì)
    const answer = matchFaqFromSheet(message.trim(), sheetData.faqs);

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
