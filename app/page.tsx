"use client";

import React, { useState, useEffect, useRef } from "react";
import ReactMarkdown from "react-markdown";
import {
  Send,
  Sparkles,
  RotateCcw,
  RefreshCw,
  Info,
  Phone,
  MapPin,
  HelpCircle,
  CheckCircle2,
  AlertCircle,
  ExternalLink,
  MessageSquare,
  Copy,
  Check,
} from "lucide-react";

interface Message {
  id: string;
  role: "user" | "assistant";
  content: string;
  time: string;
}

export default function ChatbotPage() {
  const storeName = process.env.NEXT_PUBLIC_STORE_NAME || "Cửa Hàng Của Bạn";
  const storeHotline = process.env.NEXT_PUBLIC_STORE_HOTLINE || "0988.888.888";
  const storeAddress = process.env.NEXT_PUBLIC_STORE_ADDRESS || "123 Đường Mua Sắm, Quận 1, TP. HCM";
  const defaultWelcome =
    process.env.NEXT_PUBLIC_STORE_WELCOME ||
    `Xin chào quý khách! 👋 Em là trợ lý AI thông minh của **${storeName}**.\n\nEm luôn sẵn sàng hỗ trợ anh/chị tra cứu:\n- 🏷️ Bảng giá & Chi tiết sản phẩm\n- 🚚 Phí giao hàng & Thời gian nhận\n- 🔄 Chính sách đổi trả & Bảo hành\n- ⏰ Giờ mở cửa & Địa chỉ cửa hàng\n\nAnh/chị đang quan tâm thông tin gì ạ?`;

  const [messages, setMessages] = useState<Message[]>([
    {
      id: "welcome-msg",
      role: "assistant",
      content: defaultWelcome,
      time: new Date().toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" }),
    },
  ]);

  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [isRefreshingSheet, setIsRefreshingSheet] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [showGuideModal, setShowGuideModal] = useState(false);
  const [sheetStatus, setSheetStatus] = useState<{
    source: string;
    faqCount: number;
    lastUpdated: string;
    sampleSuggestions: string[];
    sheetConfigured: boolean;
    geminiConfigured: boolean;
    error?: string;
  }>({
    source: "fallback_sample",
    faqCount: 6,
    lastUpdated: "",
    sampleSuggestions: [
      "Địa chỉ cửa hàng ở đâu?",
      "Chính sách đổi trả hàng như thế nào?",
      "Phí ship giao hàng tính thế nào?",
      "Cửa hàng mở cửa từ mấy giờ?",
    ],
    sheetConfigured: false,
    geminiConfigured: false,
  });

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Cuộn xuống tin nhắn mới nhất
  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, loading]);

  // Lấy thông tin trạng thái Sheet khi load trang
  useEffect(() => {
    fetchSheetStatus();
  }, []);

  const fetchSheetStatus = async () => {
    try {
      const res = await fetch("/api/sheet-info");
      if (res.ok) {
        const data = await res.json();
        setSheetStatus(data);
      }
    } catch (e) {
      console.error("Không lấy được thông tin sheet:", e);
    }
  };

  // Làm mới dữ liệu từ Google Sheet
  const handleRefreshSheet = async () => {
    setIsRefreshingSheet(true);
    try {
      const res = await fetch("/api/sheet-info", { method: "POST" });
      const data = await res.json();
      setSheetStatus(data);
      alert("✅ Đã đồng bộ dữ liệu mới nhất từ Google Sheets thành công!");
    } catch (e) {
      alert("⚠️ Không thể đồng bộ dữ liệu từ Google Sheets.");
    } finally {
      setIsRefreshingSheet(false);
    }
  };

  // Gửi tin nhắn
  const handleSend = async (textToSend?: string) => {
    const text = (textToSend || input).trim();
    if (!text || loading) return;

    const userMessage: Message = {
      id: "user-" + Date.now(),
      role: "user",
      content: text,
      time: new Date().toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" }),
    };

    setMessages((prev) => [...prev, userMessage]);
    setInput("");
    setLoading(true);

    try {
      const historyPayload = messages
        .filter((m) => m.id !== "welcome-msg")
        .map((m) => ({
          role: m.role,
          content: m.content,
        }));

      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: text,
          history: historyPayload,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || "Có lỗi xảy ra");
      }

      const botMessage: Message = {
        id: "bot-" + Date.now(),
        role: "assistant",
        content: data.answer || "Dạ em đã ghi nhận thông tin ạ!",
        time: new Date().toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" }),
      };

      setMessages((prev) => [...prev, botMessage]);
    } catch (err: any) {
      const errorMessage: Message = {
        id: "err-" + Date.now(),
        role: "assistant",
        content: `⚠️ Xin lỗi anh/chị, em gặp chút sự cố kết nối: ${err.message}. Vui lòng liên hệ Hotline **${storeHotline}** để được hỗ trợ ạ.`,
        time: new Date().toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" }),
      };
      setMessages((prev) => [...prev, errorMessage]);
    } finally {
      setLoading(false);
      setTimeout(() => inputRef.current?.focus(), 100);
    }
  };

  const handleClearChat = () => {
    if (confirm("Bạn có muốn làm mới cuộc trò chuyện không?")) {
      setMessages([
        {
          id: "welcome-msg",
          role: "assistant",
          content: defaultWelcome,
          time: new Date().toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" }),
        },
      ]);
    }
  };

  const handleCopy = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  return (
    <main className="w-full max-w-4xl h-[100dvh] sm:h-[88vh] bg-white sm:rounded-2xl sm:shadow-2xl flex flex-col overflow-hidden border border-slate-200">
      {/* Header */}
      <header className="bg-gradient-to-r from-emerald-600 via-teal-600 to-emerald-700 text-white px-4 py-3 sm:px-6 sm:py-4 flex items-center justify-between shadow-md select-none shrink-0">
        <div className="flex items-center gap-3">
          <div className="relative">
            <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-white/20 backdrop-blur-md flex items-center justify-center border-2 border-white/40 shadow-inner">
              <Sparkles className="w-5 h-5 sm:w-6 sm:h-6 text-yellow-300 animate-pulse" />
            </div>
            <span className="absolute bottom-0 right-0 w-3.5 h-3.5 bg-emerald-400 border-2 border-white rounded-full shadow-sm"></span>
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="font-bold text-base sm:text-lg leading-tight">{storeName}</h1>
              <span className="text-[10px] bg-emerald-500/80 px-2 py-0.5 rounded-full uppercase tracking-wider font-semibold border border-white/20">
                AI Assistant
              </span>
            </div>
            <p className="text-xs text-emerald-100 flex items-center gap-1.5 mt-0.5">
              <span className="inline-block w-1.5 h-1.5 rounded-full bg-emerald-300 animate-ping"></span>
              Đang trực tuyến • Sẵn sàng giải đáp 24/7
            </p>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-1.5 sm:gap-2">
          <button
            onClick={handleRefreshSheet}
            disabled={isRefreshingSheet}
            title="Đồng bộ lại dữ liệu từ Google Sheets"
            className="p-2 sm:px-3 sm:py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-medium flex items-center gap-1.5 transition active:scale-95 disabled:opacity-50"
          >
            <RefreshCw className={`w-4 h-4 ${isRefreshingSheet ? "animate-spin" : ""}`} />
            <span className="hidden sm:inline">Cập nhật dữ liệu</span>
          </button>

          <button
            onClick={handleClearChat}
            title="Xóa đoạn chat làm lại từ đầu"
            className="p-2 rounded-lg bg-white/10 hover:bg-white/20 transition active:scale-95"
          >
            <RotateCcw className="w-4 h-4" />
          </button>

          <button
            onClick={() => setShowGuideModal(true)}
            title="Hướng dẫn kết nối Google Drive & Vercel"
            className="p-2 rounded-lg bg-white/10 hover:bg-white/20 transition active:scale-95"
          >
            <Info className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Thông báo trạng thái nguồn dữ liệu nếu đang dùng Demo */}
      {sheetStatus.source === "fallback_sample" && (
        <div className="bg-amber-50 border-b border-amber-200 px-4 py-2 text-xs text-amber-800 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
            <span>
              Đang sử dụng dữ liệu FAQ mẫu ({sheetStatus.faqCount} câu). Bạn có thể gắn link Google Sheet của cửa hàng bất cứ lúc nào!
            </span>
          </div>
          <button
            onClick={() => setShowGuideModal(true)}
            className="text-amber-900 font-semibold underline hover:text-amber-700 ml-2 whitespace-nowrap"
          >
            Cách cài đặt
          </button>
        </div>
      )}

      {/* Vùng hiển thị tin nhắn (Chat messages) */}
      <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4 chat-scroll bg-slate-50/50">
        {messages.map((msg) => {
          const isAssistant = msg.role === "assistant";
          return (
            <div
              key={msg.id}
              className={`flex items-start gap-2.5 sm:gap-3 ${
                isAssistant ? "justify-start" : "justify-end"
              }`}
            >
              {isAssistant && (
                <div className="w-8 h-8 rounded-full bg-emerald-600 text-white flex items-center justify-center shrink-0 shadow-sm mt-0.5">
                  <Sparkles className="w-4 h-4" />
                </div>
              )}

              <div
                className={`group relative max-w-[85%] sm:max-w-[78%] rounded-2xl px-4 py-3 text-sm shadow-sm leading-relaxed ${
                  isAssistant
                    ? "bg-white text-slate-800 border border-slate-200/80 rounded-tl-sm"
                    : "bg-emerald-600 text-white rounded-tr-sm shadow-emerald-600/10"
                }`}
              >
                {/* Nội dung markdown */}
                <div className="prose prose-sm max-w-none break-words text-[13.5px] sm:text-sm">
                  <ReactMarkdown
                    components={{
                      p: ({ children }) => <p className="mb-1.5 last:mb-0">{children}</p>,
                      ul: ({ children }) => <ul className="list-disc pl-4 mb-1.5 space-y-0.5">{children}</ul>,
                      ol: ({ children }) => <ol className="list-decimal pl-4 mb-1.5 space-y-0.5">{children}</ol>,
                      li: ({ children }) => <li className="leading-snug">{children}</li>,
                      strong: ({ children }) => <strong className="font-semibold">{children}</strong>,
                      a: ({ href, children }) => (
                        <a
                          href={href}
                          target="_blank"
                          rel="noreferrer"
                          className="text-blue-600 underline font-medium hover:text-blue-800"
                        >
                          {children}
                        </a>
                      ),
                    }}
                  >
                    {msg.content}
                  </ReactMarkdown>
                </div>

                {/* Footer tin nhắn: Thời gian + Nút Copy */}
                <div
                  className={`mt-1.5 flex items-center justify-end gap-2 text-[10px] ${
                    isAssistant ? "text-slate-400" : "text-emerald-100"
                  }`}
                >
                  <span>{msg.time}</span>
                  {isAssistant && (
                    <button
                      onClick={() => handleCopy(msg.content, msg.id)}
                      className="opacity-0 group-hover:opacity-100 transition p-0.5 hover:text-slate-700"
                      title="Sao chép câu trả lời"
                    >
                      {copiedId === msg.id ? (
                        <Check className="w-3 h-3 text-emerald-600" />
                      ) : (
                        <Copy className="w-3 h-3" />
                      )}
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        })}

        {/* Loading typing indicator */}
        {loading && (
          <div className="flex items-start gap-2.5 sm:gap-3 justify-start">
            <div className="w-8 h-8 rounded-full bg-emerald-600 text-white flex items-center justify-center shrink-0 shadow-sm">
              <Sparkles className="w-4 h-4 animate-spin" />
            </div>
            <div className="bg-white border border-slate-200 rounded-2xl rounded-tl-sm px-4 py-3 shadow-sm flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-emerald-500 dot-1"></span>
              <span className="w-2 h-2 rounded-full bg-emerald-500 dot-2"></span>
              <span className="w-2 h-2 rounded-full bg-emerald-500 dot-3"></span>
              <span className="text-xs text-slate-500 ml-1">AI đang suy nghĩ và tra cứu...</span>
            </div>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Gợi ý câu hỏi nhanh (Quick Question Chips) */}
      <div className="bg-white px-3 py-2 border-t border-slate-100 shrink-0">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-xs no-scrollbar">
          <span className="text-slate-400 font-medium text-[11px] whitespace-nowrap pl-1 flex items-center gap-1">
            <HelpCircle className="w-3 h-3" /> Gợi ý:
          </span>
          {sheetStatus.sampleSuggestions.map((suggestion, index) => (
            <button
              key={index}
              disabled={loading}
              onClick={() => handleSend(suggestion)}
              className="bg-slate-100 hover:bg-emerald-50 hover:text-emerald-700 hover:border-emerald-200 text-slate-700 border border-slate-200 rounded-full px-3 py-1 whitespace-nowrap transition active:scale-95 disabled:opacity-50 text-[12px]"
            >
              {suggestion}
            </button>
          ))}
        </div>
      </div>

      {/* Khung nhập tin nhắn */}
      <footer className="p-3 sm:p-4 bg-white border-t border-slate-200 shrink-0">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSend();
          }}
          className="flex items-center gap-2"
        >
          <div className="relative flex-1">
            <input
              ref={inputRef}
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Nhập câu hỏi của bạn (VD: phí ship thế nào, đổi trả ra sao...)..."
              disabled={loading}
              className="w-full pl-4 pr-10 py-2.5 sm:py-3 bg-slate-100/80 focus:bg-white text-sm rounded-xl border border-slate-200 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 outline-none transition disabled:opacity-50 text-slate-800 placeholder:text-slate-400"
            />
          </div>

          <button
            type="submit"
            disabled={!input.trim() || loading}
            className="p-2.5 sm:p-3 bg-emerald-600 hover:bg-emerald-700 active:scale-95 text-white rounded-xl font-medium shadow-md shadow-emerald-600/20 transition disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center shrink-0"
          >
            <Send className="w-4 h-4 sm:w-5 sm:h-5" />
          </button>
        </form>

        {/* Thông tin hỗ trợ & liên hệ hotline chân trang */}
        <div className="flex items-center justify-between mt-2 px-1 text-[11px] text-slate-400">
          <div className="flex items-center gap-3">
            <span className="flex items-center gap-1 hover:text-slate-600 transition">
              <Phone className="w-3 h-3 text-emerald-600" /> {storeHotline}
            </span>
            <span className="hidden sm:flex items-center gap-1 hover:text-slate-600 transition">
              <MapPin className="w-3 h-3 text-emerald-600" /> {storeAddress}
            </span>
          </div>
          <span>Được tối ưu bởi Gemini AI</span>
        </div>
      </footer>

      {/* Modal Hướng Dẫn Cấu Hình Google Sheets & Vercel */}
      {showGuideModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b pb-3">
              <h3 className="font-bold text-base sm:text-lg text-slate-900 flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-emerald-600" />
                Hướng Dẫn Cập Nhật Link Google Sheets
              </h3>
              <button
                onClick={() => setShowGuideModal(false)}
                className="text-slate-400 hover:text-slate-600 text-sm font-bold p-1"
              >
                ✕
              </button>
            </div>

            <div className="space-y-3 text-xs sm:text-sm text-slate-700 leading-relaxed">
              <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3">
                <p className="font-semibold text-emerald-900 mb-1">
                  💡 Bước 1: Tạo Google Trang Tính (Google Sheets)
                </p>
                <p className="text-emerald-800">
                  Tạo 1 bảng tính mới gồm 2 cột chính:
                </p>
                <ul className="list-disc pl-5 mt-1 text-emerald-800 space-y-0.5">
                  <li><strong>Cột A:</strong> <code>Câu hỏi</code> (Ví dụ: <em>Phí ship, Địa chỉ, Bảng giá...</em>)</li>
                  <li><strong>Cột B:</strong> <code>Câu trả lời</code> (Nội dung chi tiết giải đáp cho khách)</li>
                </ul>
              </div>

              <div className="bg-slate-50 border border-slate-200 rounded-xl p-3">
                <p className="font-semibold text-slate-900 mb-1">
                  🔗 Bước 2: Chia sẻ công khai link Sheet
                </p>
                <p>
                  Bấm nút <strong>Chia sẻ (Share)</strong> ở góc phải Google Sheet ➡️ Chọn mục <strong>"Bất kỳ ai có đường liên kết đều có thể xem" (Viewer)</strong> ➡️ Sao chép liên kết.
                </p>
              </div>

              <div className="bg-slate-50 border border-slate-200 rounded-xl p-3">
                <p className="font-semibold text-slate-900 mb-1">
                  🚀 Bước 3: Cấu hình biến môi trường trên Vercel
                </p>
                <p>
                  Khi deploy lên Vercel, vào mục <strong>Settings ➡️ Environment Variables</strong> và thêm:
                </p>
                <div className="bg-slate-900 text-slate-100 p-2.5 rounded-lg font-mono text-[11px] mt-1.5 space-y-1">
                  <div>GOOGLE_SHEET_URL=link_google_sheet_cua_ban</div>
                  <div>GEMINI_API_KEY=api_key_lay_tai_aistudio.google.com</div>
                  <div>NEXT_PUBLIC_STORE_NAME=Tên Shop Của Bạn</div>
                </div>
              </div>
            </div>

            <div className="pt-2 flex justify-end">
              <button
                onClick={() => setShowGuideModal(false)}
                className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold px-4 py-2 rounded-xl transition"
              >
                Đã hiểu, đóng lại
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
