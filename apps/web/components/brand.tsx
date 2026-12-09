import Image from "next/image"
import Link from "next/link"

export function BrandMark({ size = 24, className }: { size?: number; className?: string }) {
  return <Image src="/brand/mark.svg" width={size} height={size} alt="" className={className} />
}

export function Brand({ href = "/", size = "md", className }: {
  href?: string
  size?: "sm" | "md" | "lg"
  className?: string
}) {
  const pixels = size === "lg" ? 32 : size === "sm" ? 22 : 26
  return (
    <Link href={href} aria-label="BillBug home" className={`brand brand--${size}${className ? ` ${className}` : ""}`}>
      <BrandMark size={pixels} />
      <span className="brand-word">Bill<span className="text-[#087956]">Bug</span></span>
    </Link>
  )
}
