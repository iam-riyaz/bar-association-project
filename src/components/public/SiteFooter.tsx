import Link from "next/link";
import { Mail, MapPin, Phone } from "lucide-react";
import { InstitutionalEmblem } from "@/components/shared/InstitutionalEmblem";
import { ROUTES } from "@/config/routes";
import type { NavUserContext } from "@/lib/auth/page-guard";

interface SiteFooterProps {
  user?: NavUserContext | null;
}

export function SiteFooter({ user = null }: SiteFooterProps) {
  const isMember = user?.portalType === "MEMBER";
  const isAdmin = user?.portalType === "ADMIN";

  return (
    <footer className="border-t border-[#39485B]/70 bg-[#202631] text-slate-300">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
        <div className="grid gap-10 md:grid-cols-2 lg:grid-cols-12">
          {/* Institutional Identity */}
          <div className="lg:col-span-4">
            <div className="flex items-center gap-3">
              <InstitutionalEmblem variant="on-dark" className="h-10 w-10" />
              <div>
                <p className="text-base font-semibold tracking-tight text-white">Bar Association</p>
                <p className="text-[11px] font-medium tracking-wider text-[#3979D5] uppercase">
                  Official Institutional Portal
                </p>
              </div>
            </div>
            <p className="mt-4 text-xs leading-6 text-slate-300/90 sm:text-sm">
              Dedicated to upholding the dignity of the legal profession, promoting legal discourse,
              supporting advocate welfare, and delivering transparent digital member services.
            </p>
            <div className="mt-5 space-y-2 text-xs text-slate-300">
              <p className="flex items-start gap-2">
                <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#3979D5]" aria-hidden="true" />
                <span>Main Office, District &amp; Sessions Court Campus, Civil Court Complex</span>
              </p>
              <p className="flex items-center gap-2">
                <Phone className="h-3.5 w-3.5 shrink-0 text-[#3979D5]" aria-hidden="true" />
                <span>+91-522-000-0000 (Office Working Hours)</span>
              </p>
              <p className="flex items-center gap-2">
                <Mail className="h-3.5 w-3.5 shrink-0 text-[#3979D5]" aria-hidden="true" />
                <span>office@barassociation.example.org</span>
              </p>
            </div>
          </div>

          {/* Column 1: Association */}
          <div className="lg:col-span-3">
            <h2 className="text-xs font-semibold tracking-wider text-white uppercase">
              Association
            </h2>
            <div className="mt-2.5 h-0.5 w-7 bg-[#3979D5]" />
            <ul className="mt-4 space-y-2.5 text-xs sm:text-sm">
              <li>
                <Link href={ROUTES.PUBLIC.ABOUT} className="transition hover:text-white">
                  About Us &amp; History
                </Link>
              </li>
              <li>
                <Link href={ROUTES.PUBLIC.COMMITTEE} className="transition hover:text-white">
                  Governing Committee
                </Link>
              </li>
              <li>
                <Link href={ROUTES.PUBLIC.ADVOCATES} className="transition hover:text-white">
                  Advocate Directory &amp; Verification
                </Link>
              </li>
              <li>
                <Link href={ROUTES.PUBLIC.NOTICES} className="transition hover:text-white">
                  Official Notices &amp; Circulars
                </Link>
              </li>
              <li>
                <Link href={ROUTES.PUBLIC.NEWS} className="transition hover:text-white">
                  News, Events &amp; Gallery
                </Link>
              </li>
              <li>
                <Link href={ROUTES.PUBLIC.DOCUMENTS} className="transition hover:text-white">
                  Official Downloads
                </Link>
              </li>
            </ul>
          </div>

          {/* Column 2: Member Services (Auth-aware) */}
          <div className="lg:col-span-3">
            <h2 className="text-xs font-semibold tracking-wider text-white uppercase">
              Member Services
            </h2>
            <div className="mt-2.5 h-0.5 w-7 bg-[#3979D5]" />
            <ul className="mt-4 space-y-2.5 text-xs sm:text-sm">
              {!user ? (
                <>
                  <li>
                    <Link href={ROUTES.AUTH.MEMBER_LOGIN} className="transition hover:text-white">
                      Member Portal Login
                    </Link>
                  </li>
                  <li>
                    <Link href={ROUTES.AUTH.REGISTER} className="transition hover:text-white">
                      New Advocate Registration
                    </Link>
                  </li>
                </>
              ) : isMember ? (
                <li>
                  <Link href={ROUTES.MEMBER.DASHBOARD} className="font-medium text-[#EAF1FC] transition hover:text-white">
                    My Member Dashboard ({user.fullName})
                  </Link>
                </li>
              ) : null}
              <li>
                <Link href={ROUTES.MEMBER.RENEWALS} className="transition hover:text-white">
                  Annual Membership Renewal
                </Link>
              </li>
              <li>
                <Link href={ROUTES.MEMBER.ID_CARD} className="transition hover:text-white">
                  Digital Membership ID Card
                </Link>
              </li>
              <li>
                <Link href={ROUTES.MEMBER.VEHICLE_PASS} className="transition hover:text-white">
                  Court Campus Vehicle e-Pass
                </Link>
              </li>
              <li>
                <Link href={ROUTES.MEMBER.COMPLAINTS} className="transition hover:text-white">
                  Online Grievance &amp; Complaints
                </Link>
              </li>
            </ul>
          </div>

          {/* Column 3: Governance & Office */}
          <div className="lg:col-span-2">
            <h2 className="text-xs font-semibold tracking-wider text-white uppercase">
              Governance
            </h2>
            <div className="mt-2.5 h-0.5 w-7 bg-[#3979D5]" />
            <ul className="mt-4 space-y-2.5 text-xs sm:text-sm">
              <li>
                <Link href={ROUTES.PUBLIC.CONTACT} className="transition hover:text-white">
                  Office Helpdesk
                </Link>
              </li>
              <li>
                <Link
                  href={isAdmin ? ROUTES.ADMIN.DASHBOARD : ROUTES.AUTH.ADMIN_LOGIN}
                  className="transition hover:text-white"
                >
                  {isAdmin ? "Admin Console" : "Staff Office Portal"}
                </Link>
              </li>
              <li>
                <Link href={ROUTES.API.HEALTH} className="transition hover:text-white">
                  System Health Status
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 border-t border-white/10 pt-6 text-xs text-slate-400">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <p>&copy; {new Date().getFullYear()} Bar Association Management System. All rights reserved.</p>
            <div className="flex flex-wrap gap-x-5 gap-y-1">
              <span>Privacy Policy</span>
              <span>Terms &amp; Conditions</span>
              <span>Payment &amp; Refund Policy</span>
              <span>Official Disclaimer</span>
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
}
