import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: process.env.NEXT_PUBLIC_STORE_NAME || "Chatbot Hạ Tầng Mạng - Trợ Lý Hỗ Trợ Kỹ Thuật",
  description: "Trợ lý AI thông minh hỗ trợ các vấn đề hạ tầng mạng, máy tính, máy in, camera, barcode cửa hàng 24/7.",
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
