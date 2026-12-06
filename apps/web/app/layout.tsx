import type { Metadata } from "next";
import "./globals.css";
import { ToastProvider } from "@/components/ui/toast";
export const metadata: Metadata = {title:"BillBug — Private Invoice Studio",description:"Free browser-first invoice editor. No signup, no watermark."};
export default function RootLayout({children}:{children:React.ReactNode}){return <html lang="en" className="h-full antialiased"><body className="min-h-full flex flex-col"><ToastProvider>{children}</ToastProvider></body></html>}
