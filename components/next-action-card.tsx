import Link from "next/link";
import { ArrowRight } from "lucide-react";

export default function NextActionCard({
  title,
  description,
  href,
  label,
}: {
  title: string;
  description: string;
  href: string;
  label: string;
}) {
  return (
    <section className="next-action-card">
      <div>
        <span className="eyebrow">RECOMMENDED NEXT STEP</span>
        <h3>{title}</h3>
        <p>{description}</p>
      </div>
      <Link className="button primary" href={href}>
        {label}
        <ArrowRight size={15} />
      </Link>
    </section>
  );
}
