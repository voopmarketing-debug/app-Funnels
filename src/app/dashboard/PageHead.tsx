import Link from "next/link";

/** The header every screen of the platform shares: its name, one line if it helps, and its buttons on the right. */
export function PageHead({
  title,
  sub,
  back,
  children,
}: {
  title: React.ReactNode;
  sub?: React.ReactNode;
  /** Only for screens that hang from another one (a report, a sub-section). */
  back?: { href: string; label: string };
  children?: React.ReactNode;
}) {
  return (
    <header className="pn-head">
      <div className="pn-head-t">
        {back && (
          <Link href={back.href} className="pn-volver">
            <span aria-hidden="true">←</span>
            {back.label}
          </Link>
        )}
        <h1>{title}</h1>
        {sub && <p>{sub}</p>}
      </div>
      {children && <div className="pn-head-r">{children}</div>}
    </header>
  );
}
