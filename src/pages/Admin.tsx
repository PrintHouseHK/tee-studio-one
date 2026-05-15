import { useEffect } from "react";
import { useNavigate } from "react-router";
import { Package, Clock, CheckCircle, XCircle, ArrowLeft, CreditCard } from "lucide-react";
import { trpc } from "@/providers/trpc";
import { useAuth } from "@/hooks/useAuth";

const STATUS_STYLES: Record<string, string> = {
  pending: "bg-yellow-100 text-yellow-700",
  paid: "bg-blue-100 text-blue-700",
  processing: "bg-purple-100 text-purple-700",
  shipped: "bg-green-100 text-green-700",
  delivered: "bg-green-100 text-green-700",
  cancelled: "bg-red-100 text-red-700",
};

const STATUS_ICONS: Record<string, React.ReactNode> = {
  pending: <Clock className="w-3 h-3" />,
  paid: <CreditCard className="w-3 h-3" />,
  processing: <Clock className="w-3 h-3" />,
  shipped: <Package className="w-3 h-3" />,
  delivered: <CheckCircle className="w-3 h-3" />,
  cancelled: <XCircle className="w-3 h-3" />,
};

export default function Admin() {
  const { user, isLoading } = useAuth();
  const navigate = useNavigate();
  const { data: orders, isLoading: ordersLoading } = trpc.order.list.useQuery(undefined, {
    retry: false,
  });

  useEffect(() => {
    if (!isLoading && !user) {
      navigate("/login");
    }
  }, [user, isLoading, navigate]);

  if (isLoading || ordersLoading) {
    return (
      <div className="min-h-screen bg-[#F5F7FA] flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-gray-300 border-t-[#3B82F6] rounded-full animate-spin" />
      </div>
    );
  }

  if (!user) return null;

  return (
    <div className="min-h-screen bg-[#F5F7FA]">
      <nav className="bg-white border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <button
              onClick={() => navigate("/")}
              className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
            >
              <ArrowLeft className="w-5 h-5 text-gray-600" />
            </button>
            <h1 className="text-lg font-bold text-[#1A1A1A]">Order Management</h1>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-sm text-gray-500">{user.name || user.email || "Administrator"}</span>
            <div className="w-8 h-8 bg-[#3B82F6] rounded-full flex items-center justify-center">
              <span className="text-xs font-bold text-white">
                {(user.name || "A").charAt(0).toUpperCase()}
              </span>
            </div>
          </div>
        </div>
      </nav>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-8">
          <div className="bg-white rounded-xl border border-gray-200 p-5">
            <p className="text-sm text-gray-500">Total Orders</p>
            <p className="text-2xl font-bold text-[#1A1A1A] mt-1">{orders?.length || 0}</p>
          </div>
          <div className="bg-white rounded-xl border border-gray-200 p-5">
            <p className="text-sm text-gray-500">Pending</p>
            <p className="text-2xl font-bold text-yellow-600 mt-1">
              {orders?.filter((o) => o.status === "pending").length || 0}
            </p>
          </div>
          <div className="bg-white rounded-xl border border-gray-200 p-5">
            <p className="text-sm text-gray-500">Completed</p>
            <p className="text-2xl font-bold text-green-600 mt-1">
              {orders?.filter((o) => o.status === "delivered" || o.status === "shipped").length || 0}
            </p>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-gray-50 border-b border-gray-200">
                  <th className="text-left px-4 py-3 font-semibold text-[#1A1A1A]">Order #</th>
                  <th className="text-left px-4 py-3 font-semibold text-[#1A1A1A]">Customer</th>
                  <th className="text-left px-4 py-3 font-semibold text-[#1A1A1A]">Details</th>
                  <th className="text-left px-4 py-3 font-semibold text-[#1A1A1A]">Total</th>
                  <th className="text-left px-4 py-3 font-semibold text-[#1A1A1A]">Status</th>
                  <th className="text-left px-4 py-3 font-semibold text-[#1A1A1A]">Payment</th>
                  <th className="text-left px-4 py-3 font-semibold text-[#1A1A1A]">Date</th>
                </tr>
              </thead>
              <tbody>
                {orders?.length === 0 && (
                  <tr>
                    <td colSpan={7} className="px-4 py-12 text-left text-gray-400">
                      No orders yet.
                    </td>
                  </tr>
                )}
                {orders?.map((order) => (
                  <tr key={order.id} className="border-b border-gray-100 last:border-0 hover:bg-gray-50/50">
                    <td className="px-4 py-4">
                      <span className="font-mono font-medium text-[#1A1A1A]">{order.orderNumber}</span>
                    </td>
                    <td className="px-4 py-4">
                      <p className="font-medium text-[#1A1A1A]">{order.customerName}</p>
                      <p className="text-xs text-gray-500">{order.customerEmail}</p>
                      {order.deliveryPhone && (
                        <p className="text-xs text-gray-500">{order.deliveryPhone}</p>
                      )}
                    </td>
                    <td className="px-4 py-4">
                      <p className="text-[#1A1A1A]">
                        <span className="capitalize">{order.shirtColor}</span> / {order.shirtSize}
                      </p>
                      <div className="flex gap-2">
                        <a
                          href={order.designFileUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-xs text-[#3B82F6] hover:underline"
                        >
                          Front
                        </a>
                        {order.backDesignFileUrl && (
                          <a
                            href={order.backDesignFileUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-xs text-[#3B82F6] hover:underline"
                          >
                            Back
                          </a>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-4">
                      <span className="font-semibold text-[#1A1A1A]">
                        ${order.price}.00 {order.currency}
                      </span>
                    </td>
                    <td className="px-4 py-4">
                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium ${
                          STATUS_STYLES[order.status] || "bg-gray-100 text-gray-600"
                        }`}
                      >
                        {STATUS_ICONS[order.status]}
                        {order.status.charAt(0).toUpperCase() + order.status.slice(1)}
                      </span>
                    </td>
                    <td className="px-4 py-4">
                      <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium ${
                        order.paymentStatus === "completed"
                          ? "bg-green-100 text-green-700"
                          : order.paymentStatus === "failed"
                          ? "bg-red-100 text-red-700"
                          : "bg-yellow-100 text-yellow-700"
                      }`}>
                        {order.paymentStatus === "completed" ? (
                          <CheckCircle className="w-3 h-3" />
                        ) : order.paymentStatus === "failed" ? (
                          <XCircle className="w-3 h-3" />
                        ) : (
                          <Clock className="w-3 h-3" />
                        )}
                        {order.paymentStatus.charAt(0).toUpperCase() + order.paymentStatus.slice(1)}
                      </span>
                    </td>
                    <td className="px-4 py-4 text-gray-500">
                      {order.createdAt ? new Date(order.createdAt).toLocaleDateString() : "-"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </main>
    </div>
  );
}
