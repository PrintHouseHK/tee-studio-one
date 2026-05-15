import { Check, Package, ArrowRight } from "lucide-react";
import { useI18n } from "@/i18n/I18nContext";

interface ConfirmationProps {
  orderNumber: string;
  message?: string;
  onReset: () => void;
}

export default function Confirmation({ orderNumber, message, onReset }: ConfirmationProps) {
  const { t } = useI18n();

  return (
    <div className="w-full max-w-2xl mx-auto px-4 sm:px-6">
      <div className="space-y-8">
        <div className="w-20 h-20 bg-green-100 rounded-full flex items-center justify-center">
          <Check className="w-10 h-10 text-green-600" />
        </div>

        <div className="space-y-2">
          <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-[#1A1A1A]">
            {t("confirmTitle")}
          </h2>
          {message && (
            <p className="text-green-600 text-sm font-medium">{message}</p>
          )}
          <p className="text-[#6B7280] text-lg">
            {t("confirmMessage")}
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-gray-200 p-6 sm:p-8 space-y-4">
          <div className="flex items-center gap-2 text-sm text-gray-500">
            <Package className="w-4 h-4" />
            <span>{t("confirmOrderNum")}</span>
          </div>
          <p className="text-2xl sm:text-3xl font-mono font-bold text-[#1A1A1A] tracking-wider">
            {orderNumber}
          </p>
          <div className="border-t border-gray-100 pt-4">
            <p className="text-sm text-gray-500">
              {t("confirmEmailSoon")}
            </p>
          </div>
        </div>

        <button
          onClick={onReset}
          className="inline-flex items-center gap-2 px-6 py-3 bg-[#1A1A1A] text-white rounded-xl font-semibold hover:bg-gray-800 transition-colors"
        >
          {t("confirmDesignAnother")}
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
