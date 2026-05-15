import { useState } from "react";
import { Ruler, ChevronDown, ChevronUp, Truck } from "lucide-react";
import { useShirt } from "@/context/ShirtContext";
import { useI18n } from "@/i18n/I18nContext";

const SIZES = ["XS", "S", "M", "L", "XL", "XXL"];

const SIZE_CHART = [
  { size: "XS", chest: "44", length: "66", shoulder: "41" },
  { size: "S", chest: "48", length: "69", shoulder: "43" },
  { size: "M", chest: "52", length: "72", shoulder: "45" },
  { size: "L", chest: "56", length: "75", shoulder: "47" },
  { size: "XL", chest: "60", length: "78", shoulder: "49" },
  { size: "XXL", chest: "64", length: "81", shoulder: "51" },
];

export default function SizingForm() {
  const { state, setSize, setDelivery } = useShirt();
  const { t } = useI18n();
  const [showChart, setShowChart] = useState(false);

  return (
    <div className="w-full max-w-6xl mx-auto px-4 sm:px-6">
      <div className="grid grid-cols-1 gap-12">
        {/* Size Selection */}
        <div className="space-y-8">
          <div>
            <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-[#1A1A1A] mb-3">
              {t("sizingTitle")}
            </h2>
            <p className="text-[#6B7280] text-lg">
              {t("sizingSubtitle")}
            </p>
          </div>

          <div className="space-y-4">
            <label className="block text-sm font-semibold text-[#1A1A1A] uppercase tracking-wide">
              {t("sizingSelect")}
            </label>
            <div className="flex flex-wrap gap-2">
              {SIZES.map((size) => (
                <button
                  key={size}
                  onClick={() => setSize(size)}
                  className={`min-w-[56px] h-12 px-4 rounded-xl font-semibold text-sm transition-all duration-200 ${
                    state.size === size
                      ? "bg-[#1A1A1A] text-white shadow-lg"
                      : "bg-white text-[#1A1A1A] border border-gray-200 hover:border-gray-400"
                  }`}
                >
                  {size}
                </button>
              ))}
            </div>
          </div>

          <button
            onClick={() => setShowChart(!showChart)}
            className="flex items-center gap-2 text-sm text-[#3B82F6] font-medium hover:underline"
          >
            <Ruler className="w-4 h-4" />
            {showChart ? t("sizingChartTitle") : t("sizingChartTitle")}
            {showChart ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>

          {showChart && (
            <div className="animate-fade-in bg-white rounded-xl border border-gray-200 overflow-hidden">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-gray-50 border-b border-gray-200">
                    <th className="text-left px-4 py-3 font-semibold text-[#1A1A1A]">{t("sizingChartTitle")}</th>
                    <th className="text-left px-4 py-3 font-semibold text-[#1A1A1A]">{t("sizingChest")}</th>
                    <th className="text-left px-4 py-3 font-semibold text-[#1A1A1A]">{t("sizingLength")}</th>
                    <th className="text-left px-4 py-3 font-semibold text-[#1A1A1A]">{t("sizingShoulder")}</th>
                  </tr>
                </thead>
                <tbody>
                  {SIZE_CHART.map((row) => (
                    <tr
                      key={row.size}
                      className={`border-b border-gray-100 last:border-0 ${
                        state.size === row.size ? "bg-blue-50/50" : ""
                      }`}
                    >
                      <td className="px-4 py-3 font-medium">{row.size}</td>
                      <td className="px-4 py-3 text-gray-600">{row.chest}cm</td>
                      <td className="px-4 py-3 text-gray-600">{row.length}cm</td>
                      <td className="px-4 py-3 text-gray-600">{row.shoulder}cm</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="px-4 py-2 text-xs text-gray-400">{t("sizingChartNote")}</p>
            </div>
          )}

          <div className="flex items-start gap-3 p-4 bg-white rounded-xl border border-gray-200">
            <Truck className="w-5 h-5 text-[#3B82F6] mt-0.5 shrink-0" />
            <div>
              <p className="text-sm font-semibold text-[#1A1A1A]">{t("sizingDelivery")}</p>
              <p className="text-sm text-gray-500">{t("sizingDeliveryTime")}</p>
            </div>
          </div>
        </div>

        {/* Delivery Form */}
        <div className="space-y-6">
          <div>
            <h3 className="text-xl font-bold text-[#1A1A1A] mb-1">{t("sizingYourDetails")}</h3>
            <p className="text-sm text-gray-500">{t("sizingAddress")}</p>
          </div>

          <div className="space-y-5">
            <div>
              <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">
                {t("sizingName")}
              </label>
              <input
                type="text"
                value={state.delivery.name}
                onChange={(e) => setDelivery({ name: e.target.value })}
                placeholder={t("sizingName")}
                className="w-full px-0 py-3 bg-transparent border-0 border-b border-gray-300 focus:border-[#3B82F6] focus:outline-none text-[#1A1A1A] placeholder:text-gray-400 transition-colors"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">
                {t("sizingEmail")}
              </label>
              <input
                type="email"
                value={state.delivery.email}
                onChange={(e) => setDelivery({ email: e.target.value })}
                placeholder="your@email.com"
                className="w-full px-0 py-3 bg-transparent border-0 border-b border-gray-300 focus:border-[#3B82F6] focus:outline-none text-[#1A1A1A] placeholder:text-gray-400 transition-colors"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">
                {t("sizingPhone")}
              </label>
              <input
                type="tel"
                value={state.delivery.phone}
                onChange={(e) => setDelivery({ phone: e.target.value })}
                placeholder="+852 0000 0000"
                className="w-full px-0 py-3 bg-transparent border-0 border-b border-gray-300 focus:border-[#3B82F6] focus:outline-none text-[#1A1A1A] placeholder:text-gray-400 transition-colors"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">
                {t("sizingAddress")}
              </label>
              <input
                type="text"
                value={state.delivery.address}
                onChange={(e) => setDelivery({ address: e.target.value })}
                placeholder="123 Main Street"
                className="w-full px-0 py-3 bg-transparent border-0 border-b border-gray-300 focus:border-[#3B82F6] focus:outline-none text-[#1A1A1A] placeholder:text-gray-400 transition-colors"
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">
                  {t("sizingCity")}
                </label>
                <input
                  type="text"
                  value={state.delivery.city}
                  onChange={(e) => setDelivery({ city: e.target.value })}
                  placeholder="Hong Kong"
                  className="w-full px-0 py-3 bg-transparent border-0 border-b border-gray-300 focus:border-[#3B82F6] focus:outline-none text-[#1A1A1A] placeholder:text-gray-400 transition-colors"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">
                  {t("sizingZip")}
                </label>
                <input
                  type="text"
                  value={state.delivery.zip}
                  onChange={(e) => setDelivery({ zip: e.target.value })}
                  placeholder="00000"
                  className="w-full px-0 py-3 bg-transparent border-0 border-b border-gray-300 focus:border-[#3B82F6] focus:outline-none text-[#1A1A1A] placeholder:text-gray-400 transition-colors"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">
                {t("sizingCountry")}
              </label>
              <input
                type="text"
                value={state.delivery.country}
                onChange={(e) => setDelivery({ country: e.target.value })}
                placeholder="Hong Kong"
                className="w-full px-0 py-3 bg-transparent border-0 border-b border-gray-300 focus:border-[#3B82F6] focus:outline-none text-[#1A1A1A] placeholder:text-gray-400 transition-colors"
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
