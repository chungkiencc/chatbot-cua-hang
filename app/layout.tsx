import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: process.env.NEXT_PUBLIC_STORE_NAME ? `${process.env.NEXT_PUBLIC_STORE_NAME} - Trợ Lý Tư Vấn AI` : "Trợ Lý Chatbot Cửa Hàng",
  description: "Chatbot thông minh hỗ trợ giải đáp thắc mắc, tư vấn giá, sản phẩm và chính sách cửa hàng 24/7.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="vi">
      <head>
        <meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=0" />
      </head>
      <body className="min-h-screen bg-slate-100 flex flex-col items-center justify-center p-0 sm:p-4 md:p-6 antialiased">
        {children}
      </body>
    </html>
  );
}
