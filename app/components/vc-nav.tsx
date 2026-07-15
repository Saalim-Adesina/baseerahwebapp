import Link from "next/link";
import Image from "next/image";

const links = [
  { href: "/vc/deals", label: "Deals" },
  { href: "/vc/mail-inbox", label: "Mail Inbox" },
  { href: "/vc/chat", label: "Chatbot" },
  { href: "/vc", label: "Forms" },
  { href: "/vc/settings", label: "Settings" },
];

export default function VcNav({ active }: { active: string }) {
  return (
    <header className="border-b border-black">
      <div className="mx-auto flex max-w-5xl items-center justify-between px-6 py-4">
        <Link href="/vc/deals" className="inline-flex items-center">
          <Image src="/assets/baseerah-logo.png" alt="Baseerah" width={178} height={74} className="h-10 w-auto" />
        </Link>
        <nav className="flex gap-2">
          {links.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className={`border border-black px-3 py-1.5 text-xs uppercase tracking-[0.2em] ${
                active === link.href ? "bg-black text-white" : "hover:bg-black/5"
              }`}
            >
              {link.label}
            </Link>
          ))}
        </nav>
      </div>
    </header>
  );
}
