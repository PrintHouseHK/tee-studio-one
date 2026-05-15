import { createContext, useContext, useState, useMemo, type ReactNode } from "react";

export interface DeliveryInfo {
  name: string;
  email: string;
  phone: string;
  address: string;
  city: string;
  zip: string;
  country: string;
}

export interface ShirtState {
  color: string;
  size: string;
  designImage: string | null;
  designPosPct: { x: number; y: number };
  designScale: number;
  hasBackPrint: boolean;
  backDesignImage: string | null;
  backDesignPosPct: { x: number; y: number };
  backDesignScale: number;
  basePrice: number;
  backPrintPrice: number;
  shippingPrice: number;
  currency: string;
  delivery: DeliveryInfo;
}

interface ShirtContextType {
  state: ShirtState;
  price: number;
  shippingCost: number;
  setColor: (color: string) => void;
  setSize: (size: string) => void;
  setDesignImage: (image: string | null) => void;
  setDesignPosPct: (pos: { x: number; y: number }) => void;
  setDesignScale: (scale: number) => void;
  setHasBackPrint: (has: boolean) => void;
  setBackDesignImage: (image: string | null) => void;
  setBackDesignPosPct: (pos: { x: number; y: number }) => void;
  setBackDesignScale: (scale: number) => void;
  setDelivery: (delivery: Partial<DeliveryInfo>) => void;
  reset: () => void;
}

const defaultState: ShirtState = {
  color: "white",
  size: "M",
  designImage: null,
  designPosPct: { x: 0, y: 0 },
  designScale: 60,
  hasBackPrint: false,
  backDesignImage: null,
  backDesignPosPct: { x: 0, y: 0 },
  backDesignScale: 60,
  basePrice: 198,
  backPrintPrice: 50,
  shippingPrice: 78,
  currency: "HKD",
  delivery: {
    name: "",
    email: "",
    phone: "",
    address: "",
    city: "",
    zip: "",
    country: "Hong Kong",
  },
};

const ShirtContext = createContext<ShirtContextType | null>(null);

export function ShirtProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<ShirtState>(defaultState);

  const price = useMemo(() => {
    return (
      state.basePrice +
      (state.hasBackPrint ? state.backPrintPrice : 0) +
      (state.delivery.country === "Hong Kong" ? 0 : state.shippingPrice)
    );
  }, [state.basePrice, state.hasBackPrint, state.backPrintPrice, state.delivery.country, state.shippingPrice]);

  const shippingCost = useMemo(() => {
    return state.delivery.country === "Hong Kong" ? 0 : state.shippingPrice;
  }, [state.delivery.country, state.shippingPrice]);

  const setColor = (color: string) => setState((s) => ({ ...s, color }));
  const setSize = (size: string) => setState((s) => ({ ...s, size }));
  const setDesignImage = (designImage: string | null) =>
    setState((s) => ({ ...s, designImage, designPosPct: { x: 0, y: 0 }, designScale: 60 }));
  const setDesignPosPct = (designPosPct: { x: number; y: number }) =>
    setState((s) => ({ ...s, designPosPct }));
  const setDesignScale = (designScale: number) =>
    setState((s) => ({ ...s, designScale }));
  const setHasBackPrint = (hasBackPrint: boolean) =>
    setState((s) => ({ ...s, hasBackPrint, backDesignImage: hasBackPrint ? s.backDesignImage : null }));
  const setBackDesignImage = (backDesignImage: string | null) =>
    setState((s) => ({ ...s, backDesignImage, backDesignPosPct: { x: 0, y: 0 }, backDesignScale: 60 }));
  const setBackDesignPosPct = (backDesignPosPct: { x: number; y: number }) =>
    setState((s) => ({ ...s, backDesignPosPct }));
  const setBackDesignScale = (backDesignScale: number) =>
    setState((s) => ({ ...s, backDesignScale }));
  const setDelivery = (delivery: Partial<DeliveryInfo>) =>
    setState((s) => ({ ...s, delivery: { ...s.delivery, ...delivery } }));
  const reset = () => setState(defaultState);

  return (
    <ShirtContext.Provider
      value={{
        state,
        price,
        shippingCost,
        setColor,
        setSize,
        setDesignImage,
        setDesignPosPct,
        setDesignScale,
        setHasBackPrint,
        setBackDesignImage,
        setBackDesignPosPct,
        setBackDesignScale,
        setDelivery,
        reset,
      }}
    >
      {children}
    </ShirtContext.Provider>
  );
}

export function useShirt() {
  const context = useContext(ShirtContext);
  if (!context) throw new Error("useShirt must be used within ShirtProvider");
  return context;
}