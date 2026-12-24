// Takes the picture that each template shows in the "Sitio web" wall (public/plantillas/<id>.webp).
// Run it after adding or changing a template:
//
//   npx tsx scripts/portadas/generar.mts            every template
//   npx tsx scripts/portadas/generar.mts gimnasios  only the ids that contain that text
//
// It needs Playwright with a Chromium (PLAYWRIGHT points at the package when it is installed globally).
import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import sharp from "sharp";
import { buildFunnelContent, buildNicheContent, getFunnelTemplate, getNicheTemplate, listFunnelCards, listTemplateCards } from "@/lib/websiteNicheTemplates";
import { renderWebsiteHtmlV2 } from "@/lib/websiteTemplateV2";

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT ?? "playwright");
const only = process.argv[2] ?? "";
const businessName = "Tu negocio";
const ids = [...listFunnelCards(), ...listTemplateCards()].map((c) => c.id).filter((id) => id.includes(only));

function html(id: string): string {
  const funnel = getFunnelTemplate(id);
  const content = funnel ? buildFunnelContent(funnel, { businessName, brandColor: null }) : buildNicheContent(getNicheTemplate(id)!, { businessName, brandColor: null });
  return renderWebsiteHtmlV2(content, { businessName, trackingBasePath: "#", preview: true, edit: false, heroImageUrl: null, photos: [], products: [] });
}

mkdirSync("public/plantillas", { recursive: true });
const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, reducedMotion: "reduce" });
await Promise.all(
  Array.from({ length: 4 }, async () => {
    for (let id = ids.shift(); id; id = ids.shift()) {
      const page = await context.newPage();
      await page.setContent(html(id), { waitUntil: "load" });
      // Sections appear as they are reached.
      for (let y = 0; y <= 2600; y += 650) {
        await page.evaluate((top: number) => window.scrollTo(0, top), y);
        await page.waitForTimeout(60);
      }
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.evaluate(() => document.fonts.ready.then(() => undefined));
      await page.waitForTimeout(350);
      const shot = await page.screenshot({ fullPage: true, clip: { x: 0, y: 0, width: 1280, height: 2560 } });
      await sharp(shot).resize(600).webp({ quality: 74 }).toFile(`public/plantillas/${id}.webp`);
      await page.close();
    }
  }),
);
await browser.close();
