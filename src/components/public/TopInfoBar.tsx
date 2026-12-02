import Link from "next/link";
import { Building2, Clock, Mail, Phone } from "lucide-react";
import { ROUTES } from "@/config/routes";

export function TopInfoBar() {
  return (
    <div className="border-b border-[#E2E7EE] bg-white text-[#697586]">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-x-6 gap-y-1.5 px-4 py-2 text-[11px] sm:px-6">
        <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1">
          <span className="inline-flex items-center gap-1.5 font-medium text-[#202631]">
            <Building2 className="h-3.5 w-3.5 text-[#3979D5]" aria-hidden="true" />
            <span>Reg. No. 2736/83-84 (Act XXI of 1860)</span>
          </span>
          <span className="hidden text-[#E2E7EE] md:inline" aria-hidden="true">
            |
          </span>
          <span className="hidden md:inline">State Bar Council Affiliation No. 24/2012</span>
        </div>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <span className="hidden items-center gap-1.5 lg:inline-flex">
            <Clock className="h-3.5 w-3.5 text-[#697586]" aria-hidden="true" />
            <span>Mon–Sat: 10:00 AM – 4:30 PM</span>
          </span>
          <span className="hidden items-center gap-1.5 sm:inline-flex">
            <Phone className="h-3.5 w-3.5 text-[#697586]" aria-hidden="true" />
            <span>+91-522-000-0000</span>
          </span>
          <Link
            href={ROUTES.PUBLIC.CONTACT}
            className="inline-flex items-center gap-1.5 font-medium text-[#202631] transition hover:text-[#3979D5]"
          >
            <Mail className="h-3.5 w-3.5 text-[#3979D5]" aria-hidden="true" />
            <span>Helpdesk</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
