import { useShirt } from "@/context/ShirtContext";
import { useI18n } from "@/i18n/I18nContext";

export default function Navigation() {
  const { state, price } = useShirt();
  const { t, lang, setLang, isZh } = useI18n();

  const scrollToSection = (id: string) => {
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: "smooth" });
    }
  };

  return (
    <nav className="fixed top-0 left-0 right-0 z-50 h-16 bg-white/80 backdrop-blur-md border-b border-gray-100">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 h-full flex items-center justify-between">
        <button
          onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
          className="flex flex-col items-start"
        >
          <span className="text-lg font-extrabold tracking-tight text-[#1A1A1A] leading-none">
            TEE-STUDIO.ONE
          </span>
          <span className="text-[10px] font-bold tracking-[0.15em] uppercase text-gray-400 mt-0.5">
            {t("navTagline")}
          </span>
        </button>

        <div className="flex items-center gap-4 sm:gap-6">
          <button
            onClick={() => scrollToSection("design")}
            className="hidden sm:block text-sm font-medium text-gray-500 hover:text-[#1A1A1A] transition-colors"
          >
            {isZh ? "設計" : "Design"}
          </button>
          <button
            onClick={() => scrollToSection("sizing")}
            className="hidden sm:block text-sm font-medium text-gray-500 hover:text-[#1A1A1A] transition-colors"
          >
            {t("sizingTitle").replace(".", "")}
          </button>
          <button
            onClick={() => scrollToSection("payment")}
            className="hidden sm:block text-sm font-medium text-gray-500 hover:text-[#1A1A1A] transition-colors"
          >
            {t("paymentTitle").replace(".", "")}
          </button>

          {/* Language Toggle */}
          <button
            onClick={() => setLang(lang === "en" ? "zh" : "en")}
            className="text-xs font-semibold tracking-wide text-gray-400 hover:text-[#3B82F6] transition-colors border border-gray-200 rounded-md px-2 py-1"
            title={lang === "en" ? t("langZh") : t("langEn")}
          >
            {lang === "en" ? "中" : "EN"}
          </button>

          <div className="h-8 px-4 bg-[#1A1A1A] rounded-full flex items-center">
            <span className="text-sm font-bold text-white">
              ${price}.00 {state.currency}
            </span>
          </div>
        </div>
      </div>
    </nav>
  );
}
