import { useState } from "react";
import { CreditCard, Loader2, AlertCircle } from "lucide-react";
import { useShirt } from "@/context/ShirtContext";
import { trpc } from "@/providers/trpc";

const SHIRT_IMAGES: Record<string, string> = {
  white: "/shirt-white.png?v=3",
  black: "/shirt-black.png?v=3",
  "sport-grey": "/shirt-sport-grey.png?v=3",
  charcoal: "/shirt-charcoal.png?v=3",
  navy: "/shirt-navy.png?v=3",
  azalea: "/shirt-azalea.png?v=3",
  heliconia: "/shirt-heliconia.png?v=3",
  "light-blue": "/shirt-light-blue.png?v=3",
  "carolina-blue": "/shirt-carolina-blue.png?v=3",
  "royal-blue": "/shirt-royal-blue.png?v=3",
  sapphire: "/shirt-sapphire.png?v=3",
  red: "/shirt-red.png?v=3",
  maroon: "/shirt-maroon.png?v=3",
  sand: "/shirt-sand.png?v=3",
  lime: "/shirt-lime.png?v=3",
  "irish-green": "/shirt-irish-green.png?v=3",
};

// A3 dimensions in mm — what 100% scale equals
const A3_WIDTH_MM = 297;
const A3_HEIGHT_MM = 420;

function computeProductionMm(scale: number, posXPct: number, posYPct: number) {
  return {
    printWidthMm: Math.round(A3_WIDTH_MM * (scale / 100)),
    printHeightMm: Math.round(A3_HEIGHT_MM * (scale / 100)),
    offsetXMm: Math.round(A3_WIDTH_MM * (posXPct / 100)),
    offsetYMm: Math.round(A3_HEIGHT_MM * (posYPct / 100)),
  };
}

