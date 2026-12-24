import type { Metadata } from "next";
import { PageHead } from "../PageHead";
import { Guia } from "./Guia";
import "../cuenta.css";

export const metadata: Metadata = { title: "Guía para conectar WhatsApp" };

export default function WhatsAppGuidePage() {
  return (
    <div className="pn-pagina">
      <PageHead title="Conecta tu WhatsApp" />
      <Guia />
    </div>
  );
}
