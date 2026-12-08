import { Link } from "react-router-dom";
import { Home as HomeIcon } from "lucide-react";
import { t } from "../../i18n";

export function Footer() {
  return (
    <footer className="site-footer">
      <div className="footer-main">
        <div>
          <Link className="brand footer-brand" to="/">
            <span className="brand-mark"><HomeIcon size={19} /></span>
            <span>haven<span className="brand-dot">.</span></span>
          </Link>
          <p>A more considered way to find<br />your place in Myanmar.</p>
        </div>
        <div className="footer-links">
          <div>
            <b>{t("Discover")}</b>
            <Link to="/buy">{t("Homes for sale")}</Link>
            <Link to="/rent">{t("Homes for rent")}</Link>
            <a href="/#cities">Yangon & Mandalay</a>
          </div>
          <div>
            <b>Haven</b>
            <Link to="/register">{t("List your property")}</Link>
            <Link to="/login">{t("Your account")}</Link>
            <a href="mailto:hello@haven.mm">{t("Contact us")}</a>
          </div>
        </div>
      </div>
      <div className="footer-bottom">
        <span>© 2026 Haven Property</span>
        <span>{t("Made for finding a place to call home.")}</span>
      </div>
    </footer>
  );
}
