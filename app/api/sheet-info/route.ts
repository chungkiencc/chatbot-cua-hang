import { NextResponse } from "next/server";
import { getStoreKnowledgeBase } from "@/lib/google-sheets";

export const dynamic = "force-dynamic";

export async function GET() {
  const sheetData = await getStoreKnowledgeBase(false);
  const sampleSuggestions = sheetData.faqs.slice(0, 8).map((f) => f.question);

  return NextResponse.json({
    source: sheetData.source,
    faqCount: sheetData.faqs.length,
    lastUpdated: sheetData.lastUpdated,
    sampleSuggestions,
    error: sheetData.error,
    sheetConfigured: !!process.env.GOOGLE_SHEET_URL,
    geminiConfigured: !!process.env.GEMINI_API_KEY,
  });
}

export async function POST() {
  // Bắt buộc làm mới dữ liệu từ Google Sheet
  const sheetData = await getStoreKnowledgeBase(true);
  const sampleSuggestions = sheetData.faqs.slice(0, 8).map((f) => f.question);

  return NextResponse.json({
    message: "Đã làm mới dữ liệu từ Google Sheets thành công!",
    source: sheetData.source,
    faqCount: sheetData.faqs.length,
    lastUpdated: sheetData.lastUpdated,
    sampleSuggestions,
    error: sheetData.error,
  });
}