export default function PaymentSection({ onComplete }: { onComplete: (orderNumber: string) => void }) {
  const { state, price, shippingCost } = useShirt();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const createOrder = trpc.order.create.useMutation();

  const isFormValid =
    state.delivery.name &&
    state.delivery.email &&
    state.delivery.phone &&
    state.delivery.address &&
    state.delivery.city &&
    state.delivery.zip &&
    state.delivery.country &&
    state.designImage;

  const handlePayment = async () => {
    if (!isFormValid || !state.designImage) return;
    setLoading(true);
    setError("");

    try {
      // Upload front design
      const frontRes = await fetch(state.designImage);
      const frontBlob = await frontRes.blob();
      const frontForm = new FormData();
      frontForm.append("file", frontBlob, "front-design.png");
      const frontUploadRes = await fetch("/api/upload", { method: "POST", body: frontForm });
      const frontData = await frontUploadRes.json();
      if (!frontData.url) throw new Error("Failed to upload front design");

      // Compute front production dimensions
      const frontMm = computeProductionMm(state.designScale, state.designPosPct.x, state.designPosPct.y);

      // Upload back design if present
      let backDataUrl: string | undefined;
      let backMm = {
        printWidthMm: 0, printHeightMm: 0, offsetXMm: 0, offsetYMm: 0,
      };
      if (state.hasBackPrint && state.backDesignImage) {
        const backRes = await fetch(state.backDesignImage);
        const backBlob = await backRes.blob();
        const backForm = new FormData();
        backForm.append("file", backBlob, "back-design.png");
        const backUploadRes = await fetch("/api/upload", { method: "POST", body: backForm });
        const backData = await backUploadRes.json();
        backDataUrl = backData.url;
        backMm = computeProductionMm(state.backDesignScale, state.backDesignPosPct.x, state.backDesignPosPct.y);
      }

      const orderNumber = `SO-${Date.now().toString(36).toUpperCase()}`;

      // Create order first (pending payment)
      await createOrder.mutateAsync({
        orderNumber,
        shirtColor: state.color,
        shirtSize: state.size,
        designFileUrl: frontData.url,
        designScale: state.designScale,
        designPosXPct: state.designPosPct.x,
        designPosYPct: state.designPosPct.y,
        designPrintWidthMm: frontMm.printWidthMm,
        designPrintHeightMm: frontMm.printHeightMm,
        designOffsetXMm: frontMm.offsetXMm,
        designOffsetYMm: frontMm.offsetYMm,
        hasBackPrint: state.hasBackPrint ? 1 : 0,
        backDesignFileUrl: backDataUrl,
        backDesignScale: state.backDesignScale,
        backDesignPosXPct: state.backDesignPosPct.x,
        backDesignPosYPct: state.backDesignPosPct.y,
        backDesignPrintWidthMm: backMm.printWidthMm,
        backDesignPrintHeightMm: backMm.printHeightMm,
        backDesignOffsetXMm: backMm.offsetXMm,
        backDesignOffsetYMm: backMm.offsetYMm,
        customerName: state.delivery.name,
        customerEmail: state.delivery.email,
        deliveryPhone: state.delivery.phone,
        deliveryAddress: state.delivery.address,
        deliveryCity: state.delivery.city,
        deliveryZip: state.delivery.zip,
        deliveryCountry: state.delivery.country,
        price,
        currency: state.currency,
        paymentMethod: "card",
      });

      // Create Airwallex payment intent
      const checkoutRes = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderNumber,
          price,
          currency: state.currency,
          customerEmail: state.delivery.email,
          frontDesignUrl: frontData.url,
          backDesignUrl: backDataUrl,
          shirtColor: state.color,
          shirtSize: state.size,
          shippingCost,
          country: state.delivery.country,
        }),
      });

      const checkoutData = await checkoutRes.json();

      if (checkoutData.clientSecret && checkoutData.intentId) {
        // Airwallex configured — redirect to their hosted checkout
        // Load Airwallex.js dynamically
        await loadAirwallexScript();
        const Airwallex = (window as any).Airwallex;
        if (!Airwallex) {
          throw new Error("Airwallex SDK failed to load");
        }

        Airwallex.redirectToCheckout({
          intent_id: checkoutData.intentId,
          client_secret: checkoutData.clientSecret,
          currency: checkoutData.currency,
          with3ds: true,
        });
        // redirectToCheckout navigates away — no need to set loading false
      } else if (checkoutData.error) {
        throw new Error(checkoutData.error);
      } else {
        // Airwallex not configured — proceed with demo flow
        onComplete(orderNumber);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Payment failed. Please try again.");
      setLoading(false);
    }
  };

  return (
    <div className="w-full max-w-6xl mx-auto px-4 sm:px-6">
      <div className="grid grid-cols-1 gap-12">
        {/* Order Summary */}
        <div className="space-y-6">
          <div>
            <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-[#1A1A1A] mb-3">
              Payment.
            </h2>
            <p className="text-[#6B7280] text-lg">One last step.</p>
          </div>

          <div className="bg-white rounded-2xl border border-gray-200 p-6 space-y-5">
            <div className="flex items-start gap-5">
              <img
                src={SHIRT_IMAGES[state.color]}
                alt="Shirt preview"
                className="w-20 h-20 object-contain bg-gray-100 rounded-lg"
              />
              <div className="flex-1">
                <p className="font-semibold text-[#1A1A1A]">
                  Custom Tee — {state.color.charAt(0).toUpperCase() + state.color.slice(1).replace("-", " ")} / {state.size}
                </p>
                <p className="text-sm text-gray-500 mt-0.5">
                  Front print ({state.designScale}% A3)
                  {state.hasBackPrint && ` + Back print (${state.backDesignScale}% A3)`}
                </p>
              </div>
            </div>

            <div className="border-t border-gray-100 pt-4 space-y-2">
              <div className="flex justify-between text-sm">
                <span className="text-gray-500">Subtotal</span>
                <span className="text-[#1A1A1A] font-medium">${state.basePrice}.00 {state.currency}</span>
              </div>
              {state.hasBackPrint && (
                <div className="flex justify-between text-sm">
                  <span className="text-gray-500">Back print</span>
                  <span className="text-[#1A1A1A] font-medium">${state.backPrintPrice}.00 {state.currency}</span>
                </div>
              )}
              {shippingCost > 0 && (
                <div className="flex justify-between text-sm">
                  <span className="text-gray-500">Shipping (overseas)</span>
                  <span className="text-[#1A1A1A] font-medium">${shippingCost}.00 {state.currency}</span>
                </div>
              )}
              <div className="border-t border-gray-100 pt-2 flex justify-between">
                <span className="font-semibold text-[#1A1A1A]">Total</span>
                <span className="text-xl font-bold text-[#1A1A1A]">${price}.00 {state.currency}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Payment Form */}
        <div className="space-y-6">
          <div className="bg-white rounded-2xl border border-gray-200 p-6 space-y-5">
            <h3 className="text-lg font-bold text-[#1A1A1A]">Secure checkout</h3>

            <p className="text-xs text-gray-400">
              You will be redirected to our secure payment partner to complete your purchase.
            </p>

            {!isFormValid && (
              <div className="flex items-start gap-2 p-3 bg-yellow-50 rounded-lg">
                <AlertCircle className="w-4 h-4 text-yellow-600 mt-0.5 shrink-0" />
                <p className="text-sm text-yellow-700">
                  Please complete delivery details and add a design before payment.
                </p>
              </div>
            )}

            <div className="space-y-4">
              <div className="p-4 bg-gray-50 rounded-xl space-y-1">
                <p className="text-sm font-medium text-[#1A1A1A]">Deliver to</p>
                <p className="text-sm text-gray-600">{state.delivery.name || "—"}</p>
                <p className="text-sm text-gray-600">{state.delivery.phone || "—"}</p>
                <p className="text-sm text-gray-600">{state.delivery.email || "—"}</p>
                <p className="text-sm text-gray-600">
                  {state.delivery.address || "—"}, {state.delivery.city || "—"} {state.delivery.zip}
                </p>
                <p className="text-sm text-gray-600">{state.delivery.country}</p>
              </div>
            </div>

            {error && (
              <div className="flex items-start gap-2 p-3 bg-red-50 rounded-lg">
                <AlertCircle className="w-4 h-4 text-red-600 mt-0.5 shrink-0" />
                <p className="text-sm text-red-700">{error}</p>
              </div>
            )}

            <button
              onClick={handlePayment}
              disabled={loading || !isFormValid}
              className={`w-full h-12 rounded-xl font-semibold text-sm flex items-center justify-center gap-2 transition-all ${
                loading || !isFormValid
                  ? "bg-gray-200 text-gray-400 cursor-not-allowed"
                  : "bg-[#1A1A1A] text-white hover:bg-gray-800 shadow-lg shadow-gray-900/10"
              }`}
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Processing...
                </>
              ) : (
                <>
                  <CreditCard className="w-4 h-4" />
                  Pay ${price}.00 {state.currency}
                </>
              )}
            </button>

            <div className="flex items-center justify-center gap-2 pt-2">
              <svg className="w-4 h-4 text-gray-400" viewBox="0 0 24 24" fill="currentColor">
                <path d="M12 2L2 7v10c0 5.55 3.84 10.74 9 12 5.16-1.26 9-6.45 9-12V7l-10-5z"/>
              </svg>
              <span className="text-xs text-gray-400">
                Secure payment via Airwallex. SSL encrypted.
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// Dynamically load Airwallex.js script
function loadAirwallexScript(): Promise<void> {
  return new Promise((resolve, reject) => {
    // Check if already loaded
    if ((window as any).Airwallex) {
      resolve();
      return;
    }

    const existing = document.querySelector('script[data-airwallex]') as HTMLScriptElement;
    if (existing) {
      existing.addEventListener("load", () => resolve());
      existing.addEventListener("error", () => reject(new Error("Failed to load Airwallex SDK")));
      return;
    }

    const script = document.createElement("script");
    script.src = "https://checkout.airwallex.com/assets/airwallex-checkout.bundle.js";
    script.dataset.airwallex = "true";
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error("Failed to load Airwallex SDK"));
    document.head.appendChild(script);
  });
}
