import Papa from "papaparse";

export interface FAQItem {
  category?: string;
  question: string;
  answer: string;
  extra?: string;
}

export interface SheetDataResult {
  faqs: FAQItem[];
  rawText: string;
  source: "google_sheet" | "fallback_sample";
  sheetId?: string;
  lastUpdated: string;
  error?: string;
}

// In-memory cache
let cachedData: SheetDataResult | null = null;
let lastFetchTime = 0;
const CACHE_TTL_MS = 5 * 1000; // Cache 5 giây để cập nhật Google Sheet gần như tức thì

export const DEFAULT_SAMPLE_FAQS: FAQItem[] = [
  {
    category: "Thông tin chung",
    question: "Cửa hàng mở cửa từ mấy giờ đến mấy giờ?",
    answer: "Cửa hàng mở cửa từ 8:00 sáng đến 21:30 tối tất cả các ngày trong tuần.",
  },
  {
    category: "Hỗ trợ kỹ thuật",
    question: "Máy in bị mờ thì xử lý thế nào?",
    answer: "Mở máy in lắc nhẹ hộp mực, nếu lắc xong in thấy rõ hơn thì chứng tỏ máy sắp hết mực, các bạn tạo task để được thay mực mới.",
  },
];

export function extractGoogleSheetCsvUrl(urlOrId: string): string | null {
  if (!urlOrId || !urlOrId.trim()) return null;
  const cleanUrl = urlOrId.trim();

  if (cleanUrl.includes("format=csv")) {
    return cleanUrl;
  }

  let sheetId = "";
  let gid = "0";

  const matchId = cleanUrl.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  if (matchId && matchId[1]) {
    sheetId = matchId[1];
  } else if (!cleanUrl.startsWith("http")) {
    sheetId = cleanUrl;
  }

  const matchGid = cleanUrl.match(/[#&?]gid=([0-9]+)/);
  if (matchGid && matchGid[1]) {
    gid = matchGid[1];
  }

  if (!sheetId) return null;

  return `https://docs.google.com/spreadsheets/d/${sheetId}/export?format=csv&gid=${gid}`;
}

/**
 * Phân tích bảng tính linh hoạt (tự động tìm dòng tiêu đề và bỏ qua các dòng trống ở đầu)
 */
export function parseCsvRows(csvText: string): FAQItem[] {
  const parsed = Papa.parse<string[]>(csvText, {
    header: false,
    skipEmptyLines: true,
  });

  const rawRows = parsed.data || [];
  if (rawRows.length === 0) return [];

  // Tìm dòng chứa tiêu đề "Câu hỏi" / "Trả lời"
  let headerRowIndex = -1;
  let qColIndex = 0;
  let aColIndex = 1;
  let catColIndex = -1;

  for (let i = 0; i < Math.min(rawRows.length, 10); i++) {
    const row = rawRows[i];
    const qIndex = row.findIndex((cell) =>
      /câu\s*hỏi|cau\s*hoi|question|thắc\s*mắc|vấn\s*đề|tiêu\s*đề/i.test(cell.trim())
    );
    const aIndex = row.findIndex((cell) =>
      /câu\s*trả\s*lời|cau\s*tra\s*loi|answer|trả\s*lời|tra\s*loi|nội\s*dung|giải\s*đáp|hướng\s*dẫn/i.test(cell.trim())
    );

    if (qIndex !== -1 || aIndex !== -1) {
      headerRowIndex = i;
      qColIndex = qIndex !== -1 ? qIndex : 0;
      aColIndex = aIndex !== -1 ? aIndex : (qIndex === 0 ? 1 : 0);
      catColIndex = row.findIndex((cell) =>
        /chủ\s*đề|chu\s*de|category|nhóm|danh\s*mục|phân\s*loại/i.test(cell.trim())
      );
      break;
    }
  }

  const faqs: FAQItem[] = [];
  const startRow = headerRowIndex !== -1 ? headerRowIndex + 1 : 0;

  for (let i = startRow; i < rawRows.length; i++) {
    const row = rawRows[i];
    if (!row || row.every((c) => !c || !c.trim())) continue;

    const question = (row[qColIndex] || "").trim();
    const answer = (row[aColIndex] || "").trim();
    const category = catColIndex !== -1 ? (row[catColIndex] || "").trim() : undefined;

    // Lấy các cột còn lại làm thông tin phụ
    const extraDetails: string[] = [];
    for (let c = 0; c < row.length; c++) {
      if (c !== qColIndex && c !== aColIndex && c !== catColIndex) {
        const val = (row[c] || "").trim();
        if (val) extraDetails.push(val);
      }
    }

    if (question || answer) {
      faqs.push({
        category: category || undefined,
        question: question || "Thông tin chung",
        answer: answer || (extraDetails.length > 0 ? extraDetails.join(", ") : "Đang cập nhật"),
        extra: extraDetails.length > 0 ? extraDetails.join("; ") : undefined,
      });
    }
  }

  return faqs;
}

export async function getStoreKnowledgeBase(forceRefresh = false): Promise<SheetDataResult> {
  const now = Date.now();
  if (!forceRefresh && cachedData && now - lastFetchTime < CACHE_TTL_MS) {
    return cachedData;
  }

  const sheetUrl = process.env.GOOGLE_SHEET_URL;
  const csvUrl = sheetUrl ? extractGoogleSheetCsvUrl(sheetUrl) : null;

  if (!csvUrl) {
    const result: SheetDataResult = {
      faqs: DEFAULT_SAMPLE_FAQS,
      rawText: formatFaqsToText(DEFAULT_SAMPLE_FAQS),
      source: "fallback_sample",
      lastUpdated: new Date().toLocaleTimeString("vi-VN"),
    };
    cachedData = result;
    lastFetchTime = now;
    return result;
  }

  try {
    const response = await fetch(csvUrl, {
      headers: {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)",
      },
      cache: "no-store",
    });

    if (!response.ok) {
      throw new Error(`Google Sheets phản hồi mã ${response.status}. Hãy đảm bảo đã chia sẻ quyền "Bất kỳ ai có liên kết đều có thể xem".`);
    }

    const csvText = await response.text();
    const faqs = parseCsvRows(csvText);

    if (faqs.length === 0) {
      throw new Error("Không tìm thấy dòng dữ liệu nào trong Google Sheet.");
    }

    const result: SheetDataResult = {
      faqs,
      rawText: formatFaqsToText(faqs),
      source: "google_sheet",
      lastUpdated: new Date().toLocaleTimeString("vi-VN"),
    };

    cachedData = result;
    lastFetchTime = now;
    return result;
  } catch (err: any) {
    console.error("Lỗi khi đọc Google Sheet:", err);
    return {
      faqs: DEFAULT_SAMPLE_FAQS,
      rawText: formatFaqsToText(DEFAULT_SAMPLE_FAQS),
      source: "fallback_sample",
      lastUpdated: new Date().toLocaleTimeString("vi-VN"),
      error: err.message || "Không thể kết nối đến Google Sheet",
    };
  }
}

export function formatFaqsToText(faqs: FAQItem[]): string {
  return faqs
    .map((item, index) => {
      let line = `[Mục ${index + 1}]`;
      if (item.category) line += ` [Chủ đề: ${item.category}]`;
      line += `\n- Câu hỏi / Vấn đề: ${item.question}\n- Hướng dẫn / Câu trả lời: ${item.answer}`;
      if (item.extra) line += `\n- Ghi chú thêm: ${item.extra}`;
      return line;
    })
    .join("\n\n");
}
