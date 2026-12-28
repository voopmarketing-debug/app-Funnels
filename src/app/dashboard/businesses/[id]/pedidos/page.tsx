import { notFound } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { orderItems } from "@/lib/store/orders";
import { readShipping } from "@/lib/store/shipping";
import { OrdersView, type OrderRow } from "./OrdersView";
import { SellingForm } from "./SellingForm";
import { OrdersTabs } from "./OrdersTabs";
import { PageHead } from "@/app/dashboard/PageHead";
import "./pedidos.css";

export default async function OrdersPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ ver?: string }> }) {
  const [{ id }, { ver }, session] = await Promise.all([params, searchParams, auth()]);
  if (!session?.user?.id) return null;
  const membership = await prisma.membership.findUnique({ where: { userId_businessId: { userId: session.user.id, businessId: id } }, select: { role: true } });
  if (!membership) notFound();

  if (ver === "cobros") {
    const s = await prisma.storeSettings.findUnique({ where: { businessId: id } });
    return (
      <div className="pn-pagina">
        <PageHead title="Pedidos">
          <OrdersTabs businessId={id} active="cobros" />
        </PageHead>
        <SellingForm
          businessId={id}
          canConnect={membership.role === "OWNER" || membership.role === "ADMIN"}
          account={s?.mpAccessToken ? { name: s.mpAccountName ?? "Tu cuenta", currency: s.mpCurrency ?? "COP" } : null}
          initial={{ cashOnDelivery: s?.cashOnDelivery ?? false, transfer: s?.transfer ?? false, transferInfo: s?.transferInfo ?? "", notifyEmail: s?.notifyEmail ?? "", shipping: readShipping(s?.shipping) }}
        />
      </div>
    );
  }

  const [rows, stores] = await Promise.all([
    prisma.order.findMany({ where: { businessId: id }, orderBy: { createdAt: "desc" }, take: 200 }),
    prisma.website.count({ where: { businessId: id, pageType: "store" } }),
  ]);
  const orders: OrderRow[] = rows.map((o) => ({
    id: o.id,
    number: o.number,
    status: o.status,
    payment: o.payment,
    method: o.method,
    mpStatus: o.mpStatus,
    name: o.name,
    phone: o.phone,
    email: o.email,
    address: o.address,
    city: o.city,
    zone: o.zone,
    notes: o.notes,
    items: orderItems(o.items),
    subtotal: o.subtotal,
    shipping: o.shipping,
    shippingKnown: o.shippingKnown,
    total: o.total,
    currency: o.currency,
    alert: o.alert,
    conversationId: o.conversationId,
    createdAt: o.createdAt.toISOString(),
  }));
  return (
    <div className="pn-pagina">
      <PageHead title="Pedidos">
        <OrdersTabs businessId={id} active="pedidos" />
      </PageHead>
      <OrdersView businessId={id} orders={orders} hasStore={stores > 0} />
    </div>
  );
}
