import { HashLink } from "react-router-hash-link";
import { Link, useLocation } from "react-router-dom";
import { Settings } from "lucide-react";
import logo from "../../assets/logoWhite.png";
export function Footer() {
    const location = useLocation();
    const isAdminPage = location.pathname === "/admin";

    return (<footer className="bg-gray-900 text-white py-12">
      <div className="container mx-auto px-4">
        <div className="flex flex-col md:flex-row items-center justify-between gap-6">
          {/* Logo */}
          <div className="flex items-center gap-2">
            <img src={logo} alt="Goonj Logo" className="w-9 h-9 object-contain"/>
            <span className="font-bold text-lg">Goonj ~ Feel Your Soul</span>
          </div>

          {/* Navigation */}
          <div className="flex gap-8 text-sm text-gray-400">
            <HashLink smooth to="/#home" className="hover:text-white transition-colors">
              Home
            </HashLink>

            <HashLink smooth to="/#about" className="hover:text-white transition-colors">
              About
            </HashLink>

            <HashLink smooth to="/#events" className="hover:text-white transition-colors">
              Events
            </HashLink>

            <HashLink smooth to="/#contact" className="hover:text-white transition-colors">
              Contact
            </HashLink>
          </div>

          {/* Copyright */}
          <p className="text-sm text-gray-400 text-center md:text-right">
            <span>© 2025 Goonj. All rights reserved.</span>
            <br />
            <span>Managed by GOONJkars</span>
          </p>
        </div>

        {/*
          Admin access intentionally lives at the TRUE END of the page.
          It is not fixed to the viewport, so visitors only see it after
          scrolling completely down to the footer. Low opacity keeps it
          present but unobtrusive, similar to the portfolio treatment.
        */}
        {!isAdminPage && (
          <div className="mt-8 pt-4 border-t border-white/5 flex justify-end">
            <Link
              to="/admin"
              title="Admin"
              aria-label="Open admin dashboard"
              className="w-8 h-8 rounded-full flex items-center justify-center
                         text-white/20 border border-white/5 bg-white/[0.02]
                         hover:text-white/80 hover:border-white/20 hover:bg-white/5
                         transition-all duration-300"
            >
              <Settings className="w-3.5 h-3.5" />
            </Link>
          </div>
        )}
      </div>
    </footer>);
}
