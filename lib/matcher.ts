import { FAQItem } from "./google-sheets";

export const DEFAULT_MISSING_RESPONSE =
  "Câu hỏi này chưa được cập nhật, để xử lý kịp thời, các bạn gửi lên gr Zalo Hạ Tầng Mạng";

// Các từ chung chung không dùng một mình để kết luận khớp (tránh "máy tính" khớp nhầm "máy in")
const GENERIC_WORDS = new Set([
  "may",
  "bi",
  "khong",
  "co",
  "la",
  "gi",
  "sao",
  "nhu",
  "the",
  "nao",
  "voi",
  "cua",
  "cac",
  "ban",
  "em",
  "anh",
  "chi",
  "minh",
  "shop",
  "cho",
  "hoi",
  "ve",
  "tu",
  "den",
  "duoc",
  "thi",
  "va",
  "hay",
  "hoac",
  "cach",
  "xu",
  "ly",
  "sua",
  "loi",
  "len",
  "ra",
  "vao",
  "mat",
  "het",
]);

const ABBREVIATION_MAP: Record<string, string> = {
  kg: "khong",
  ko: "khong",
  k: "khong",
  kh: "khong",
  hok: "khong",
  dc: "duoc",
  dk: "duoc",
  ktra: "kiem tra",
  kt: "kiem tra",
  mk: "pass",
  pw: "pass",
  password: "pass",
  matkhau: "pass",
  ad: "admin",
};

/**
 * Chuẩn hóa chuỗi tiếng Việt: chữ thường, bỏ dấu, xử lý đ -> d, chuẩn hóa viết tắt
 */
export function normalizeText(str: string): string {
  const noDiacritics = str
    .toLowerCase()
    .replace(/đ/g, "d")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  if (!noDiacritics) return "";

  return noDiacritics
    .split(" ")
    .map((token) => ABBREVIATION_MAP[token] || token)
    .join(" ");
}

/**
 * Khoảng cách Levenshtein để chịu lỗi gõ sai 1-2 ký tự
 */
function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (a.length === 0) return b.length;
  if (b.length === 0) return a.length;

  const matrix: number[][] = [];
  for (let i = 0; i <= b.length; i++) matrix[i] = [i];
  for (let j = 0; j <= a.length; j++) matrix[0][j] = j;

  for (let i = 1; i <= b.length; i++) {
    for (let j = 1; j <= a.length; j++) {
      const cost = b.charAt(i - 1) === a.charAt(j - 1) ? 0 : 1;
      matrix[i][j] = Math.min(
        matrix[i - 1][j] + 1,
        matrix[i][j - 1] + 1,
        matrix[i - 1][j - 1] + cost
      );
    }
  }
  return matrix[b.length][a.length];
}

/**
 * Kiểm tra hai từ có giống nhau hoặc gần đúng (lệch tối đa 1 ký tự với từ >= 5 ký tự để tránh nhầm "tính" với "hình")
 */
function isTokenMatch(a: string, b: string): boolean {
  if (a === b) return true;
  if (a.length >= 5 && b.length >= 5 && levenshtein(a, b) <= 1) return true;
  return false;
}

/**
 * Độ tương đồng ký tự theo cặp 2 ký tự (Dice coefficient)
 */
function diceSimilarity(a: string, b: string): number {
  if (!a || !b) return 0;
  if (a === b) return 1;
  if (a.length < 2 || b.length < 2) return 0;

  const bigramsA = new Map<string, number>();
  for (let i = 0; i < a.length - 1; i++) {
    const bg = a.slice(i, i + 2);
    bigramsA.set(bg, (bigramsA.get(bg) || 0) + 1);
  }

  let matches = 0;
  for (let i = 0; i < b.length - 1; i++) {
    const bg = b.slice(i, i + 2);
    const count = bigramsA.get(bg) || 0;
    if (count > 0) {
      bigramsA.set(bg, count - 1);
      matches++;
    }
  }

  return (2 * matches) / (a.length - 1 + (b.length - 1));
}

