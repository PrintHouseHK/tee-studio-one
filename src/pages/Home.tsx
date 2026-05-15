import { useState, useRef, useEffect } from "react";
import { useSearchParams } from "react-router";
import { ShirtProvider, useShirt } from "@/context/ShirtContext";
import { useI18n } from "@/i18n/I18nContext";
import Navigation from "@/components/Navigation";
import DesignStudio from "@/components/DesignStudio";
import SizingForm from "@/components/SizingForm";
import PaymentSection from "@/components/PaymentSection";
import Confirmation from "@/components/Confirmation";

function HomeContent() {
  const { reset } = useShirt();
  const { t } = useI18n();
  const [orderNumber, setOrderNumber] = useState<string | null>(null);
  const [checkoutMessage, setCheckoutMessage] = useState("");
  const paymentRef = useRef<HTMLDivElement>(null);
  const [searchParams, setSearchParams] = useSearchParams();

  // Handle Airwallex redirect back
  useEffect(() => {
    const checkout = searchParams.get("checkout");
    const order = searchParams.get("order");
    if (checkout === "success" && order) {
      setOrderNumber(order);
      setCheckoutMessage(t("confirmPaymentSuccess"));
      setSearchParams({}, { replace: true });
    } else if (checkout === "cancel" && order) {
      setOrderNumber(order);
      setCheckoutMessage(t("confirmPaymentSuccess"));
      setSearchParams({}, { replace: true });
    }
  }, [searchParams, setSearchParams, t]);

  const handleComplete = (num: string) => {
    setOrderNumber(num);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleReset = () => {
    reset();
    setOrderNumber(null);
    setCheckoutMessage("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  if (orderNumber) {
    return (
      <div className="min-h-screen bg-[#F5F7FA] pt-32 pb-20">
        <Confirmation orderNumber={orderNumber} message={checkoutMessage} onReset={handleReset} />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F5F7FA]">
      <Navigation />

      {/* Hero / Design Studio */}
      <section id="design" className="pt-32 pb-24 sm:pb-32">
        <DesignStudio />
      </section>

      {/* Divider */}
      <div className="max-w-6xl mx-auto px-4 sm:px-6">
        <div className="h-px bg-gray-200" />
      </div>

      {/* Sizing & Delivery */}
      <section id="sizing" className="py-24 sm:py-32">
        <SizingForm />
      </section>

      {/* Divider */}
      <div className="max-w-6xl mx-auto px-4 sm:px-6">
        <div className="h-px bg-gray-200" />
      </div>

      {/* Payment */}
      <section id="payment" className="py-24 sm:py-32" ref={paymentRef}>
        <PaymentSection onComplete={handleComplete} />
      </section>

      {/* Footer */}
      <footer className="py-12 border-t border-gray-200">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-start justify-between gap-4">
          <p className="text-sm font-bold text-[#1A1A1A]">TEE-STUDIO.ONE</p>
          <p className="text-sm font-bold tracking-[0.15em] uppercase text-gray-400">
            {t("footerTagline")}
          </p>
          <p className="text-xs text-gray-400">{t("footerCopyright")}</p>
        </div>
      </footer>
    </div>
  );
}

export default function Home() {
  return (
    <ShirtProvider>
      <HomeContent />
    </ShirtProvider>
  );
}
