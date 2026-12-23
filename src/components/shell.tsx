"use client";
import Link from "next/link";
import { BrandLogo } from "@/components/brand-logo";
import { usePathname } from "next/navigation";
import { useState } from "react";
export function Shell({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  if (
    pathname === "/login" ||
    pathname.startsWith("/portal") ||
    pathname.startsWith("/admin")
  )
    return <>{children}</>;
  return (
    <>
      <a className="skip" href="#main">
        Skip to content
      </a>
      <header className="site-header" style={{ paddingBlock: 12 }}>
        <Link className="brand" href="/">
          <BrandLogo />
        </Link>
        <button
          className="menu"
          onClick={() => setOpen(!open)}
          aria-expanded={open}
          aria-controls="navigation"
        >
          Menu
        </button>
        <nav id="navigation" className={open ? "open" : ""}>
          {[
            ["/", "Home"],
            ["/about", "About"],
            ["/classes", "Our classes"],
            ["/contact", "Contact"],
          ].map(([url, label]) => (
            <Link key={url} href={url} onClick={() => setOpen(false)}>
              {label}
            </Link>
          ))}
          <Link
            className="button outline"
            href="/login"
            onClick={() => setOpen(false)}
          >
            Student login
          </Link>
        </nav>
      </header>
      <main id="main">{children}</main>
      <footer>
        <div>
          <Link className="brand" href="/">
            <BrandLogo variant="footer" />
          </Link>
          <p>
            A place to think deeper.
            <br />A foundation to go further.
          </p>
          <div>
            <Link href="/chess">Chess Academy</Link>
            <Link href="/education">Education Center</Link>
          </div>
          <div>
            <Link href="/join">Admission enquiries</Link>
            <Link href="/privacy">Privacy notice</Link>
            <Link href="/login">Student portal</Link>
          </div>
        </div>
        <p className="copyright">
          © {new Date().getFullYear()} D4 Chess Academy & Education Center
        </p>
      </footer>
    </>
  );
}