function scoreQuestion(cleanUser: string, cleanQ: string): number {
  if (!cleanUser || !cleanQ) return 0;

  // 1. Khớp chính xác 100%
  if (cleanUser === cleanQ) return 1.0;

  const userTokens = cleanUser.split(" ").filter(Boolean);
  const qTokens = cleanQ.split(" ").filter(Boolean);

  // Tách từ khóa đặc trưng (không phải từ chung chung)
  const qSpecific = qTokens.filter((t) => !GENERIC_WORDS.has(t));
  const userSpecific = userTokens.filter((t) => !GENERIC_WORDS.has(t));

  // Nếu câu hỏi trong Sheet có từ khóa đặc trưng, người dùng PHẢI khớp ít nhất 1 từ khóa đặc trưng
  if (qSpecific.length > 0) {
    const matchedSpecific = qSpecific.filter((qt) =>
      userTokens.some((ut) => isTokenMatch(ut, qt))
    );
    if (matchedSpecific.length === 0) {
      return 0;
    }
  }

  // 2. Một chuỗi chứa trọn vẹn chuỗi kia (ví dụ user gõ "pass admin" hoặc "máy in bị mờ quá")
  if (cleanUser.includes(cleanQ)) {
    return 0.95;
  }
  if (cleanQ.includes(cleanUser) && cleanUser.length >= 4) {
    // Tỷ lệ độ dài để ưu tiên câu sát nhất
    return 0.75 + 0.2 * (cleanUser.length / cleanQ.length);
  }

  // 3. Tính tỷ lệ trùng từ (có chịu lỗi chính tả 1 ký tự)
  const matchedQ = qTokens.filter((qt) =>
    userTokens.some((ut) => isTokenMatch(ut, qt))
  ).length;
  const matchedUser = userTokens.filter((ut) =>
    qTokens.some((qt) => isTokenMatch(ut, qt))
  ).length;

  const recallQ = matchedQ / qTokens.length; // Độ phủ câu hỏi trong Sheet
  const precisionUser = matchedUser / userTokens.length; // Độ khớp câu người dùng
  const f1Token =
    recallQ + precisionUser > 0
      ? (2 * recallQ * precisionUser) / (recallQ + precisionUser)
      : 0;

  // Tỷ lệ khớp riêng các từ đặc trưng
  let specificRatio = 1;
  if (qSpecific.length > 0 && userSpecific.length > 0) {
    const matchedSpecQ = qSpecific.filter((qt) =>
      userSpecific.some((ut) => isTokenMatch(ut, qt))
    ).length;
    specificRatio = matchedSpecQ / qSpecific.length;
  }

  // 4. Độ tương đồng ký tự (Dice)
  const charSim = diceSimilarity(cleanUser, cleanQ);

  // Tổng hợp điểm (ưu tiên từ khóa đặc trưng + F1 từ + tương đồng ký tự)
  return f1Token * 0.55 + specificRatio * 0.25 + charSim * 0.2;
}

export function matchFaqFromSheet(userMessage: string, faqs: FAQItem[]): string {
  const trimmed = userMessage.trim();
  const cleanUser = normalizeText(trimmed);

  // Lời chào đơn thuần
  if (/^(hi|hello|xin chao|chao ban|chao em|alo|chao|alo ban)$/i.test(cleanUser)) {
    return `Xin chào các bạn! 👋 Mình là trợ lý AI thông minh các vấn đề **Hạ tầng mạng**.\n\nMình luôn sẵn sàng hỗ trợ các vấn đề về Hạ tầng mạng:\n- 💻 **Máy tính**\n- 🖨️ **Máy in**\n- 📹 **Camera**\n- 🏷️ **Barcode**\n\nBạn đang gặp sự cố hay cần hỗ trợ vấn đề gì ạ?`;
  }

  if (!faqs || faqs.length === 0 || !cleanUser) {
    return DEFAULT_MISSING_RESPONSE;
  }

  let bestItem: FAQItem | null = null;
  let bestScore = 0;

  for (const item of faqs) {
    const cleanQ = normalizeText(item.question);
    const score = scoreQuestion(cleanUser, cleanQ);
    if (score > bestScore) {
      bestScore = score;
      bestItem = item;
    }
  }

  // Ngưỡng khớp gần đúng >= 0.55
  if (bestItem && bestScore >= 0.55) {
    return bestItem.extra
      ? `${bestItem.answer}\n\n*(Ghi chú: ${bestItem.extra})*`
      : bestItem.answer;
  }

  return DEFAULT_MISSING_RESPONSE;
}
