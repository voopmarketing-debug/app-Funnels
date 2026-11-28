import { redirect } from "next/navigation";

// Messenger and Instagram conversations moved to Conversaciones.
export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ red?: string }> }) {
  const { id } = await params;
  const { red } = await searchParams;
  redirect(`/dashboard/businesses/${id}/conversaciones?canal=${red === "instagram" ? "instagram" : "facebook"}`);
}
