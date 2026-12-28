"use server";

import { phoneDigits } from "@/lib/buttonTargets";
import { storeOfCard } from "@/lib/store/cards";
import { buildStoreContent } from "@/lib/store/templates";
import { labelFromFilename } from "@/lib/agentMediaLabel";
import { safeMessage } from "@/lib/safeError";
import crypto from "node:crypto";
import { redirect, unstable_rethrow } from "next/navigation";
import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { answerPendingAfterResume, retryConversationNow } from "@/lib/replyRecovery";
import { fireFlowEventInBackground } from "@/lib/automations/engine";
import bcrypt from "bcryptjs";
import { auth, signIn, signOut } from "@/auth";
import { getBroadcastUsage, getContactUsage, remaining } from "@/lib/crmLimits";
import { releaseOrphanAccount } from "@/lib/accounts";
import { emailVerificationAvailable, sendVerificationEmail } from "@/lib/emailVerification";
import { cleanGoogleTagId, cleanMetaPixelId } from "@/lib/siteTracking";
import { addressProblem, cleanAddress } from "@/lib/pageAddress";
import { isAddressFree } from "@/lib/pageAddressStore";
import { withOwnContact } from "@/lib/pageNiche";
import { agencyBusinessId } from "@/lib/agencyAgendaServer";
import { prisma } from "@/lib/prisma";
import { encryptSecret, decryptSecret } from "@/lib/crypto";
import { checkCustomDomain } from "@/lib/customDomain";
import { normalizeButtons } from "@/lib/templateButtons";
import { passwordProblem } from "@/lib/passwordPolicy";
import { recipientsWhere, runBroadcast, type BroadcastParams } from "@/lib/broadcastRunner";
import {
  sendWhatsAppTextMessage,
  sendWhatsAppMediaMessage,
  sendWhatsAppTemplateMessage,
  createWhatsAppTemplate,
  editWhatsAppTemplate,
  deleteWhatsAppTemplate,
  fetchWhatsAppTemplateStatus,
  fetchWhatsAppDisplayNumber,
  verifyWabaConnection,
  uploadTemplateHeaderImage,
  type TemplateButton,
  subscribeAppToWaba,
  inspectWabaToken,
  listWabaPhoneNumbers,
  type WabaPhoneNumber,
} from "@/lib/whatsapp";
import { generateWebsiteContent, applyWebsiteEdit } from "@/lib/websiteGenerator";
import { generateHeroImage } from "@/lib/websiteHeroImage";
import { withAiUsage } from "@/lib/aiUsage";
import { assertWebsiteGenerationAllowed, recordWebsiteGeneration } from "@/lib/websiteGenerationLimit";
import { checkUploadedHtml } from "@/lib/htmlBlock";
import { buildBlankContent, buildFunnelContent, buildHtmlPageContent, buildNicheContent, getFunnelTemplate, getNicheTemplate, NICHES } from "@/lib/websiteNicheTemplates";
import { WebsiteContentSchema, type WebsiteContent } from "@/lib/websiteContent";
import { WebsiteContentV2Schema, isV2Content, type Chrome, type PageType, type StyleKey, type WebsiteContentV2 } from "@/lib/websiteContentV2";
import { isTemplateContent, templateForPageType } from "@/lib/templateSite/content";
import { applyTemplateEdit, generateTemplateSite } from "@/lib/templateSite/generator";
import { parseTemplateSite } from "@/lib/templateSite/render";
import { setTemplateTextAtPath } from "@/lib/templateSite/edit";
import { z } from "zod";
import { setSectionImage, setTextAtPath, type SectionImageField } from "@/lib/websiteEdit";
import { applyBlockOp, BLOCK_LIBRARY, MAX_SECTIONS, type BlockOp } from "@/lib/websiteBlocks";
import {
  generateWebsiteContentV2,
  applyWebsiteEditV2,
  websiteCreationTurn,
  type CreationTurn,
  type WebsiteV2Context,
} from "@/lib/websiteGeneratorV2";
import { getCatalogProducts, getShowcaseProducts } from "@/lib/websiteRender";
import { STYLE_THEME } from "@/lib/websiteStylePreview";
import { isValidEmail, normalizePhone, validateColombianMobile } from "@/lib/phone";
import { WhatsAppApiError, describeWhatsAppErrorKind } from "@/lib/whatsappErrors";
import { exchangeSignupCode, isValidPin, registerPhoneNumber } from "@/lib/whatsappSignup";
import { checkExamples, checkTemplateVariables } from "@/lib/templateVariables";
import { convertTags } from "@/lib/templateTags";
import { lintTemplate } from "@/lib/templateLint";
import { agendaUrlForBusiness, templateBodyParams } from "@/lib/templateSending";
import { resubscribeWhatsAppWebhook, runWhatsAppHealthCheck, type WhatsAppHealth } from "@/lib/whatsappHealth";
import { MAX_IMPORT_ROWS, type ImportContactRow } from "@/lib/contactImport";
import { AvailabilitySchema, DEFAULT_AVAILABILITY, type Availability } from "@/lib/agenda";
import {
  resolveMediaType,
  uploadAttachment,
  MAX_ATTACHMENT_BYTES,
  maxMbFor,
  MAX_AGENT_MEDIA_PER_BUSINESS,
  verifyChatUpload,
  deleteAttachment,
  type MediaType,
} from "@/lib/attachments";
import { convertToOggOpus } from "@/lib/audioConvert";
import { isRateLimited, recordRateLimitEvent } from "@/lib/rateLimit";
import { clientIpFrom, isHoneypotFilled, overLimit } from "@/lib/abuseGuard";
import { headers } from "next/headers";
import { agendaStyleOrDefault } from "@/lib/agendaStyles";
import { parseServices } from "@/lib/agendaServices";
import { parseFields } from "@/lib/agendaFields";
import { safeHttpUrl } from "@/lib/agendaTemplate";
import { isAgencyAdmin, requireActiveAccount, requireBusinessMembership, requireBusinessOwnerOrAdmin } from "@/lib/authz";
import { INDUSTRY_OPTIONS } from "@/lib/agentOptions";
import { DEFAULT_PIPELINE_STAGE_NAMES } from "@/lib/crmStages";
import { generateSalesDiagnosis as runSalesDiagnosis, type SalesDiagnosis } from "@/lib/diagnosis";
import { PLAN_TIERS, PLAN_LABELS, TEAM_MEMBER_LIMITS } from "@/lib/plans";
import { getAccountLineStatus } from "@/lib/lineLimits";
import { logRegistrationForRemarketing } from "@/lib/remarketingSheet";
import { sendEmail } from "@/lib/email";
import { maskEmail } from "@/lib/logPrivacy";
import { Prisma, type PlanTier } from "@prisma/client";

// The CRM data shows up on three pages (Conversaciones, CRM and Difusiones) —
// anything that changes it has to refresh all of them, or a sent message or a
// moved contact stays invisible on the page that wasn't revalidated.
function revalidateCrmPages(businessId: string) {
  for (const page of ["crm", "conversaciones", "difusiones"]) {
    revalidatePath(`/dashboard/businesses/${businessId}/${page}`);
  }
}


const RESET_TOKEN_TTL_MS = 60 * 60 * 1000; // 1 hour
const RESET_REQUEST_MAX = 3;
const RESET_REQUEST_WINDOW_MS = 15 * 60 * 1000;
const RESET_IP_MAX = 10;
const RESET_IP_WINDOW_MS = 60 * 60 * 1000;
const RESET_UNKNOWN_ALERTS_PER_HOUR = 5;
const EMAIL_SHAPE = /^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/;

function slugify(name: string): string {
  return name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)+/g, "");
}

/** The random tail of a business slug (from the OS random source, not Math.random). */
function randomSuffix(): string {
  return crypto.randomBytes(4).toString("hex").slice(0, 6);
}

/**
 * Meta access tokens and phone number IDs are always plain ASCII. Stripping
 * anything else defends against a stray character from a bad copy/paste
 * silently corrupting the value — which otherwise only surfaces later as a
 * cryptic "ByteString" crash when the token is used in an HTTP header.
 */
function sanitizeAsciiToken(value: string): string {
  return value.replace(/[^\x21-\x7E]/g, "");
}

/** Keeps a leading "+" and digits only, so the number stays usable for a wa.me link later. */
function sanitizePhone(value: string): string {
  const trimmed = value.trim();
  const hasPlus = trimmed.startsWith("+");
  const digits = trimmed.replace(/\D/g, "");
  return hasPlus ? `+${digits}` : digits;
}

export type RegisterState = { error: string | null };

// Sign-ups from one IP per hour (an office or family can share one).
const REGISTER_MAX_PER_IP = 5;
const REGISTER_WINDOW_MS = 60 * 60 * 1000;

/**
 * Public self-registration: a new client creates their own login and their
 * first business in one step. WhatsApp credentials are deliberately not
 * collected here — a brand-new client rarely has their Meta access token
 * handy at signup time, so that gets filled in afterward from the business
 * page (with Funnels Labs walking them through it on the onboarding call).
 */
export async function registerBusiness(
  _prevState: RegisterState,
  formData: FormData,
): Promise<RegisterState> {
  const name = String(formData.get("name") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const phone = sanitizePhone(String(formData.get("phone") ?? ""));
  const password = String(formData.get("password") ?? "");
  const industry = String(formData.get("industry") ?? "otro");

  // Bots: a filled hidden field, or too many sign-ups from one network.
  if (isHoneypotFilled(formData)) return { error: "No pudimos crear la cuenta. Inténtalo de nuevo." };
  if (!name || !email || !phone || !password) {
    return { error: "Completa todos los campos" };
  }
  const registerProblem = passwordProblem(password);
  if (registerProblem) return { error: registerProblem };
  const ip = clientIpFrom(await headers());
  if (await overLimit(`register:${ip}`, REGISTER_MAX_PER_IP, REGISTER_WINDOW_MS)) {
    return { error: "Se crearon demasiadas cuentas desde tu conexión. Espera una hora o escríbenos por WhatsApp." };
  }

  if (!(await releaseOrphanAccount(email))) {
    return { error: "EMAIL_TAKEN" };
  }

  const passwordHash = await bcrypt.hash(password, 12);
  const industryLabel = INDUSTRY_OPTIONS.find((option) => option.value === industry)?.label ?? "negocio";

  // AGENCY_ADMIN_EMAIL (optional): if set to Funnels Labs' own account,
  // every new client business also gets that account as an ADMIN member —
  // so the agency sees every client from its own dashboard instead of
  // needing a separate login (or a manual DB edit) per client.
  const agencyAdminEmail = process.env.AGENCY_ADMIN_EMAIL?.trim().toLowerCase();

  await prisma.$transaction(async (tx) => {
    const business = await tx.business.create({
      data: {
        name,
        slug: `${slugify(name)}-${randomSuffix()}`,
        industry,
        agent: { create: { systemPrompt: "" } },
      },
    });

    // Every business starts with one default pipeline (funnel) — a team can
    // later add more, e.g. one per salesperson, from the CRM (see
    // createPipeline below).
    await tx.pipeline.create({
      data: {
        businessId: business.id,
        name: "Embudo principal",
        position: 0,
        isDefault: true,
        stages: {
          create: DEFAULT_PIPELINE_STAGE_NAMES.map((stageName, position) => ({
            businessId: business.id,
            name: stageName,
            position,
          })),
        },
      },
    });

    await tx.user.create({
      data: {
        email,
        phone,
        passwordHash,
        name,
        // Must register a card in Mercado Pago (free trial) before using
        // the dashboard — see app/activar.
        activationRequired: true,
        // Confirmed by the emailed link; with no way to send email there is
        // nothing to confirm with, so the step is skipped.
        emailVerifiedAt: emailVerificationAvailable() ? null : new Date(),
        memberships: { create: { role: "OWNER", businessId: business.id } },
      },
    });

    if (agencyAdminEmail && agencyAdminEmail !== email) {
      const admin = await tx.user.findUnique({ where: { email: agencyAdminEmail } });
      if (admin) {
        await tx.membership.create({
          data: { userId: admin.id, businessId: business.id, role: "ADMIN" },
        });
      }
    }
  });

  await logRegistrationForRemarketing({
    nombre: name,
    correo: email,
    telefono: phone,
    negocio: name,
    industria: industryLabel,
  });

  // The confirmation link goes out now; the dashboard asks for it first.
  let mustConfirmEmail = false;
  if (emailVerificationAvailable()) {
    mustConfirmEmail = true;
    const created = await prisma.user.findUnique({ where: { email }, select: { id: true } });
    if (created) await sendVerificationEmail(created.id).catch((err) => console.error("Could not send the confirmation email:", err));
  }

  // Signed in right away, then sent to confirm the email (when needed) and to register their card (free trial).
  try {
    await signIn("credentials", { email, password, redirectTo: mustConfirmEmail ? "/verificar-correo" : "/activar" });
  } catch (err) {
    // signIn signals its redirect by throwing (rethrown here); anything else
    // falls back to the login page, which also leads to /activar.
    unstable_rethrow(err);
    console.error("Auto sign-in after registration failed:", err);
  }
  redirect("/login?registered=1");
}

export type CreateClientState = {
  error: string | null;
  success: { password: string; businessId: string; businessName: string } | null;
};

/**
 * Agency-only: creates a brand-new client account + their first business in
 * one step, for when the agency itself onboards a client (a sales call, a
 * favor, a migration) instead of the client self-registering. Deliberately
 * has NO line-limit check — unlike createBusiness below, this always makes
 * a fresh client account (never the caller's own), so there is nothing of
 * the caller's to cap, and a brand-new client always starts at zero anyway.
 * The password is generated the same way as adminResetUserPassword: shown
 * once here so the agency can hand it to the client directly.
 */
export async function createClientAccount(
  _prevState: CreateClientState,
  formData: FormData,
): Promise<CreateClientState> {
  const session = await auth();
  if (!session?.user?.id) throw new Error("Not authenticated");

  if (!(await isAgencyAdmin(session.user.id))) throw new Error("Solo la agencia puede crear cuentas de clientes");

  const businessName = String(formData.get("businessName") ?? "").trim();
  const clientName = String(formData.get("clientName") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const phone = sanitizePhone(String(formData.get("phone") ?? ""));
  const industry = String(formData.get("industry") ?? "otro");

  if (!businessName || !clientName || !email || !phone) {
    return { error: "Completa todos los campos", success: null };
  }

  if (!(await releaseOrphanAccount(email))) {
    return { error: "Ya existe una cuenta con ese correo", success: null };
  }

  const newPassword = crypto.randomBytes(9).toString("base64url");
  const passwordHash = await bcrypt.hash(newPassword, 12);

  // Same auto-grant as registerBusiness, so the agency's shared inbox also
  // sees this client even if a different admin account created it.
  const agencyAdminEmail = process.env.AGENCY_ADMIN_EMAIL?.trim().toLowerCase();
  const callerEmail = session.user.email?.trim().toLowerCase();

  const businessId = await prisma.$transaction(async (tx) => {
    const business = await tx.business.create({
      data: {
        name: businessName,
        slug: `${slugify(businessName)}-${randomSuffix()}`,
        industry,
        agent: { create: { systemPrompt: "" } },
      },
    });

    await tx.pipeline.create({
      data: {
        businessId: business.id,
        name: "Embudo principal",
        position: 0,
        isDefault: true,
        stages: {
          create: DEFAULT_PIPELINE_STAGE_NAMES.map((stageName, position) => ({
            businessId: business.id,
            name: stageName,
            position,
          })),
        },
      },
    });

    await tx.user.create({
      data: {
        email,
        phone,
        passwordHash,
        name: clientName,
        // Made by the agency itself: nothing to confirm.
        emailVerifiedAt: new Date(),
        memberships: { create: { role: "OWNER", businessId: business.id } },
      },
    });

    await tx.membership.create({
      data: { userId: session.user.id, businessId: business.id, role: "ADMIN" },
    });

    if (agencyAdminEmail && agencyAdminEmail !== callerEmail) {
      const admin = await tx.user.findUnique({ where: { email: agencyAdminEmail } });
      if (admin) {
        await tx.membership.create({
          data: { userId: admin.id, businessId: business.id, role: "ADMIN" },
        });
      }
    }

    return business.id;
  });

  revalidatePath("/dashboard/clients");
  return { error: null, success: { password: newPassword, businessId, businessName } };
}

/** createBusiness answers with the reason (a thrown message is hidden in production) instead of throwing for what the person can fix. */
export async function createBusiness(formData: FormData): Promise<{ error: string } | void> {
  const session = await auth();
  if (!session?.user?.id) throw new Error("Not authenticated");

  const name = String(formData.get("name") ?? "").trim();
  const wabaPhoneNumberId = sanitizeAsciiToken(String(formData.get("wabaPhoneNumberId") ?? ""));
  const wabaAccessToken = sanitizeAsciiToken(String(formData.get("wabaAccessToken") ?? ""));
  const systemPrompt = String(formData.get("systemPrompt") ?? "").trim();
  const industry = String(formData.get("industry") ?? "otro");

  if (!name || !wabaPhoneNumberId || !wabaAccessToken || !systemPrompt) {
    throw new Error("Missing required fields");
  }

  const lineStatus = await getAccountLineStatus(session.user.id);
  if (lineStatus.atLimit) {
    return {
      error: `Alcanzaste el límite de líneas de WhatsApp de tu plan ${PLAN_LABELS[lineStatus.planTier]} (${lineStatus.limit}). Actualiza de plan o contáctanos para agregar más.`,
    };
  }

  // The Phone Number ID is not a secret and routes the WhatsApp webhook, so it
  // is only saved once Meta confirms this token can use it: otherwise anyone
  // could claim someone else's number and receive their customers' messages.
  const ownership = await verifyWabaConnection({ phoneNumberId: wabaPhoneNumberId, accessToken: wabaAccessToken });
  if (!ownership.ok) {
    return { error: `No pudimos confirmar ese número con Meta: ${ownership.error.replace(/\.$/, "")}. Revisa que el Phone Number ID y el token sean los de la misma cuenta de WhatsApp.` };
  }

  let business;
  try {
    business = await prisma.business.create({
      data: {
        name,
        slug: `${slugify(name)}-${randomSuffix()}`,
        wabaPhoneNumberId,
        wabaAccessToken: encryptSecret(wabaAccessToken),
        industry,
        memberships: { create: { userId: session.user.id, role: "OWNER" } },
        agent: { create: { systemPrompt } },
      },
    });
  } catch (err) {
    // Same @unique wabaPhoneNumberId constraint as updateWabaCredentials —
    // a reused Meta test number (or a copy-pasted production one) can't
    // create a second business here either.
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
      return {
        error: "Ese Phone Number ID ya está conectado a otro negocio en la plataforma. Cada negocio necesita su propio número de WhatsApp — no se puede repetir el mismo Phone Number ID en dos negocios.",
      };
    }
    throw err;
  }

  await prisma.pipeline.create({
    data: {
      businessId: business.id,
      name: "Embudo principal",
      position: 0,
      isDefault: true,
      stages: {
        create: DEFAULT_PIPELINE_STAGE_NAMES.map((stageName, position) => ({
          businessId: business.id,
          name: stageName,
          position,
        })),
      },
    },
  });

  revalidatePath("/dashboard", "layout");
  redirect(`/dashboard/businesses/${business.id}`);
}

export type UpdateWabaCredentialsResult =
  | { verified: true; displayPhoneNumber: string | null }
  | { verified: false; verifyError: string; /** True when nothing was wrong with Meta's answer: the number belongs to another business here. */ alreadyUsed?: boolean };

export async function updateWabaCredentials(
  businessId: string,
  formData: FormData,
): Promise<UpdateWabaCredentialsResult> {
  const session = await auth();
  if (!session?.user?.id) throw new Error("Not authenticated");
  await requireBusinessOwnerOrAdmin(session.user.id, businessId);

  const wabaPhoneNumberId = sanitizeAsciiToken(String(formData.get("wabaPhoneNumberId") ?? ""));
  const wabaAccessToken = sanitizeAsciiToken(String(formData.get("wabaAccessToken") ?? ""));
  const wabaId = sanitizeAsciiToken(String(formData.get("wabaId") ?? ""));

  if (!wabaPhoneNumberId) {
    throw new Error("Missing required fields");
  }

  // Changing to a different number: Meta must confirm the token can use it
  // BEFORE anything is saved. Saving first would let anyone claim another
  // business's (non-secret) Phone Number ID and receive its customers' messages.
  const current = await prisma.business.findUnique({ where: { id: businessId }, select: { wabaPhoneNumberId: true, wabaAccessToken: true } });
  let preVerification: Awaited<ReturnType<typeof verifyWabaConnection>> | null = null;
  if (current?.wabaPhoneNumberId !== wabaPhoneNumberId) {
    const tokenForNumber = wabaAccessToken || (current?.wabaAccessToken ? decryptSecret(current.wabaAccessToken) : "");
    if (!tokenForNumber) {
      return { verified: false, verifyError: "Pega el token de acceso que te dio Meta para confirmar este número." };
    }
    preVerification = await verifyWabaConnection({ phoneNumberId: wabaPhoneNumberId, accessToken: tokenForNumber });
    if (!preVerification.ok) {
      return { verified: false, verifyError: preVerification.error };
    }
  }

  // The token field is optional here: it only needs to be filled in when the
  // previous one expired. An empty submission just keeps the stored token.
  // wabaId is optional too — only needed to create WhatsApp message
  // templates (see /templates), not for regular sending/receiving.
  try {
    await prisma.business.update({
      where: { id: businessId },
      data: {
        wabaPhoneNumberId,
        ...(wabaAccessToken ? { wabaAccessToken: encryptSecret(wabaAccessToken) } : {}),
        ...(wabaId ? { wabaId } : {}),
      },
    });
  } catch (err) {
    // wabaPhoneNumberId is @unique — it's how the WhatsApp webhook routes an
    // incoming message to the right business. Two businesses can never share
    // one (including two Meta test numbers copy-pasted from the same
    // developer app): the second save must fail loudly instead of silently
    // stealing the first business's WhatsApp line.
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
      return {
        verified: false,
        alreadyUsed: true,
        verifyError:
          "Ese Phone Number ID ya está conectado a otro negocio en la plataforma. Cada negocio necesita su propio número de WhatsApp — no se puede repetir el mismo Phone Number ID en dos negocios.",
      };
    }
    throw err;
  }

  revalidatePath(`/dashboard/businesses/${businessId}`);

  // Saving to our DB always "succeeds" even with a wrong id or an expired
  // token — the only way to know it actually works is to ask Meta directly,
  // with the exact same credentials the agent will use to send/receive.
  let tokenToVerify = wabaAccessToken;
  if (!tokenToVerify) {
    const stored = await prisma.business.findUniqueOrThrow({
      where: { id: businessId },
      select: { wabaAccessToken: true },
    });
    if (!stored.wabaAccessToken) {
      return {
        verified: false,
        verifyError: "Todavía no hay ningún token guardado — pega el token de acceso que te dio Meta.",
      };
    }
    tokenToVerify = decryptSecret(stored.wabaAccessToken);
  }
  const verification = preVerification ?? (await verifyWabaConnection({ phoneNumberId: wabaPhoneNumberId, accessToken: tokenToVerify }));

  if (!verification.ok) {
    return { verified: false, verifyError: verification.error };
  }

  // Credentials are fine — also make sure our app is subscribed to this
  // number's WhatsApp Business Account, the step most often missed in Meta's
  // setup (without it, customers' messages silently never reach us). Then
  // record a fresh health check for the "Estado de WhatsApp" panel.
  const saved = await prisma.business.findUnique({ where: { id: businessId }, select: { wabaId: true } });
  if (saved?.wabaId) {
    const subscribed = await subscribeAppToWaba({ wabaId: saved.wabaId, accessToken: tokenToVerify });
    if (!subscribed.ok) console.warn(`Could not subscribe app to WABA for business ${businessId}: ${subscribed.error}`);
  }
  await runWhatsAppHealthCheck(businessId).catch((err) => console.error("Health check after saving credentials failed:", err));
  return { verified: true, displayPhoneNumber: verification.displayPhoneNumber };
}

export type DiscoverNumbersResult =
  | { ok: true; numbers: WabaPhoneNumber[]; expiresAt: string | null; reason?: string }
  | { ok: false; error: string };

/**
 * From a pasted token alone: which numbers it can use (so the person picks
 * one instead of copying IDs) and when the token stops working. Returns the
 * error instead of throwing so the form can show Meta's reason.
 */
export async function discoverWhatsAppNumbers(businessId: string, rawToken: string): Promise<DiscoverNumbersResult> {
  const session = await auth();
  if (!session?.user?.id) return { ok: false, error: "Tu sesión venció. Vuelve a entrar." };
  await requireBusinessOwnerOrAdmin(session.user.id, businessId);

  const token = sanitizeAsciiToken(rawToken);
  if (!token) return { ok: false, error: "Pega primero el token." };
  const info = await inspectWabaToken(token);
  if (!info.ok) return { ok: false, error: info.error };

  const lists = await Promise.all(info.wabaIds.map((wabaId) => listWabaPhoneNumbers({ wabaId, accessToken: token })));
  const numbers = lists.flat();
  const expiresAt = info.expiresAt ? info.expiresAt.toISOString() : null;
  if (numbers.length === 0) {
    return {
      ok: true,
      numbers,
      expiresAt,
      reason: "El token es válido, pero no encontramos números de WhatsApp con él. Revisa que, al crearlo, le diste acceso a tu cuenta de WhatsApp Business.",
    };
  }
  return { ok: true, numbers, expiresAt };
}

export type FacebookConnectResult = { ok: true; displayPhoneNumber: string | null; /** The number has a two-step verification PIN (it came from another provider): ask for it. */ needsPin: boolean } | { ok: false; error: string };

/**
 * Finishes "Conectar con Facebook" (Meta's WhatsApp Embedded Signup): the
 * browser hands over the one-time code and, when Meta's window reported them,
 * the account and number IDs. Everything else — the token, the number's
 * activation and the webhook subscription — happens here, so the person never
 * sees a token. Returns the error instead of throwing so the form can show it.
 */
export async function connectWhatsAppWithFacebook(
  businessId: string,
  input: { code: string; phoneNumberId?: string; wabaId?: string; /** The page the button was pressed on: one of the redirect values Meta may expect. */ pageUrl?: string },
): Promise<FacebookConnectResult> {
  const session = await auth();
  if (!session?.user?.id) return { ok: false, error: "Tu sesión venció. Vuelve a entrar." };
  await requireBusinessOwnerOrAdmin(session.user.id, businessId);

  const code = sanitizeAsciiToken(input.code);
  if (!code) return { ok: false, error: "Meta no nos envió la autorización. Vuelve a intentarlo." };

  const exchanged = await exchangeSignupCode(code, input.pageUrl);
  if (!exchanged.ok) return exchanged;
  const accessToken = exchanged.accessToken;

  let phoneNumberId = sanitizeAsciiToken(input.phoneNumberId ?? "");
  let wabaId = sanitizeAsciiToken(input.wabaId ?? "");
  if (!phoneNumberId || !wabaId) {
    // Meta's window didn't report the IDs (a blocked pop-up message): ask Meta what this token can reach.
    const info = await inspectWabaToken(accessToken);
    if (!info.ok) return { ok: false, error: info.error };
    const numbers = (await Promise.all(info.wabaIds.map((id) => listWabaPhoneNumbers({ wabaId: id, accessToken })))).flat();
    if (numbers.length === 0) {
      return { ok: false, error: "No encontramos ningún número de WhatsApp en tu cuenta. Termina de agregar el número en la ventana de Meta y vuelve a intentarlo." };
    }
    phoneNumberId = numbers[0].phoneNumberId;
    wabaId = numbers[0].wabaId;
  }

  const verification = await verifyWabaConnection({ phoneNumberId, accessToken });
  if (!verification.ok) return { ok: false, error: verification.error };

  // Activates a number that was just added; harmless for one that already works.
  const registered = await registerPhoneNumber({ phoneNumberId, accessToken });
  if (!registered.ok) console.warn(`WhatsApp number registration for business ${businessId}: ${registered.error}`);
  const needsPin = !registered.ok && registered.needsPin;

  try {
    await prisma.business.update({
      where: { id: businessId },
      data: { wabaPhoneNumberId: phoneNumberId, wabaId, wabaAccessToken: encryptSecret(accessToken) },
    });
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
      return { ok: false, error: "Ese número de WhatsApp ya está conectado a otro agente de la plataforma. Cada agente necesita su propio número." };
    }
    throw err;
  }

  const subscribed = await subscribeAppToWaba({ wabaId, accessToken });
  if (!subscribed.ok) console.warn(`Could not subscribe app to WABA for business ${businessId}: ${subscribed.error}`);
  revalidatePath(`/dashboard/businesses/${businessId}`);
  await runWhatsAppHealthCheck(businessId).catch((err) => console.error("Health check after Facebook connect failed:", err));
  return { ok: true, displayPhoneNumber: verification.displayPhoneNumber, needsPin };
}

/**
 * For a number that came with two-step verification (from another provider):
 * registers it with the PIN the person typed, using the token saved when they
 * connected. One field, one click.
 */
export async function activateWhatsAppNumber(businessId: string, pin: string): Promise<{ ok: true } | { ok: false; error: string }> {
  const session = await auth();
  if (!session?.user?.id) return { ok: false, error: "Tu sesión venció. Vuelve a entrar." };
  await requireBusinessOwnerOrAdmin(session.user.id, businessId);
  const cleanPin = pin.trim();
  if (!isValidPin(cleanPin)) return { ok: false, error: "El PIN tiene 6 números." };

  const business = await prisma.business.findUnique({ where: { id: businessId }, select: { wabaPhoneNumberId: true, wabaAccessToken: true } });
  if (!business?.wabaPhoneNumberId || !business.wabaAccessToken) return { ok: false, error: "Primero conecta tu número con Facebook." };
  const result = await registerPhoneNumber({ phoneNumberId: business.wabaPhoneNumberId, accessToken: decryptSecret(business.wabaAccessToken), pin: cleanPin });
  if (!result.ok) {
    return { ok: false, error: result.needsPin ? "Ese PIN no es el correcto. Es el de 6 números de la verificación en dos pasos de tu número." : `Meta no pudo activar el número: ${result.error}` };
  }
  await runWhatsAppHealthCheck(businessId).catch((err) => console.error("Health check after activating the number failed:", err));
  revalidatePath(`/dashboard/businesses/${businessId}`);
  return { ok: true };
}

const TEMPLATE_CATEGORIES = new Set(["MARKETING", "UTILITY"]);

/** The example for each {{N}} of a template body, sent by the form as one JSON list ("bodyExamplesJson"). */
function parseBodyExamples(formData: FormData): string[] {
  const raw = formData.get("bodyExamplesJson");
  if (typeof raw !== "string" || !raw.trim()) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) throw new Error("not a list");
    return parsed.slice(0, 10).map((v) => String(v ?? "").trim());
  } catch {
    throw new Error("No pudimos leer los ejemplos de las variables. Recarga la página e inténtalo de nuevo.");
  }
}

/**
 * Reads the buttons of a template form: the new form sends them as one JSON
 * list ("buttonsJson"); the assistant still sends the older buttonNText /
 * buttonNUrl pairs (link buttons only). Both go through the same checks.
 */
function parseTemplateButtons(formData: FormData): TemplateButton[] {
  const json = formData.get("buttonsJson");
  let raw: { type: string; text?: string; url?: string; phone?: string }[] = [];
  if (typeof json === "string" && json.trim()) {
    try {
      const parsed: unknown = JSON.parse(json);
      if (!Array.isArray(parsed)) throw new Error("not a list");
      raw = parsed.slice(0, 10).map((b) => (b && typeof b === "object" ? (b as { type: string; text?: string; url?: string; phone?: string }) : { type: "" }));
    } catch {
      throw new Error("No pudimos leer los botones. Recarga la página e inténtalo de nuevo.");
    }
  } else {
    for (const n of [1, 2] as const) {
      const text = String(formData.get(`button${n}Text`) ?? "").trim();
      const url = String(formData.get(`button${n}Url`) ?? "").trim();
      if (!text && !url) continue;
      raw.push({ type: "URL", text, url });
    }
  }
  const checked = normalizeButtons(raw);
  if (!checked.ok) throw new Error(checked.error);
  return checked.buttons;
}

/** Submits a new WhatsApp message template to Meta for approval — see lib/whatsapp.ts for the API call itself. */
// Meta's most common refusals, in words a business owner can act on.
/** Meta refuses a name it's still deleting (up to 4 weeks after a delete), in English or Spanish. */
const isNameBeingDeleted = (message: string) => /being deleted|siendo eliminad|se est[aá] eliminando|while .*deleted/i.test(message);

function friendlyTemplateError(message: string): string {
  if (isNameBeingDeleted(message)) {
    return "Meta todavía está borrando una plantilla con ese nombre (puede tardar hasta 4 semanas). Usa otro nombre, por ejemplo agregándole _2 al final.";
  }
  if (/already exists|ya existe|duplicate/i.test(message)) {
    return "Ya existe una plantilla con ese nombre e idioma en Meta. Usa otro nombre o elimina la anterior.";
  }
  return message;
}

/**
 * Returns the error instead of throwing: Next.js hides a thrown error's
 * message in production (the form showed "Minified React error #441"
 * instead of Meta's reason).
 */
export async function createMessageTemplate(
  businessId: string,
  formData: FormData,
): Promise<{ ok: true; name: string; renamedFrom: string | null } | { ok: false; error: string }> {
  try {
    const { name, requested } = await createMessageTemplateOrThrow(businessId, formData);
    return { ok: true, name, renamedFrom: name === requested ? null : requested };
  } catch (err) {
    console.error("createMessageTemplate failed:", err);
    return { ok: false, error: friendlyTemplateError(err instanceof Error ? err.message : "No se pudo crear la plantilla") };
  }
}

async function createMessageTemplateOrThrow(businessId: string, formData: FormData): Promise<{ name: string; requested: string }> {
  const session = await auth();
  if (!session?.user?.id) throw new Error("Not authenticated");
  await requireBusinessMembership(session.user.id, businessId);

  const name = String(formData.get("name") ?? "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/(^_|_$)+/g, "");
  const language = String(formData.get("language") ?? "es");
  const categoryRaw = String(formData.get("category") ?? "MARKETING");
  const category = TEMPLATE_CATEGORIES.has(categoryRaw) ? (categoryRaw as "MARKETING" | "UTILITY") : "MARKETING";
  const typedBody = String(formData.get("bodyText") ?? "").trim();
  const buttons = parseTemplateButtons(formData);

  if (!name || !typedBody) throw new Error("El nombre y el texto de la plantilla son obligatorios");
  // Tags like [nombre del lead] become {{1}}, {{2}}… for Meta, with an example
  // each; the tags are kept so every send can fill them with that person's data.
  const converted = convertTags(typedBody);
  const usesTags = converted.tags.length > 0;
  if (usesTags && /\{\{|\}\}/.test(converted.body.replace(/\{\{\d+\}\}/g, ""))) {
    throw new Error("No mezcles etiquetas como [nombre del lead] con variables {{1}} en el mismo mensaje.");
  }
  if (usesTags && /\{\{\d+\}\}/.test(typedBody)) throw new Error("No mezcles etiquetas como [nombre del lead] con variables {{1}} en el mismo mensaje.");
  const bodyText = usesTags ? converted.body : typedBody;
  const variableTags = usesTags ? converted.tags : null;
  const variablesProblem = checkTemplateVariables(bodyText);
  if (variablesProblem) throw new Error(variablesProblem);
  // The avoidable reasons Meta rejects a template (shortened links, secret requests, variables jammed together) are caught before sending.
  const lint = lintTemplate({ bodyText: typedBody, category, buttons: buttons.flatMap((b) => (b.type === "URL" ? [{ text: b.text, url: b.url }] : [])) });
  if (lint.errors.length > 0) throw new Error(lint.errors[0]);
  const bodyExamples = usesTags ? converted.examples : parseBodyExamples(formData);
  const examplesProblem = checkExamples(bodyText, bodyExamples);
  if (examplesProblem) throw new Error(examplesProblem);

  const business = await prisma.business.findUniqueOrThrow({ where: { id: businessId } });
  if (!business.wabaAccessToken || !business.wabaId) {
    throw new Error("Falta el WABA ID en las credenciales de WhatsApp de este negocio (ver sección de credenciales)");
  }
  const accessToken = decryptSecret(business.wabaAccessToken);

  // The header image is optional — when present it needs two separate
  // uploads: one to our own storage (so the app can redisplay/reuse it when
  // sending later) and one to Meta's own Resumable Upload API, which hands
  // back the one-time "handle" Meta requires in a template's creation
  // request (a plain URL isn't accepted there, unlike when *sending*).
  const headerImageEntry = formData.get("headerImage");
  const headerImageFile = headerImageEntry instanceof File && headerImageEntry.size > 0 ? headerImageEntry : null;
  let headerImageUrl: string | null = null;
  let headerImageHandle: string | undefined;
  if (headerImageFile) {
    if (resolveMediaType(headerImageFile.type) !== "image") {
      throw new Error("El encabezado solo acepta imágenes (JPG o PNG)");
    }
    if (headerImageFile.size > MAX_ATTACHMENT_BYTES.image) {
      throw new Error(`La imagen del encabezado supera el máximo permitido (${maxMbFor("image")} MB)`);
    }
    const appId = process.env.META_APP_ID;
    if (!appId) {
      throw new Error("Falta configurar META_APP_ID en el servidor para poder subir imágenes de encabezado a Meta");
    }
    const bytes = Buffer.from(await headerImageFile.arrayBuffer());
    const [uploaded, metaUpload] = await Promise.all([
      uploadAttachment({ bytes, filename: headerImageFile.name, contentType: headerImageFile.type }),
      uploadTemplateHeaderImage({ appId, accessToken, bytes, contentType: headerImageFile.type }),
    ]);
    headerImageUrl = uploaded.url;
    headerImageHandle = metaUpload.handle;
  }

  // A name deleted in the last 4 weeks is still reserved in Meta: try the
  // same name with _2, _3… instead of making the owner guess. The prefix is
  // kept, so a "recordatorio…" template still works for reminders.
  const taken = new Set(
    (await prisma.messageTemplate.findMany({ where: { businessId, name: { startsWith: name } }, select: { name: true } })).map((t) => t.name),
  );
  const candidates = [name, ...[2, 3, 4, 5, 6].map((n) => `${name}_${n}`)].filter((n) => n === name || !taken.has(n));
  let created: { id: string; status: string } | null = null;
  let finalName = name;
  for (const candidate of candidates) {
    try {
      created = await createWhatsAppTemplate({
        wabaId: business.wabaId,
        accessToken,
        name: candidate,
        language,
        category,
        bodyText,
        headerImageHandle,
        buttons,
        bodyExamples: bodyExamples.length > 0 ? bodyExamples : undefined,
      });
      finalName = candidate;
      break;
    } catch (err) {
      if (!(err instanceof Error && isNameBeingDeleted(err.message)) || candidate === candidates.at(-1)) throw err;
    }
  }
  const { id: metaTemplateId, status } = created!;

  await prisma.messageTemplate.create({
    data: {
      businessId,
      name: finalName,
      language,
      category,
      bodyText,
      headerImageUrl,
      buttons: buttons.length > 0 ? buttons : undefined,
      variableTags: variableTags ?? undefined,
      metaTemplateId,
      status: status === "APPROVED" ? "APPROVED" : status === "REJECTED" ? "REJECTED" : "PENDING",
    },
  });

  revalidatePath(`/dashboard/businesses/${businessId}/templates`);
  return { name: finalName, requested: name };
}

/**
 * "Editar y volver a enviar": corrects a template Meta REJECTED and sends it
 * back to review (same name and language; Meta replaces its content). Only a
 * rejected one: an approved template stays as it is, and one still in review
 * cannot be touched until Meta answers.
 */
export async function resubmitMessageTemplate(
  businessId: string,
  templateId: string,
  input: { bodyText: string; category?: "MARKETING" | "UTILITY" },
): Promise<{ ok: true; name: string } | { ok: false; error: string }> {
  try {
    const session = await auth();
    if (!session?.user?.id) throw new Error("Inicia sesión de nuevo");
    await requireBusinessMembership(session.user.id, businessId);

    const [business, template] = await Promise.all([
      prisma.business.findUniqueOrThrow({ where: { id: businessId } }),
      prisma.messageTemplate.findFirst({ where: { id: templateId, businessId } }),
    ]);
    if (!template) throw new Error("Esa plantilla ya no existe.");
    if (template.status === "PENDING") throw new Error("Meta todavía la está revisando: espera su respuesta para poder editarla.");
    if (template.status === "APPROVED") throw new Error("Una plantilla aprobada no se edita aquí: crea una nueva con el texto que quieres y espera su aprobación.");
    if (!template.metaTemplateId) throw new Error("Esta plantilla no tiene identificador en Meta: elimínala y crea una nueva.");
    if (!business.wabaAccessToken || !business.wabaId) throw new Error("Falta el WABA ID en las credenciales de WhatsApp de este negocio.");

    const category = input.category === "UTILITY" ? "UTILITY" : input.category === "MARKETING" ? "MARKETING" : template.category === "UTILITY" ? "UTILITY" : "MARKETING";
    const typedBody = input.bodyText.trim();
    if (!typedBody) throw new Error("El texto de la plantilla es obligatorio.");
    const converted = convertTags(typedBody);
    const usesTags = converted.tags.length > 0;
    if (usesTags && /\{\{\d+\}\}/.test(typedBody)) throw new Error("No mezcles etiquetas como [nombre del lead] con variables {{1}} en el mismo mensaje.");
    const bodyText = usesTags ? converted.body : typedBody;
    const variablesProblem = checkTemplateVariables(bodyText);
    if (variablesProblem) throw new Error(variablesProblem);
    const bodyExamples = usesTags ? converted.examples : [];
    const examplesProblem = checkExamples(bodyText, bodyExamples);
    if (examplesProblem) throw new Error(examplesProblem);

    const buttons = (Array.isArray(template.buttons) ? template.buttons : []) as TemplateButton[];
    const lint = lintTemplate({ bodyText: typedBody, category, buttons: buttons.flatMap((b) => (b.type === "URL" ? [{ text: b.text, url: b.url }] : [])) });
    if (lint.errors.length > 0) throw new Error(lint.errors[0]);

    const accessToken = decryptSecret(business.wabaAccessToken);
    // Meta replaces every component, so the header image has to travel again.
    let headerImageHandle: string | undefined;
    if (template.headerImageUrl) {
      const appId = process.env.META_APP_ID;
      if (!appId) throw new Error("Falta configurar META_APP_ID en el servidor para reenviar la imagen del encabezado.");
      // Only our own storage: the address is never fetched from anywhere else.
      const imageUrl = new URL(template.headerImageUrl);
      if (imageUrl.protocol !== "https:" || !imageUrl.hostname.endsWith(".public.blob.vercel-storage.com")) throw new Error("La imagen del encabezado no está en nuestro almacenamiento: crea la plantilla de nuevo.");
      const image = await fetch(imageUrl);
      if (!image.ok) throw new Error("No se pudo leer la imagen del encabezado para reenviarla.");
      const contentType = image.headers.get("content-type") ?? "image/jpeg";
      headerImageHandle = (await uploadTemplateHeaderImage({ appId, accessToken, bytes: Buffer.from(await image.arrayBuffer()), contentType })).handle;
    }

    await editWhatsAppTemplate({
      accessToken,
      metaTemplateId: template.metaTemplateId,
      category,
      bodyText,
      headerImageHandle,
      buttons: buttons.length > 0 ? buttons : undefined,
      bodyExamples: bodyExamples.length > 0 ? bodyExamples : undefined,
    });
    await prisma.messageTemplate.update({
      where: { id: template.id },
      data: { bodyText, category, variableTags: usesTags ? converted.tags : Prisma.DbNull, status: "PENDING", rejectionReason: null },
    });
    revalidatePath(`/dashboard/businesses/${businessId}/templates`);
    return { ok: true, name: template.name };
  } catch (err) {
    console.error("resubmitMessageTemplate failed:", err instanceof Error ? err.message : err);
    return { ok: false, error: friendlyTemplateError(err instanceof Error ? err.message : "No se pudo reenviar la plantilla") };
  }
}

/** Re-checks a template's approval status with Meta — there's no status-update webhook wired up, so this is a manual refresh. */
/** Deletes a template here and in Meta, so it stops showing in difusiones and the reminder sweep. */
export async function deleteMessageTemplate(businessId: string, templateId: string): Promise<{ ok: true } | { ok: false; error: string }> {
  const session = await auth();
  if (!session?.user?.id) return { ok: false, error: "Inicia sesión de nuevo" };
  // Deleting is permanent in Meta (and the name stays reserved for weeks),
  // and difusiones/reminders may depend on it: owner or agency only.
  try {
    await requireBusinessOwnerOrAdmin(session.user.id, businessId);
  } catch {
    return { ok: false, error: "Solo el dueño del negocio o la agencia pueden eliminar plantillas" };
  }
  const [business, template] = await Promise.all([
    prisma.business.findUnique({ where: { id: businessId }, select: { wabaId: true, wabaAccessToken: true } }),
    prisma.messageTemplate.findFirst({ where: { id: templateId, businessId } }),
  ]);
  if (!template) return { ok: true };
  if (business?.wabaId && business.wabaAccessToken) {
    try {
      await deleteWhatsAppTemplate({
        wabaId: business.wabaId,
        accessToken: decryptSecret(business.wabaAccessToken),
        name: template.name,
        metaTemplateId: template.metaTemplateId,
      });
    } catch (err) {
      return { ok: false, error: `Meta no dejó eliminarla: ${err instanceof Error ? err.message.slice(0, 200) : "error"}` };
    }
  }
  await prisma.messageTemplate.deleteMany({ where: { id: templateId, businessId } });
  revalidatePath(`/dashboard/businesses/${businessId}/templates`);
  return { ok: true };
}

export async function refreshTemplateStatus(businessId: string, templateId: string): Promise<void> {
  const session = await auth();
  if (!session?.user?.id) throw new Error("Not authenticated");
  await requireBusinessMembership(session.user.id, businessId);

  const [business, template] = await Promise.all([
    prisma.business.findUniqueOrThrow({ where: { id: businessId } }),
    prisma.messageTemplate.findFirstOrThrow({ where: { id: templateId, businessId } }),
  ]);
  if (!business.wabaAccessToken || !business.wabaId) {
    throw new Error("Falta el WABA ID en las credenciales de WhatsApp de este negocio");
  }

  const result = await fetchWhatsAppTemplateStatus({
    wabaId: business.wabaId,
    accessToken: decryptSecret(business.wabaAccessToken),
    name: template.name,
  });
  if (!result) return;

  await prisma.messageTemplate.update({
    where: { id: templateId },
    data: {
      status: result.status === "APPROVED" ? "APPROVED" : result.status === "REJECTED" ? "REJECTED" : "PENDING",
      rejectionReason: result.rejectionReason,
    },
  });

  revalidatePath(`/dashboard/businesses/${businessId}/templates`);
}

export async function updateAgent(businessId: string, formData: FormData): Promise<void> {
  const session = await auth();
  if (!session?.user?.id) throw new Error("Not authenticated");
  await requireBusinessOwnerOrAdmin(session.user.id, businessId);

  const systemPrompt = String(formData.get("systemPrompt") ?? "").trim();
  const tone = String(formData.get("tone") ?? "cercano");
  const replyLength = String(formData.get("replyLength") ?? "breve");
  const industry = String(formData.get("industry") ?? "otro");

  if (!systemPrompt) throw new Error("systemPrompt is required");

  await prisma.$transaction([
    prisma.aIAgent.update({
      where: { businessId },
      data: { systemPrompt, tone, replyLength },
    }),
    prisma.business.update({
      where: { id: businessId },
      data: { industry },
    }),
  ]);

  revalidatePath(`/dashboard/businesses/${businessId}`);
}

export async function updateConversationStage(
  businessId: string,
  conversationId: string,
  stageId: string,
): Promise<void> {
  const session = await auth();
  if (!session?.user?.id) throw new Error("Not authenticated");
  await requireBusinessMembership(session.user.id, businessId);

  const stage = await prisma.pipelineStage.findFirst({ where: { id: stageId, businessId } });
  if (!stage) throw new Error("Invalid stage");

  const before = await prisma.conversation.findFirst({ where: { id: conversationId, businessId }, select: { stageId: true } });
  await prisma.conversation.update({
    where: { id: conversationId, businessId },
    data: { stageId },
  });
  // Only a real move starts a flow, not saving the same stage again.
  if (before && before.stageId !== stageId) {
    fireFlowEventInBackground({ businessId, conversationId, event: { type: "stage_changed", stageId } });
  }

  revalidatePath(`/dashboard/businesses/${businessId}`);
  revalidatePath(`/dashboard/businesses/${businessId}/conversations/${conversationId}`);
}

/**
 * Moves several contacts to one stage (of any funnel of the business) in a single step: the "Mover a…" of the list.
 * Same rules as moving one: the stage must belong to this business, and each real move starts its flows.
 */
export async function moveConversationsToStage(businessId: string, conversationIds: string[], stageId: string): Promise<{ moved: number }> {
  const session = await auth();
  if (!session?.user?.id) throw new Error("Not authenticated");
  await requireBusinessMembership(session.user.id, businessId);

  const ids = Array.from(new Set(conversationIds)).slice(0, 500);
  if (ids.length === 0) return { moved: 0 };
  const stage = await prisma.pipelineStage.findFirst({ where: { id: stageId, businessId } });
  if (!stage) throw new Error("Invalid stage");

  const before = await prisma.conversation.findMany({ where: { id: { in: ids }, businessId }, select: { id: true, stageId: true } });
  const toMove = before.filter((c) => c.stageId !== stageId);
  if (toMove.length > 0) {
    await prisma.conversation.updateMany({ where: { id: { in: toMove.map((c) => c.id) }, businessId }, data: { stageId } });
    for (const c of toMove) fireFlowEventInBackground({ businessId, conversationId: c.id, event: { type: "stage_changed", stageId } });
  }

  revalidatePath(`/dashboard/businesses/${businessId}`);
  return { moved: toMove.length };
}

/** The contacts the bulk actions below may touch: this business's, and at most this many at once. */
const BULK_LIMIT = 5000;

/**
 * "Pausar mensajes" / "Reanudar": nothing is sent to these contacts on its own while paused (no AI reply, broadcast,
 * flow or reminder, so no WhatsApp or AI cost). Their chats and data stay exactly as they are.
 */
export async function setConversationsMessagesPaused(businessId: string, conversationIds: string[], paused: boolean): Promise<{ changed: number }> {
  const session = await auth();
  if (!session?.user?.id) throw new Error("Not authenticated");
  await requireBusinessMembership(session.user.id, businessId);

  const ids = Array.from(new Set(conversationIds)).slice(0, BULK_LIMIT);
  if (ids.length === 0) return { changed: 0 };
  const result = paused
    ? await prisma.conversation.updateMany({ where: { id: { in: ids }, businessId, messagesPausedAt: null }, data: { messagesPausedAt: new Date() } })
    : await prisma.conversation.updateMany({ where: { id: { in: ids }, businessId, messagesPausedAt: { not: null } }, data: { messagesPausedAt: null } });
  if (paused) {
    // Whatever a flow still had waiting for these contacts (a follow-up in two days) is cancelled too.
    await prisma.automationRun.updateMany({
      where: { businessId, conversationId: { in: ids }, status: { in: ["WAITING_TIME", "WAITING_REPLY", "RUNNING"] } },
      data: { status: "STOPPED", lastError: "Los mensajes de este contacto se pausaron.", finishedAt: new Date() },
    });
  }
  revalidateCrmPages(businessId);
  return { changed: result.count };
}

/**
 * "Archivar" / "Restaurar": an archived contact leaves the CRM views and its messages are paused, but nothing is
 * deleted (chat, notes, sales and tags stay). Restoring brings it back; its messages stay paused until someone resumes them.
 */
export async function setConversationsArchived(businessId: string, conversationIds: string[], archived: boolean): Promise<{ changed: number }> {
  const session = await auth();
  if (!session?.user?.id) throw new Error("Not authenticated");
  await requireBusinessMembership(session.user.id, businessId);

  const ids = Array.from(new Set(conversationIds)).slice(0, BULK_LIMIT);
  if (ids.length === 0) return { changed: 0 };
  if (archived) {
    await setConversationsMessagesPaused(businessId, ids, true);
    const result = await prisma.conversation.updateMany({ where: { id: { in: ids }, businessId, archivedAt: null }, data: { archivedAt: new Date() } });
    revalidateCrmPages(businessId);
    return { changed: result.count };
  }
  const result = await prisma.conversation.updateMany({ where: { id: { in: ids }, businessId, archivedAt: { not: null } }, data: { archivedAt: null } });
  revalidateCrmPages(businessId);
  return { changed: result.count };
}

/** Updates the lead detail panel's freeform fields — each one is optional so a caller can patch just one. */
export async function updateConversationDetails(
  businessId: string,
  conversationId: string,
  data: {
    notes?: string | null;
    appointmentAt?: string | null; // ISO string, or null to clear
    appointmentNote?: string | null;
    tags?: string[];
  },
): Promise<void> {
  const session = await auth();
  if (!session?.user?.id) throw new Error("Not authenticated");
  await requireBusinessMembership(session.user.id, businessId);

  const previousTags = data.tags !== undefined ? ((await prisma.conversation.findFirst({ where: { id: conversationId, businessId }, select: { tags: true } }))?.tags ?? []) : [];
  const previousAppointment = data.appointmentAt ? (await prisma.conversation.findFirst({ where: { id: conversationId, businessId }, select: { appointmentAt: true } }))?.appointmentAt : null;
  await prisma.conversation.update({
    where: { id: conversationId, businessId },
    data: {
      ...(data.notes !== undefined && { notes: data.notes }),
      ...(data.appointmentAt !== undefined && {
        appointmentAt: data.appointmentAt ? new Date(data.appointmentAt) : null,
      }),
      ...(data.appointmentNote !== undefined && { appointmentNote: data.appointmentNote }),
      ...(data.tags !== undefined && { tags: data.tags }),
    },
  });
  // A tag the team just added, or an appointment just set, can start a flow.
  for (const tag of (data.tags ?? []).filter((t) => !previousTags.some((p) => p.toLowerCase() === t.toLowerCase())).slice(0, 5)) {
    fireFlowEventInBackground({ businessId, conversationId, event: { type: "tag_added", tag } });
  }
  if (data.appointmentAt && (!previousAppointment || previousAppointment.getTime() !== new Date(data.appointmentAt).getTime())) {
    fireFlowEventInBackground({ businessId, conversationId, event: { type: "appointment_booked" } });
  }

  revalidateCrmPages(businessId);
  revalidatePath(`/dashboard/businesses/${businessId}/conversations/${conversationId}`);
}

/** Name/email typed into the lead panel (or the mobile "Editar contacto" dialog). Empty string clears a field. */
export async function updateContactInfo(
  businessId: string,
  conversationId: string,
  data: { name?: string; email?: string },
): Promise<void> {
  const session = await auth();
  if (!session?.user?.id) throw new Error("Not authenticated");
  await requireBusinessMembership(session.user.id, businessId);

  const name = data.name?.trim().slice(0, 120);
  const email = data.email?.trim().toLowerCase().slice(0, 200);
  if (email && !isValidEmail(email)) throw new Error("El correo no es válido");

  await prisma.conversation.update({
    where: { id: conversationId, businessId },
    data: {
      ...(name !== undefined && { customerName: name || null }),
      ...(email !== undefined && { customerEmail: email || null }),
    },
  });

  revalidateCrmPages(businessId);
  revalidatePath(`/dashboard/businesses/${businessId}/conversations/${conversationId}`);
}

// Where a hand-added or imported contact lands when the caller doesn't pick
// a stage: the first stage of the business's default pipeline — the same
// place a brand-new inbound WhatsApp conversation lands (see lib/agent.ts).
async function resolveContactStage(businessId: string, stageId: string | null | undefined) {
  if (stageId) {
    const stage = await prisma.pipelineStage.findFirst({ where: { id: stageId, businessId }, select: { id: true } });
    if (!stage) throw new Error("Etapa inválida");
    return stage.id;
  }
  const first = await prisma.pipelineStage.findFirst({
    where: { businessId, pipeline: { isDefault: true } },
    orderBy: { position: "asc" },
    select: { id: true },
  });
  if (!first) throw new Error("Este negocio no tiene un embudo configurado");
  return first.id;
}

export type CreateContactResult = { ok: true; conversationId: string; existed: boolean } | { ok: false; error: string };

/**
 * "Agregar contacto" — creates a CRM contact with no messages yet, so the
 * business can message them (with a template, since there's no open 24h
 * window) or include them in a broadcast. A phone that already exists
 * returns that contact instead of creating a duplicate.
 */
export async function createContact(
  businessId: string,
  data: { phone: string; name?: string; email?: string; stageId?: string | null; countryCode?: string },
): Promise<CreateContactResult> {
  const session = await auth();
  if (!session?.user?.id) throw new Error("Not authenticated");
  await requireBusinessMembership(session.user.id, businessId);

  const phone = normalizePhone(data.phone, data.countryCode);
  if (!phone) return { ok: false, error: "El teléfono no es válido. Incluye el indicativo del país si no es de Colombia (ej. +52…)." };
  const name = data.name?.trim().slice(0, 120) || null;
  const email = data.email?.trim().toLowerCase().slice(0, 200) || null;
  if (email && !isValidEmail(email)) return { ok: false, error: "El correo no es válido" };

  const existing = await prisma.conversation.findUnique({
    where: { businessId_customerPhone: { businessId, customerPhone: phone } },
    select: { id: true },
  });
  if (existing) return { ok: true, conversationId: existing.id, existed: true };

  const contactUsage = await getContactUsage(businessId);
  if (remaining(contactUsage) <= 0) {
    return { ok: false, error: `Llegaste al máximo de ${contactUsage.limit?.toLocaleString("es-CO")} contactos de tu plan. Escríbenos para ampliarlo.` };
  }

  const stageId = await resolveContactStage(businessId, data.stageId);
  const created = await prisma.conversation.create({
    data: { businessId, customerPhone: phone, customerName: name, customerEmail: email, stageId },
    select: { id: true },
  });

  revalidateCrmPages(businessId);
  return { ok: true, conversationId: created.id, existed: false };
}

export type ImportContactsResult = {
  created: number;
  updated: number;
  skipped: { row: number; reason: string }[];
};

/**
 * CSV import (parsed in the browser, see ImportContactsDialog). New phones
 * are created in the chosen stage; a phone that already exists is enriched
 * without overwriting anything the business already has — empty name/email
 * get filled, tags are merged, notes are only set if there were none — and
 * it stays in whatever stage it's already in.
 */
export async function importContacts(
  businessId: string,
  rows: ImportContactRow[],
  // rowOffset: the dialog sends big files in chunks (server actions cap the
  // request body at 1MB), so row numbers in `skipped` stay file-relative.
  options: { stageId?: string | null; rowOffset?: number },
): Promise<ImportContactsResult> {
  const session = await auth();
  if (!session?.user?.id) throw new Error("Not authenticated");
  await requireBusinessMembership(session.user.id, businessId);
  if (rows.length > MAX_IMPORT_ROWS) throw new Error(`Máximo ${MAX_IMPORT_ROWS} contactos por archivo`);

  const stageId = await resolveContactStage(businessId, options.stageId);
  const skipped: ImportContactsResult["skipped"] = [];
  const byPhone = new Map<string, { name: string | null; email: string | null; tags: string[]; notes: string | null }>();

  rows.forEach((row, i) => {
    const rowNumber = (options.rowOffset ?? 0) + i + 2; // +1 for the header row, +1 for 1-based numbering
    // Only Colombian mobiles, and the +57 has to come in the file (see validateColombianMobile).
    const checked = validateColombianMobile(row.phone ?? "");
    if (!checked.ok) {
      skipped.push({ row: rowNumber, reason: row.phone?.trim() ? `${checked.reason}: ${row.phone.trim().slice(0, 30)}` : checked.reason });
      return;
    }
    const phone = checked.phone;
    let email = row.email?.trim().toLowerCase().slice(0, 200) || null;
    if (email && !isValidEmail(email)) {
      skipped.push({ row: rowNumber, reason: `Correo inválido (se importó sin correo): ${email.slice(0, 40)}` });
      email = null;
    }
    const tags = (row.tags ?? "")
      .split(/[;|]/)
      .map((t) => t.trim().slice(0, 40))
      .filter(Boolean);
    const prev = byPhone.get(phone);
    // Same phone twice in one file: merge instead of failing the row.
    byPhone.set(phone, {
      name: prev?.name || row.name?.trim().slice(0, 120) || null,
      email: prev?.email || email,
      tags: Array.from(new Set([...(prev?.tags ?? []), ...tags])),
      notes: prev?.notes || row.notes?.trim().slice(0, 2000) || null,
    });
  });

  const phones = Array.from(byPhone.keys());
  const existing = await prisma.conversation.findMany({
    where: { businessId, customerPhone: { in: phones } },
    select: { id: true, customerPhone: true, customerName: true, customerEmail: true, tags: true, notes: true },
  });
  const existingByPhone = new Map(existing.map((c) => [c.customerPhone, c]));

  const newPhones = phones.filter((p) => !existingByPhone.has(p));
  // Fair-use cap: past it, existing contacts still get enriched but no new
  // ones are added.
  const contactUsage = await getContactUsage(businessId);
  const room = remaining(contactUsage);
  if (newPhones.length > room) {
    skipped.push({
      row: 0,
      reason: `${(newPhones.length - room).toLocaleString("es-CO")} contactos nuevos no se agregaron: tu plan permite hasta ${contactUsage.limit?.toLocaleString("es-CO")} contactos. Escríbenos para ampliarlo.`,
    });
  }
  const toCreate = newPhones.slice(0, Number.isFinite(room) ? room : undefined).map((p) => {
    const c = byPhone.get(p)!;
    return { businessId, customerPhone: p, customerName: c.name, customerEmail: c.email, tags: c.tags, notes: c.notes, stageId };
  });
  const { count: created } = await prisma.conversation.createMany({ data: toCreate, skipDuplicates: true });

  const updates = existing
    .map((c) => {
      const incoming = byPhone.get(c.customerPhone)!;
      const mergedTags = Array.from(new Set([...c.tags, ...incoming.tags]));
      const data = {
        ...(!c.customerName && incoming.name && { customerName: incoming.name }),
        ...(!c.customerEmail && incoming.email && { customerEmail: incoming.email }),
        ...(mergedTags.length !== c.tags.length && { tags: mergedTags }),
        ...(!c.notes && incoming.notes && { notes: incoming.notes }),
      };
      return Object.keys(data).length > 0 ? prisma.conversation.update({ where: { id: c.id }, data }) : null;
    })
    .filter((u) => u !== null);
  for (let i = 0; i < updates.length; i += 100) {
    await prisma.$transaction(updates.slice(i, i + 100));
  }

  revalidateCrmPages(businessId);
  return { created, updated: updates.length, skipped };
}

/** "Revisar conexión" in the Estado de WhatsApp panel — owners/admins only. */
export async function checkWhatsAppConnection(businessId: string): Promise<WhatsAppHealth> {
  const session = await auth();
  if (!session?.user?.id) throw new Error("Not authenticated");
  await requireBusinessOwnerOrAdmin(session.user.id, businessId);
  const health = await runWhatsAppHealthCheck(businessId);
  if (!health) throw new Error("Negocio no encontrado");
  revalidatePath(`/dashboard/businesses/${businessId}`);
  return health;
}

/** "Reconectar recepción": re-subscribes our Meta app to the number's WhatsApp Business Account, then re-checks. */
export async function reconnectWhatsAppWebhook(businessId: string): Promise<{ ok: boolean; error?: string; health?: WhatsAppHealth }> {
  const session = await auth();
  if (!session?.user?.id) throw new Error("Not authenticated");
  await requireBusinessOwnerOrAdmin(session.user.id, businessId);
  const business = await prisma.business.findUnique({
    where: { id: businessId },
    select: { id: true, wabaPhoneNumberId: true, wabaAccessToken: true, wabaId: true, webhookError: true, webhookErrorAt: true },
  });
  if (!business) throw new Error("Negocio no encontrado");
  const result = await resubscribeWhatsAppWebhook(business);
  if (!result.ok) return { ok: false, error: result.error };
  const health = (await runWhatsAppHealthCheck(businessId)) ?? undefined;
  revalidatePath(`/dashboard/businesses/${businessId}`);
  return { ok: true, health };
}

/** "↻ Reintentar respuesta" on a chat where the AI reply failed. */
export async function retryConversationReply(
  businessId: string,
  conversationId: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const session = await auth();
  if (!session?.user?.id) throw new Error("Not authenticated");
  await requireBusinessMembership(session.user.id, businessId);
  const conversation = await prisma.conversation.findFirst({ where: { id: conversationId, businessId }, select: { id: true } });
  if (!conversation) return { ok: false, error: "Conversación no encontrada" };
  const result = await retryConversationNow(conversationId);
  revalidateCrmPages(businessId);
  revalidatePath(`/dashboard/businesses/${businessId}/conversations/${conversationId}`);
  return result;
}

export type BroadcastResult = { totalRecipients: number; sentCount: number; failedCount: number; scheduledAt?: string } | { error: string };

/** This month's mass-message usage for the broadcast dialog's counter. */
export async function getBroadcastUsageForDialog(businessId: string): Promise<{ used: number; limit: number | null }> {
  const session = await auth();
  if (!session?.user?.id) throw new Error("Not authenticated");
  await requireBusinessMembership(session.user.id, businessId);
  const { used, limit } = await getBroadcastUsage(businessId);
  return { used, limit };
}

/**
 * Sends an approved WhatsApp template to the contacts of a whole business, of one funnel (embudo), of one stage, or
 * of a filtered selection — right now, or programmed for later (`scheduledAt`; the scheduled job sends it, see
 * lib/broadcastRunner.ts). Only approved templates: a free-form message would reach just those who wrote in the last
 * 24 h. A contact whose send fails does not stop the batch; it shows up in `failedCount`.
 */
export async function sendBroadcast(businessId: string, formData: FormData): Promise<BroadcastResult> {
  const session = await auth();
  if (!session?.user?.id) throw new Error("Not authenticated");
  await requireBusinessMembership(session.user.id, businessId);
  await requireActiveAccount(session.user.id, businessId);

  const templateId = String(formData.get("templateId") ?? "").trim();
  if (!templateId) return { error: "Elige una plantilla aprobada por Meta." };
  const stageIdRaw = String(formData.get("stageId") ?? "");
  const pipelineIdRaw = String(formData.get("pipelineId") ?? "");
  let stageId = stageIdRaw && stageIdRaw !== "all" ? stageIdRaw : null;
  let pipelineId = pipelineIdRaw && pipelineIdRaw !== "all" ? pipelineIdRaw : null;

  // When to go out: now, or a moment from 1 minute to 60 days ahead.
  let scheduledAt: Date | null = null;
  const scheduledRaw = String(formData.get("scheduledAt") ?? "").trim();
  if (scheduledRaw) {
    scheduledAt = new Date(scheduledRaw);
    if (Number.isNaN(scheduledAt.getTime())) return { error: "La fecha del envío no es válida." };
    if (scheduledAt.getTime() < Date.now() + 60_000) return { error: "Programa el envío para dentro de al menos 1 minuto." };
    if (scheduledAt.getTime() > Date.now() + 60 * 24 * 60 * 60 * 1000) return { error: "Se puede programar hasta con 60 días de anticipación." };
  }

  const business = await prisma.business.findUniqueOrThrow({ where: { id: businessId } });
  if (!business.wabaAccessToken || !business.wabaPhoneNumberId) {
    return { error: "Conecta el WhatsApp del negocio para enviar difusiones." };
  }
  const template = await prisma.messageTemplate.findFirst({ where: { id: templateId, businessId, status: "APPROVED" } });
  if (!template) return { error: "Plantilla no encontrada o todavía no está aprobada." };

  // A stage or funnel must belong to this business (and a stage fixes its funnel).
  if (stageId) {
    const stage = await prisma.pipelineStage.findFirst({ where: { id: stageId, businessId }, select: { pipelineId: true } });
    if (!stage) return { error: "La etapa elegida no existe." };
    pipelineId = null;
  } else if (pipelineId) {
    const pipeline = await prisma.pipeline.findFirst({ where: { id: pipelineId, businessId }, select: { id: true } });
    if (!pipeline) return { error: "El embudo elegido no existe." };
  }
  stageId = stageId ?? null;

  // A filtered selection from the CRM (search + filters) arrives as an explicit id list; it is re-scoped to this
  // business by the query itself, so a tampered list can't reach anyone else's contacts.
  let selectedIds: string[] | null = null;
  const idsRaw = String(formData.get("conversationIds") ?? "").trim();
  if (idsRaw) {
    const parsed: unknown = JSON.parse(idsRaw);
    if (!Array.isArray(parsed) || parsed.some((v) => typeof v !== "string")) throw new Error("Selección inválida");
    if (parsed.length === 0) throw new Error("No hay contactos en el filtro");
    if (parsed.length > 5000) throw new Error("Máximo 5.000 contactos por difusión");
    selectedIds = parsed as string[];
  }
  const params: BroadcastParams = { templateId, stageId: selectedIds ? null : stageId, pipelineId: selectedIds ? null : pipelineId, conversationIds: selectedIds };

  const total = await prisma.conversation.count({ where: recipientsWhere(businessId, params) });
  if (total === 0) return { error: "No hay contactos para esta difusión." };

  const broadcastUsage = await getBroadcastUsage(businessId);
  const left = remaining(broadcastUsage);
  if (total > left) {
    const limit = broadcastUsage.limit?.toLocaleString("es-CO");
    return {
      error:
        left <= 0
          ? `Ya usaste los ${limit} envíos masivos de este mes. Se renuevan el día 1; si necesitas más, escríbenos.`
          : `Esta difusión va a ${total.toLocaleString("es-CO")} contactos y te quedan ${left.toLocaleString("es-CO")} envíos este mes (de ${limit}). Filtra un grupo más pequeño o escríbenos para ampliarlo.`,
    };
  }

  let audienceLabel: string | null = null;
  if (selectedIds) audienceLabel = String(formData.get("audienceLabel") ?? "").trim().slice(0, 200) || "Selección filtrada";
  else if (pipelineId) audienceLabel = (await prisma.pipeline.findUnique({ where: { id: pipelineId }, select: { name: true } }))?.name ?? null;

  const broadcast = await prisma.broadcast.create({
    data: {
      businessId,
      stageId: params.stageId,
      audienceLabel,
      message: template.bodyText,
      createdByUserId: session.user.id,
      totalRecipients: total,
      status: scheduledAt ? "SCHEDULED" : "SENDING",
      scheduledAt,
      scheduleParams: params,
    },
  });

  if (scheduledAt) {
    revalidateCrmPages(businessId);
    return { totalRecipients: total, sentCount: 0, failedCount: 0, scheduledAt: scheduledAt.toISOString() };
  }

  const outcome = await runBroadcast(broadcast.id);
  revalidateCrmPages(businessId);
  if (outcome.error) return { error: outcome.error };
  return { totalRecipients: outcome.totalRecipients, sentCount: outcome.sentCount, failedCount: outcome.failedCount };
}

/** Cancels a broadcast that is still waiting for its time (once it started going out it can't be stopped). */
export async function cancelScheduledBroadcast(businessId: string, broadcastId: string): Promise<{ ok: boolean }> {
  const session = await auth();
  if (!session?.user?.id) throw new Error("Not authenticated");
  await requireBusinessMembership(session.user.id, businessId);
  const removed = await prisma.broadcast.deleteMany({ where: { id: broadcastId, businessId, status: "SCHEDULED" } });
  revalidateCrmPages(businessId);
  return { ok: removed.count === 1 };
}

// A business's own funnels (see the Pipeline model) — e.g. one per
// salesperson, all sharing the same WhatsApp number but each with their own
// board of leads. Every business keeps its original one, and can add more
// from here.
export async function createPipeline(businessId: string, formData: FormData): Promise<{ id: string }> {
  const session = await auth();
  if (!session?.user?.id) throw new Error("Not authenticated");
  await requireBusinessMembership(session.user.id, businessId);

  const name = String(formData.get("name") ?? "").trim();
  if (!name) throw new Error("Ponle un nombre al embudo");

  const last = await prisma.pipeline.findFirst({ where: { businessId }, orderBy: { position: "desc" } });

  const pipeline = await prisma.pipeline.create({
    data: {
      businessId,
      name,
      position: (last?.position ?? -1) + 1,
      stages: {
        create: DEFAULT_PIPELINE_STAGE_NAMES.map((stageName, position) => ({
          businessId,
          name: stageName,
          position,
        })),
      },
    },
  });

  revalidateCrmPages(businessId);
  return { id: pipeline.id };
}

export async function renamePipeline(businessId: string, pipelineId: string, name: string): Promise<void> {
  const session = await auth();
  if (!session?.user?.id) throw new Error("Not authenticated");
  await requireBusinessMembership(session.user.id, businessId);

  const trimmed = name.trim();
  if (!trimmed) throw new Error("name is required");

  await prisma.pipeline.update({ where: { id: pipelineId, businessId }, data: { name: trimmed } });

  revalidateCrmPages(businessId);
}

export async function deletePipeline(businessId: string, pipelineId: string): Promise<void> {
  const session = await auth();
  if (!session?.user?.id) throw new Error("Not authenticated");
  await requireBusinessMembership(session.user.id, businessId);

  const pipelines = await prisma.pipeline.findMany({ where: { businessId }, orderBy: { position: "asc" } });
  if (pipelines.length <= 1) throw new Error("Debe quedar al menos un embudo");

  const toDelete = pipelines.find((p) => p.id === pipelineId);
  if (!toDelete) throw new Error("Invalid pipeline");

  // Never delete the default pipeline — it's where every new inbound
  // WhatsApp conversation lands (see lib/agent.ts) before a team member
  // claims it into their own funnel.
  if (toDelete.isDefault) throw new Error("No puedes borrar el embudo principal");

  const fallback = pipelines.find((p) => p.isDefault) ?? pipelines.find((p) => p.id !== pipelineId)!;
  const fallbackFirstStage = await prisma.pipelineStage.findFirstOrThrow({
    where: { pipelineId: fallback.id },
    orderBy: { position: "asc" },
  });

  await prisma.$transaction([
    // Conversations sitting anywhere in the deleted embudo move to the
    // fallback embudo's first stage instead of being blocked or orphaned.
    prisma.conversation.updateMany({
      where: { businessId, stage: { pipelineId } },
      data: { stageId: fallbackFirstStage.id },
    }),
    prisma.pipeline.delete({ where: { id: pipelineId } }),
  ]);

  revalidateCrmPages(businessId);
}

export async function addPipelineStage(businessId: string, pipelineId: string, formData: FormData): Promise<void> {
  const session = await auth();
  if (!session?.user?.id) throw new Error("Not authenticated");
  await requireBusinessMembership(session.user.id, businessId);

  const name = String(formData.get("name") ?? "").trim();
  if (!name) throw new Error("name is required");
  // The pipeline id comes from the browser: it must be one of this business's.
  const pipeline = await prisma.pipeline.findFirst({ where: { id: pipelineId, businessId }, select: { id: true } });
  if (!pipeline) throw new Error("Invalid pipeline");

  const last = await prisma.pipelineStage.findFirst({
    where: { pipelineId },
    orderBy: { position: "desc" },
  });

  await prisma.pipelineStage.create({
    data: { businessId, pipelineId, name, position: (last?.position ?? -1) + 1 },
  });

  revalidateCrmPages(businessId);
}

export async function renamePipelineStage(
  businessId: string,
  stageId: string,
  name: string,
): Promise<void> {
  const session = await auth();
  if (!session?.user?.id) throw new Error("Not authenticated");
  await requireBusinessMembership(session.user.id, businessId);

  const trimmed = name.trim();
  if (!trimmed) throw new Error("name is required");

  await prisma.pipelineStage.update({
    where: { id: stageId, businessId },
    data: { name: trimmed },
  });

  revalidateCrmPages(businessId);
}

export async function deletePipelineStage(businessId: string, pipelineId: string, stageId: string): Promise<void> {
  const session = await auth();
  if (!session?.user?.id) throw new Error("Not authenticated");
  await requireBusinessMembership(session.user.id, businessId);

  const stages = await prisma.pipelineStage.findMany({
    where: { pipelineId, businessId },
    orderBy: { position: "asc" },
  });

  if (stages.length <= 1) {
    throw new Error("Un embudo debe conservar al menos una etapa");
  }

  const toDelete = stages.find((s) => s.id === stageId);
  if (!toDelete) throw new Error("Invalid stage");

  // Conversations sitting in the deleted stage move to the first remaining
  // one in the same embudo instead of being blocked or silently orphaned.
  const fallback = stages.find((s) => s.id !== stageId)!;

  await prisma.$transaction([
    prisma.conversation.updateMany({
      where: { businessId, stageId },
      data: { stageId: fallback.id },
    }),
    prisma.pipelineStage.delete({ where: { id: stageId, businessId } }),
  ]);

  revalidateCrmPages(businessId);
}

export async function movePipelineStage(
  businessId: string,
  pipelineId: string,
  stageId: string,
  direction: "left" | "right",
): Promise<void> {
  const session = await auth();
  if (!session?.user?.id) throw new Error("Not authenticated");
  await requireBusinessMembership(session.user.id, businessId);

  const stages = await prisma.pipelineStage.findMany({
    where: { pipelineId, businessId },
    orderBy: { position: "asc" },
  });

  const index = stages.findIndex((s) => s.id === stageId);
  const swapWith = direction === "left" ? index - 1 : index + 1;
  if (index === -1 || swapWith < 0 || swapWith >= stages.length) return;

  const a = stages[index];
  const b = stages[swapWith];

  await prisma.$transaction([
    // Bump `a` out of the way first so the (pipelineId, position) unique
    // constraint doesn't collide with `b` while swapping.
    prisma.pipelineStage.update({ where: { id: a.id }, data: { position: -1 } }),
    prisma.pipelineStage.update({ where: { id: b.id }, data: { position: a.position } }),
    prisma.pipelineStage.update({ where: { id: a.id }, data: { position: b.position } }),
  ]);

  revalidateCrmPages(businessId);
}

export async function toggleAgentEnabled(businessId: string, enabled: boolean): Promise<void> {
  const session = await auth();
  if (!session?.user?.id) throw new Error("Not authenticated");
  await requireBusinessOwnerOrAdmin(session.user.id, businessId);

  await prisma.aIAgent.update({ where: { businessId }, data: { enabled } });

  revalidatePath(`/dashboard/businesses/${businessId}`);
}

export async function toggleConversationAiPaused(
  businessId: string,
  conversationId: string,
  aiPaused: boolean,
): Promise<void> {
  const session = await auth();
  if (!session?.user?.id) throw new Error("Not authenticated");
  await requireBusinessMembership(session.user.id, businessId);

  await prisma.conversation.update({
    where: { id: conversationId, businessId },
    // Deciding who answers this chat also settles the "needs a person" flag.
    data: { aiPaused, needsHumanAt: null },
  });

  // Handing the chat back to the AI: if the customer wrote while a person had it, the AI answers that message now.
  if (!aiPaused) {
    const answer = () =>
      answerPendingAfterResume(conversationId).catch((err) => {
        console.error("[ai-resume] pending reply failed:", err instanceof Error ? err.message : err);
      });
    try {
      after(answer);
    } catch {
      void answer();
    }
  }

  revalidatePath(`/dashboard/businesses/${businessId}`);
  revalidatePath(`/dashboard/businesses/${businessId}/conversations/${conversationId}`);
}

/** Turns the AI agent on or off for a whole funnel (the switch in the CRM toolbar). */
export async function setPipelineAiEnabled(businessId: string, pipelineId: string, enabled: boolean): Promise<void> {
  const session = await auth();
  if (!session?.user?.id) throw new Error("Not authenticated");
  await requireBusinessMembership(session.user.id, businessId);
  await prisma.pipeline.updateMany({ where: { id: pipelineId, businessId }, data: { aiEnabled: enabled } });
  revalidateCrmPages(businessId);
}

/** "Ya lo revisé": clears the needs-a-person flag without sending anything. */
export async function dismissNeedsHuman(businessId: string, conversationId: string): Promise<void> {
  const session = await auth();
  if (!session?.user?.id) throw new Error("Not authenticated");
  await requireBusinessMembership(session.user.id, businessId);
  await prisma.conversation.updateMany({ where: { id: conversationId, businessId }, data: { needsHumanAt: null } });
  revalidateCrmPages(businessId);
  revalidatePath(`/dashboard/businesses/${businessId}/conversations/${conversationId}`);
}

async function sendManualMessageImpl(
  businessId: string,
  conversationId: string,
  formData: FormData,
): Promise<void> {
  const session = await auth();
  if (!session?.user?.id) throw new Error("Not authenticated");
  await requireBusinessMembership(session.user.id, businessId);

  const text = String(formData.get("text") ?? "").trim();
  // Two ways a file arrives: `fileUrl` — the composer already uploaded it
  // straight from the browser to Blob (the only way past the ~4MB request
  // body cap, up to WhatsApp's 16–20MB) — or `file`, the original in-body
  // upload, kept as the fallback for small files if the direct upload fails.
  const fileUrl = String(formData.get("fileUrl") ?? "").trim();
  const fileEntry = formData.get("file");
  const file = !fileUrl && fileEntry instanceof File && fileEntry.size > 0 ? fileEntry : null;
  if (!text && !file && !fileUrl) throw new Error("text or file is required");

  const [business, conversation] = await Promise.all([
    prisma.business.findUniqueOrThrow({ where: { id: businessId } }),
    prisma.conversation.findFirstOrThrow({ where: { id: conversationId, businessId } }),
  ]);

  if (!business.wabaAccessToken || !business.wabaPhoneNumberId) {
    throw new Error("This business has no WhatsApp credentials configured");
  }

  const accessToken = decryptSecret(business.wabaAccessToken);
  const phoneNumberId = business.wabaPhoneNumberId;
  const to = conversation.customerPhone;

  // "Reply to this message": only a message of this same conversation can be quoted.
  const quotedId = String(formData.get("replyTo") ?? "").trim();
  const replyTo = quotedId
    ? (await prisma.message.findFirst({ where: { conversationId, whatsappMsgId: quotedId }, select: { whatsappMsgId: true } }))?.whatsappMsgId ?? undefined
    : undefined;

  if (file || fileUrl) {
    let mediaType: MediaType;
    let bytes: Buffer | null = null;
    let filename: string;
    let contentType: string;
    let url: string | null = null;
    let size: number;

    if (fileUrl) {
      const uploaded = await verifyChatUpload({ url: fileUrl, businessId });
      mediaType = uploaded.mediaType;
      contentType = uploaded.contentType;
      size = uploaded.size;
      url = uploaded.url;
      const givenName = String(formData.get("fileName") ?? "").trim().slice(0, 120);
      filename = givenName || uploaded.pathname.split("/").pop() || "archivo";
    } else {
      const picked = file!;
      const resolved = resolveMediaType(picked.type);
      if (!resolved) throw new Error("Tipo de archivo no soportado");
      if (picked.size > MAX_ATTACHMENT_BYTES[resolved]) {
        throw new Error(`El archivo supera el máximo permitido (${maxMbFor(resolved)} MB)`);
      }
      mediaType = resolved;
      bytes = Buffer.from(await picked.arrayBuffer());
      filename = picked.name;
      contentType = picked.type;
      size = bytes.byteLength;
    }

    // WhatsApp only accepts/plays voice notes in Ogg/Opus — a browser
    // recording (see the mic button in ManualMessageForm) comes out as
    // WebM/Opus, which Meta silently rejects, so it's normalized here
    // before upload. Covers any other audio format someone attaches too.
    if (mediaType === "audio" && contentType !== "audio/ogg; codecs=opus") {
      const directUploadUrl = url;
      if (!bytes) {
        const res = await fetch(directUploadUrl!);
        if (!res.ok) throw new Error("No se pudo leer el audio subido, intenta de nuevo");
        bytes = Buffer.from(await res.arrayBuffer());
      }
      bytes = await convertToOggOpus(bytes);
      filename = filename.replace(/\.[^.]+$/, "") + ".ogg";
      // Meta reads the Content-Type Meta's crawler fetches from our blob URL
      // to decide the media's format — plain "audio/ogg" (no codecs param)
      // is accepted at send time but then fails to play on the recipient's
      // phone ("this audio is no longer available"). The codecs parameter
      // is required, not optional, for WhatsApp to treat it as real Opus.
      contentType = "audio/ogg; codecs=opus";
      url = null;
      size = bytes.byteLength;
      // The unconverted original is never shown or sent anywhere.
      if (directUploadUrl) after(() => deleteAttachment(directUploadUrl));
    }

    if (!url) {
      url = (await uploadAttachment({ bytes: bytes!, filename, contentType })).url;
    }

    // Meta doesn't support a caption on audio messages — if there's text
    // alongside a voice note, it goes out as its own follow-up message.
    const supportsCaption = mediaType !== "audio";
    const { messageId } = await sendWhatsAppMediaMessage({
      phoneNumberId,
      accessToken,
      to,
      type: mediaType,
      link: url,
      caption: supportsCaption && text ? text : undefined,
      filename: mediaType === "document" ? filename : undefined,
      replyTo,
    });

    await prisma.message.create({
      data: {
        conversationId,
        role: "AGENT",
        content: supportsCaption ? text : "",
        whatsappMsgId: messageId,
        replyToWhatsappId: replyTo ?? null,
        sentByHuman: true,
        mediaUrl: url,
        mediaType,
        mediaMimeType: contentType,
        mediaFilename: filename,
        mediaSizeBytes: size,
      },
    });

    if (!supportsCaption && text) {
      const { messageId: textMessageId } = await sendWhatsAppTextMessage({ phoneNumberId, accessToken, to, text });
      await prisma.message.create({
        data: { conversationId, role: "AGENT", content: text, whatsappMsgId: textMessageId, sentByHuman: true },
      });
    }
  } else {
    const { messageId } = await sendWhatsAppTextMessage({ phoneNumberId, accessToken, to, text, replyTo });
    await prisma.message.create({
      data: { conversationId, role: "AGENT", content: text, whatsappMsgId: messageId, replyToWhatsappId: replyTo ?? null, sentByHuman: true },
    });
  }
  // Someone on the team answered: the chat no longer waits for a person.
  await prisma.conversation.updateMany({ where: { id: conversationId, needsHumanAt: { not: null } }, data: { needsHumanAt: null } });

  revalidatePath(`/dashboard/businesses/${businessId}/conversations/${conversationId}`);
  // This composer is also embedded in the CRM's WhatsApp-Web-style split
  // view (/conversaciones?conv=...), a different route — without revalidating it
  // too, a message sent from there goes out fine but never appears on
  // screen until a manual reload, looking exactly like a silent failure.
  revalidateCrmPages(businessId);
}

/**
 * Sends an approved template message inside one specific conversation — the
 * only way to reach a customer once Meta's 24h free-form window has closed
 * (see ManualMessageForm's error copy). Same idea as a Kommo-style "activar
 * conversación": available from any chat, not just closed ones, since a
 * business owner may want to kick off a fresh topic with a pre-approved
 * opener even while the window is still open.
 */
async function sendTemplateMessageImpl(
  businessId: string,
  conversationId: string,
  formData: FormData,
): Promise<void> {
  const session = await auth();
  if (!session?.user?.id) throw new Error("Not authenticated");
  await requireBusinessMembership(session.user.id, businessId);

  const templateId = String(formData.get("templateId") ?? "").trim();
  if (!templateId) throw new Error("Selecciona una plantilla");

  const [business, conversation, template] = await Promise.all([
    prisma.business.findUniqueOrThrow({ where: { id: businessId } }),
    prisma.conversation.findFirstOrThrow({ where: { id: conversationId, businessId } }),
    prisma.messageTemplate.findFirst({ where: { id: templateId, businessId, status: "APPROVED" } }),
  ]);
  if (!template) throw new Error("Plantilla no encontrada o todavía no está aprobada");

  if (!business.wabaAccessToken || !business.wabaPhoneNumberId) {
    throw new Error("This business has no WhatsApp credentials configured");
  }
  const accessToken = decryptSecret(business.wabaAccessToken);
  const phoneNumberId = business.wabaPhoneNumberId;

  const filled = templateBodyParams(template, {
    name: conversation.customerName,
    appointmentAt: conversation.appointmentAt,
    agendaUrl: await agendaUrlForBusiness(businessId),
    businessName: business.name,
  });
  if (!filled.ok) throw new Error(filled.error);

  const { messageId } = await sendWhatsAppTemplateMessage({
    phoneNumberId,
    accessToken,
    to: conversation.customerPhone,
    templateName: template.name,
    language: template.language,
    headerImageUrl: template.headerImageUrl ?? undefined,
    bodyParams: filled.params,
  });

  await prisma.message.create({
    data: {
      conversationId,
      role: "AGENT",
      content: filled.filledBody,
      whatsappMsgId: messageId,
      sentByHuman: true,
    },
  });
  await prisma.conversation.updateMany({ where: { id: conversationId, needsHumanAt: { not: null } }, data: { needsHumanAt: null } });

  revalidatePath(`/dashboard/businesses/${businessId}/conversations/${conversationId}`);
  revalidateCrmPages(businessId);
}

export type SendResult = { ok: true } | { ok: false; error: string };

/**
 * In production Next masks anything a Server Action throws, so the composer
 * only saw "Minified React error #441". Sending therefore RETURNS the reason
 * instead of throwing it, worded for the person using the chat.
 */
function sendFailureMessage(err: unknown): string {
  if (err instanceof WhatsAppApiError) {
    const detail = err.message ? ` (${err.message})` : "";
    if (err.code === 100) {
      return `WhatsApp rechazó los datos del mensaje${detail}. Revisa que la plantilla esté aprobada con ese idioma y que su imagen o botones estén completos. Si te lo envías a ti mismo, usa un número distinto al de WhatsApp de la empresa.`;
    }
    if (err.kind === "RECIPIENT") {
      return `${describeWhatsAppErrorKind(err.kind)}${detail}. Si es tu propio número, recuerda que no puedes escribirle al número de WhatsApp de la empresa.`;
    }
    return `${describeWhatsAppErrorKind(err.kind)}${detail}`;
  }
  if (err instanceof Error) {
    if (err.message === "This business has no WhatsApp credentials configured") {
      return "Este negocio no tiene WhatsApp conectado todavía";
    }
    if (err.message === "text or file is required") return "Escribe un mensaje o adjunta un archivo";
    // Database errors carry query internals: never show those.
    if (!err.name.startsWith("Prisma") && err.message.length <= 300) return err.message;
  }
  return "No se pudo enviar el mensaje. Intenta de nuevo.";
}

export async function sendManualMessage(
  businessId: string,
  conversationId: string,
  formData: FormData,
): Promise<SendResult> {
  try {
    await sendManualMessageImpl(businessId, conversationId, formData);
    return { ok: true };
  } catch (err) {
    console.error("[sendManualMessage] failed:", err instanceof Error ? err.name : "unknown");
    return { ok: false, error: sendFailureMessage(err) };
  }
}

export async function sendTemplateMessage(
  businessId: string,
  conversationId: string,
  formData: FormData,
): Promise<SendResult> {
  try {
    await sendTemplateMessageImpl(businessId, conversationId, formData);
    return { ok: true };
  } catch (err) {
    console.error("[sendTemplateMessage] failed:", err instanceof Error ? err.name : "unknown");
    return { ok: false, error: sendFailureMessage(err) };
  }
}

export type SalesDiagnosisResult =
  | { status: "insufficient_data" }
  | { status: "ok"; diagnosis: SalesDiagnosis; generatedAt: string }
  | { status: "error"; message: string };

export async function generateSalesDiagnosis(businessId: string): Promise<SalesDiagnosisResult> {
  const session = await auth();
  if (!session?.user?.id) throw new Error("Not authenticated");
  await requireBusinessMembership(session.user.id, businessId);
  await requireActiveAccount(session.user.id, businessId);

  let result;
  try {
    result = await withAiUsage(businessId, "DIAGNOSIS", () => runSalesDiagnosis(businessId));
  } catch {
    // Claude/API failures land here — surfaced as a plain message in the UI
    // rather than crashing the whole analytics page.
    return { status: "error", message: "No se pudo generar el diagnóstico. Intenta de nuevo en un momento." };
  }

  if (result.status === "insufficient_data") {
    return { status: "insufficient_data" };
  }

  const generatedAt = new Date();
  await prisma.aIAgent.update({
    where: { businessId },
    data: { diagnosisReport: result.diagnosis, diagnosisGeneratedAt: generatedAt },
  });

  revalidatePath(`/dashboard/businesses/${businessId}/analytics`);
  return { status: "ok", diagnosis: result.diagnosis, generatedAt: generatedAt.toISOString() };
}

// Plan tier is a billing decision, assigned by the agency after a sales call
// — the client (Role.OWNER) can see their usage against it but never change
// it themselves, so this checks the membership role directly rather than
// just requireBusinessMembership.
export async function updateBusinessPlan(businessId: string, planTier: PlanTier): Promise<void> {
  const session = await auth();
  if (!session?.user?.id) throw new Error("Not authenticated");

  const membership = await prisma.membership.findUnique({
    where: { userId_businessId: { userId: session.user.id, businessId } },
  });
  if (!membership || membership.role !== "ADMIN") {
    throw new Error("Only the agency can change a business's plan");
  }
  if (!PLAN_TIERS.includes(planTier)) {
    throw new Error("Invalid plan tier");
  }

  await prisma.business.update({ where: { id: businessId }, data: { planTier } });
  revalidatePath(`/dashboard/businesses/${businessId}`);
  revalidatePath("/dashboard", "layout");
}

/**
 * The agency records the current paid-period window manually (no billing
 * integration) whenever they confirm a Hotmart payment — shown on
 * /dashboard/clients so they can see at a glance who's active, who's about
 * to renew, and who's overdue. Either date can be cleared by passing null.
 */
export async function updateBusinessSubscription(
  businessId: string,
  dates: { startedAt: string | null; endsAt: string | null },
): Promise<void> {
  const session = await auth();
  if (!session?.user?.id) throw new Error("Not authenticated");

  const membership = await prisma.membership.findUnique({
    where: { userId_businessId: { userId: session.user.id, businessId } },
  });
  if (!membership || membership.role !== "ADMIN") {
    throw new Error("Only the agency can update a business's subscription dates");
  }

  await prisma.business.update({
    where: { id: businessId },
    data: {
      subscriptionStartedAt: dates.startedAt ? new Date(dates.startedAt) : null,
      subscriptionEndsAt: dates.endsAt ? new Date(dates.endsAt) : null,
    },
  });
  // Giving a sign-up a paid period by hand also lets them past /activar.
  if (dates.endsAt && new Date(dates.endsAt) > new Date()) {
    await prisma.user.updateMany({
      where: { activationRequired: true, memberships: { some: { businessId, role: "OWNER" } } },
      data: { activationRequired: false },
    });
  }
  revalidatePath("/dashboard/clients");
}

export async function updateBusinessName(businessId: string, name: string): Promise<void> {
  const session = await auth();
  if (!session?.user?.id) throw new Error("Not authenticated");
  // The client (OWNER) or the agency (ADMIN) can rename their own business —
  // same floor as the other business-settings actions (see
  // requireBusinessOwnerOrAdmin). MEMBER (an invited salesperson) cannot.
  await requireBusinessOwnerOrAdmin(session.user.id, businessId);

  const trimmed = name.trim();
  if (!trimmed) throw new Error("El nombre no puede estar vacío");

  await prisma.business.update({ where: { id: businessId }, data: { name: trimmed } });
  revalidatePath(`/dashboard/businesses/${businessId}`);
  revalidatePath("/dashboard", "layout");
}

/**
 * Permanently deletes a business — its agent, conversations, messages and
 * CRM stages cascade with it (see the onDelete: Cascade relations in
 * schema.prisma). Either the client (OWNER) or the agency (ADMIN) on this
 * specific business can do it: this is what lets a client free up a line
 * on their plan by dropping one agent before creating another (see
 * getAccountLineStatus in lib/lineLimits.ts).
 */
export async function deleteBusiness(businessId: string): Promise<void> {
  const session = await auth();
  if (!session?.user?.id) throw new Error("Not authenticated");

  await requireBusinessOwnerOrAdmin(session.user.id, businessId);

  const owners = await prisma.membership.findMany({
    where: { businessId, role: "OWNER", userId: { not: session.user.id } },
    select: { user: { select: { email: true } } },
  });
  await prisma.business.delete({ where: { id: businessId } });
  // The agency deleting a client's last business deletes the client too, so
  // the email is free to sign up again. A client deleting their own
  // business keeps their login (they may create another one).
  for (const o of owners) await releaseOrphanAccount(o.user.email);
  revalidatePath("/dashboard", "layout");
}

export type ForgotPasswordState = { submitted: boolean };

/**
 * Always returns { submitted: true } whether or not the email is
 * registered — revealing that would let anyone probe for which emails
 * have an account.
 */
export async function requestPasswordReset(
  _prevState: ForgotPasswordState,
  formData: FormData,
): Promise<ForgotPasswordState> {
  const email = String(formData.get("email") ?? "")
    .trim()
    .toLowerCase()
    .slice(0, 160);

  // Same { submitted: true } for a malformed address or an IP that already
  // asked too often: each request can email the agency (alertAgencyOfReset),
  // so without a per-IP cap a script could flood that inbox with made-up
  // addresses (the per-address limit below never trips for new strings).
  if (!EMAIL_SHAPE.test(email)) return { submitted: true };
  const ip = clientIpFrom(await headers());
  if (await overLimit(`reset-ip:${ip}`, RESET_IP_MAX, RESET_IP_WINDOW_MS)) {
    console.warn("[reset] too many requests from one IP");
    return { submitted: true };
  }

  if (email) {
    const rateLimitKey = `reset:${email}`;
    // Same generic { submitted: true } either way — surfacing "too many
    // requests" here would itself leak whether the email exists faster than
    // just waiting the window out.
    if (await isRateLimited(rateLimitKey, RESET_REQUEST_MAX, RESET_REQUEST_WINDOW_MS)) {
      console.warn("[reset] too many requests for", maskEmail(email));
      return { submitted: true };
    }
    await recordRateLimitEvent(rateLimitKey);

    const user = await prisma.user.findUnique({ where: { email } });
    if (user) {
      const rawToken = crypto.randomBytes(32).toString("hex");
      const resetTokenHash = crypto.createHash("sha256").update(rawToken).digest("hex");

      await prisma.user.update({
        where: { id: user.id },
        data: { resetTokenHash, resetTokenExpiresAt: new Date(Date.now() + RESET_TOKEN_TTL_MS) },
      });

      // A fixed, server-controlled host — NOT the request's Host header.
      // Trusting the incoming Host here would let a spoofed/alternate host
      // redirect this email's reset link (and its token) to attacker
      // infrastructure. Same APP_HOST constant used everywhere else an
      // absolute URL is built (lib/provisioning.ts, lib/broadcastTracking.ts).
      const appHost = process.env.APP_HOST ?? "agente.funnelslabs.app";
      const resetUrl = `https://${appHost}/reset-password?token=${rawToken}`;

      const sent = await sendEmail({
        to: email,
        subject: "Restablece tu contraseña — Funnels Labs",
        html: `
          <p>Recibimos una solicitud para restablecer tu contraseña en Funnels Labs.</p>
          <p><a href="${resetUrl}">Haz clic aquí para elegir una nueva contraseña</a></p>
          <p>Este enlace vence en 1 hora. Si tú no pediste esto, ignora este correo — tu contraseña sigue igual.</p>
        `,
      });
      console.log(`[reset] link ${sent ? "sent" : "NOT sent"} to`, maskEmail(email));
      await alertAgencyOfReset(email, sent ? "sent" : "failed");
    } else {
      console.log("[reset] no account for", maskEmail(email));
      // Mistyped addresses are worth a heads-up, but at most a few an hour.
      if (!(await overLimit("reset-unknown-alert", RESET_UNKNOWN_ALERTS_PER_HOUR, 60 * 60 * 1000))) {
        await alertAgencyOfReset(email, "unknown");
      }
    }
  }

  return { submitted: true };
}

// Every reset request also reaches the agency (AGENCY_ADMIN_EMAIL), so a
// client stuck without the email can be helped right away: from Clientes,
// "Restablecer contraseña" sets one by hand. The link itself is never in
// this email.
async function alertAgencyOfReset(email: string, outcome: "sent" | "failed" | "unknown"): Promise<void> {
  const admin = process.env.AGENCY_ADMIN_EMAIL?.trim().toLowerCase();
  if (!admin || admin === email) return;
  const appHost = process.env.APP_HOST ?? "agente.funnelslabs.app";
  const status = {
    sent: "Le enviamos el enlace para crear una nueva contraseña.",
    failed: "El correo con el enlace NO se pudo enviar. Ayúdale a entrar desde Clientes → Restablecer contraseña.",
    unknown: "Ese correo NO está registrado en la plataforma (puede ser un error al escribirlo o que se registró con otro correo).",
  }[outcome];
  const safe = email.replace(/[<>&"]/g, "");
  await sendEmail({
    to: admin,
    subject: `🔑 ${safe} pidió recuperar su contraseña`,
    html: `
      <p><strong>${safe}</strong> pidió recuperar su contraseña en Funnels Labs.</p>
      <p>${status}</p>
      <p>Si te escribe porque no le llegó, puedes asignarle una contraseña desde <a href="https://${appHost}/dashboard/clients">Clientes</a> → Restablecer contraseña.</p>
    `,
  }).catch(() => false);
}

export type ResetPasswordState = { error: string | null };

export async function resetPassword(
  _prevState: ResetPasswordState,
  formData: FormData,
): Promise<ResetPasswordState> {
  const token = String(formData.get("token") ?? "");
  const password = String(formData.get("password") ?? "");

  if (!token) return { error: "Enlace inválido. Solicita uno nuevo." };
  const resetProblem = passwordProblem(password);
  if (resetProblem) return { error: resetProblem };

  const resetTokenHash = crypto.createHash("sha256").update(token).digest("hex");
  const user = await prisma.user.findFirst({
    where: { resetTokenHash, resetTokenExpiresAt: { gt: new Date() } },
  });

  if (!user) {
    return { error: "El enlace venció o ya se usó. Solicita uno nuevo." };
  }

  const passwordHash = await bcrypt.hash(password, 12);
  await prisma.user.update({
    where: { id: user.id },
    data: {
      passwordHash,
      resetTokenHash: null,
      resetTokenExpiresAt: null,
      sessionVersion: { increment: 1 },
      // The link reached their inbox: that also confirms the address.
      emailVerifiedAt: user.emailVerifiedAt ?? new Date(),
    },
  });

  redirect("/login?reset=1");
}

export type UpdateProfileState = { error: string | null; saved: boolean };

export async function updateOwnProfile(
  _prevState: UpdateProfileState,
  formData: FormData,
): Promise<UpdateProfileState> {
  const session = await auth();
  if (!session?.user?.id) throw new Error("Not authenticated");

  const name = String(formData.get("name") ?? "").trim();
  if (!name) return { error: "El nombre no puede estar vacío", saved: false };

  const phone = sanitizePhone(String(formData.get("phone") ?? ""));
  const city = String(formData.get("city") ?? "").trim();
  const country = String(formData.get("country") ?? "").trim();
  const facebook = String(formData.get("facebook") ?? "").trim();
  const instagram = String(formData.get("instagram") ?? "").trim();
  const tiktok = String(formData.get("tiktok") ?? "").trim();
  const linkedin = String(formData.get("linkedin") ?? "").trim();

  await prisma.user.update({
    where: { id: session.user.id },
    data: {
      name,
      phone: phone || null,
      city: city || null,
      country: country || null,
      facebook: facebook || null,
      instagram: instagram || null,
      tiktok: tiktok || null,
      linkedin: linkedin || null,
    },
  });
  revalidatePath("/dashboard/account");
  revalidatePath("/dashboard", "layout");
  return { error: null, saved: true };
}

export type ChangePasswordState = { error: string | null; saved: boolean };

/**
 * Self-service password change from "Mi perfil" — the natural follow-up
 * once a client has logged in with a password the agency relayed manually
 * (see adminResetUserPassword below): they can pick their own from here
 * instead of staying on the one the agency generated for them. Requires
 * the current password, unlike the agency's reset, since this runs from an
 * already-authenticated session and should not let a hijacked session lock
 * the real owner out silently.
 */
export async function changeOwnPassword(
  _prevState: ChangePasswordState,
  formData: FormData,
): Promise<ChangePasswordState> {
  const session = await auth();
  if (!session?.user?.id) throw new Error("Not authenticated");

  const currentPassword = String(formData.get("currentPassword") ?? "");
  const newPassword = String(formData.get("newPassword") ?? "");
  const confirmPassword = String(formData.get("confirmPassword") ?? "");

  const changeProblem = passwordProblem(newPassword);
  if (changeProblem) return { error: changeProblem, saved: false };
  if (newPassword !== confirmPassword) {
    return { error: "Las contraseñas no coinciden", saved: false };
  }

  const user = await prisma.user.findUniqueOrThrow({ where: { id: session.user.id } });
  const currentMatches = await bcrypt.compare(currentPassword, user.passwordHash);
  if (!currentMatches) {
    return { error: "La contraseña actual no es correcta", saved: false };
  }

  const passwordHash = await bcrypt.hash(newPassword, 12);
  await prisma.user.update({
    where: { id: session.user.id },
    data: { passwordHash, resetTokenHash: null, resetTokenExpiresAt: null, sessionVersion: { increment: 1 } },
  });

  // Every session ends with the old password, this one included: sign in
  // again with the new one (the login page says the password was updated).
  await signOut({ redirectTo: "/login?reset=1" });
  return { error: null, saved: true };
}

/**
 * Lets the agency set a new password for a client directly — a reliable
 * fallback to "forgot password" when email delivery is unavailable (e.g.
 * GOOGLE_APPS_SCRIPT_WEBHOOK_URL not configured yet, or the client just
 * can't find the email). Returns the new plaintext password once, for the
 * agency to hand to the client directly (WhatsApp, phone); it is never
 * stored anywhere except as a bcrypt hash.
 */
export async function adminResetUserPassword(targetUserId: string): Promise<{ password: string }> {
  const session = await auth();
  if (!session?.user?.id) throw new Error("Not authenticated");

  const targetOwnerBusinessIds = (
    await prisma.membership.findMany({
      where: { userId: targetUserId, role: "OWNER" },
      select: { businessId: true },
    })
  ).map((m) => m.businessId);

  // The caller must manage EVERY business the person owns: being ADMIN on one
  // of them must not be enough to take over the account (and so their other
  // businesses too).
  const adminOn = await prisma.membership.count({
    where: { userId: session.user.id, role: "ADMIN", businessId: { in: targetOwnerBusinessIds } },
  });
  if (targetOwnerBusinessIds.length === 0 || adminOn !== targetOwnerBusinessIds.length) {
    throw new Error("Only the agency can reset a client's password");
  }

  const newPassword = crypto.randomBytes(9).toString("base64url");
  const passwordHash = await bcrypt.hash(newPassword, 12);

  await prisma.user.update({
    where: { id: targetUserId },
    // The agency hands the password over itself, so the person is known: no email to confirm.
    data: { passwordHash, resetTokenHash: null, resetTokenExpiresAt: null, sessionVersion: { increment: 1 }, emailVerifiedAt: new Date() },
  });

  return { password: newPassword };
}

/** Clean, human-readable, and unique — the business name alone for a first page, name+page-label for extra ones; a short numeric suffix only on an actual collision. */
async function generateUniqueWebsiteSlug(businessName: string, pageName: string, isFirstPage: boolean, excludeId?: string): Promise<string> {
  const base = cleanAddress(isFirstPage ? businessName : `${businessName} ${pageName}`) || "sitio";

  for (let attempt = 0; attempt < 50; attempt++) {
    const candidate = attempt === 0 ? base : `${base}-${attempt + 1}`;
    if (await isAddressFree(candidate, excludeId ?? null)) return candidate;
  }
  return `${base}-${Date.now()}`;
}

// Creating a website page never depends on WhatsApp being connected — the
// two are independent features. When the real WABA number is available, use
// it; otherwise fall back to the owner's personal phone from "Mi perfil" so
// the site (and its WhatsApp CTA button) can still be created. Once
// WhatsApp connects, regenerating the page (see regenerateWebsitePage)
// naturally picks up the real API number instead.
async function resolveWhatsappNumberForBusiness(businessId: string): Promise<{ displayNumber: string }> {
  const business = await prisma.business.findUniqueOrThrow({ where: { id: businessId } });

  if (business.wabaAccessToken && business.wabaPhoneNumberId) {
    try {
      const accessToken = decryptSecret(business.wabaAccessToken);
      const displayNumber = await fetchWhatsAppDisplayNumber({ phoneNumberId: business.wabaPhoneNumberId, accessToken });
      if (displayNumber) return { displayNumber };
    } catch (err) {
      console.error(`resolveWhatsappNumberForBusiness: could not read the WhatsApp token for ${businessId}:`, err);
    }
    // Meta lookup failed (expired/unreadable token, etc.) — fall through to
    // the owner's phone below instead of blocking site creation over it.
  }

  const ownerMembership = await prisma.membership.findFirst({
    where: { businessId, role: "OWNER" },
    include: { user: { select: { phone: true } } },
  });
  const fallbackPhone = ownerMembership?.user.phone?.trim();
  if (fallbackPhone) return { displayNumber: fallbackPhone };

  throw new Error(
    "Agrega un número de WhatsApp en Mi perfil, o conecta las credenciales de WhatsApp de este negocio, para poder crear la página.",
  );
}

/**
 * Cheap, pre-summarized signal for the website generator's "objections"
 * block — reuses the sales diagnosis (see lib/diagnosis.ts) when one has
 * already been generated from this business's real conversations, since
 * that's already paid for and already a distilled summary (a few short
 * bullet points, not a transcript). Only falls back to reading raw
 * messages when no diagnosis exists yet, and even then keeps it small (a
 * handful of recent customer lines, trimmed) — this must stay cheap since
 * it runs on every "Generar sitio web" / "Regenerar" click.
 */
async function buildSalesContext(businessId: string, diagnosisReport: unknown): Promise<string | null> {
  if (diagnosisReport && typeof diagnosisReport === "object") {
    const report = diagnosisReport as Partial<SalesDiagnosis>;
    if (Array.isArray(report.debilidades) && report.debilidades.length > 0) {
      const recomendaciones = Array.isArray(report.recomendaciones) ? report.recomendaciones : [];
      return [
        "CONTEXTO DE VENTAS REAL (de un diagnóstico ya hecho sobre conversaciones reales de este negocio):",
        `- Lo que le está costando ventas hoy: ${report.debilidades.join("; ")}`,
        recomendaciones.length > 0 ? `- Recomendaciones ya identificadas: ${recomendaciones.join("; ")}` : null,
      ]
        .filter(Boolean)
        .join("\n");
    }
  }

  const recentCustomerMessages = await prisma.message.findMany({
    where: { role: "CUSTOMER", conversation: { businessId } },
    orderBy: { createdAt: "desc" },
    take: 15,
    select: { content: true },
  });
  if (recentCustomerMessages.length === 0) return null;

  const sample = recentCustomerMessages.map((m) => `- ${m.content.slice(0, 140)}`).join("\n");
  return `CONTEXTO DE VENTAS REAL (mensajes reales recientes de clientes de este negocio — úsalos para detectar dudas/objeciones típicas, no los cites literalmente):\n${sample}`;
}

/**
 * Creates a new page for this business — a business can have several (its
 * own mini funnel: a main site plus purpose-built pages like a demo-booking
 * page), each generated with structured, editable content (see
 * lib/websiteContent.ts) and served publicly at /sitio/[slug].
 */
export async function createWebsitePage(
  businessId: string,
  input: { name?: string; purpose?: string; ctaUrl?: string; designPrompt?: string },
): Promise<{ id: string }> {
  const session = await auth();
  if (!session?.user?.id) throw new Error("Not authenticated");
  await requireBusinessMembership(session.user.id, businessId);

  // Final safety net: whatever throws in here (a Prisma error, an
  // AnthropicError that slipped past generateWebsiteContent's own
  // handling, anything unexpected) gets logged with full detail and
  // re-thrown as a plain Error — plain strings always reach the client
  // intact; richer error objects don't reliably survive the Server Action
  // boundary and show up as an opaque "Minified React error #441" instead.
  await assertWebsiteGenerationAllowed(businessId);

  try {
    const [business, ownerMembership, existingCount] = await Promise.all([
      prisma.business.findUniqueOrThrow({ where: { id: businessId }, include: { agent: true } }),
      prisma.membership.findFirst({
        where: { businessId, role: "OWNER" },
        include: { user: { select: { city: true, country: true, facebook: true, instagram: true, tiktok: true } } },
      }),
      prisma.website.count({ where: { businessId } }),
    ]);

    // No manual naming needed — the client never has to type anything that
    // looks like it's setting up a URL/domain (that confused people). The
    // public link's slug is derived from the business name automatically
    // (see generateUniqueWebsiteSlug below), completely separate from this
    // internal label.
    const name = input.name?.trim() || (existingCount === 0 ? "Sitio principal" : `Página ${existingCount + 1}`);

    const [{ displayNumber }, salesContext] = await Promise.all([
      resolveWhatsappNumberForBusiness(businessId),
      buildSalesContext(businessId, business.agent?.diagnosisReport),
    ]);

    const [content, aiImageUrl] = await withAiUsage(businessId, "WEBSITE", () => Promise.all([
      generateWebsiteContent({
        businessName: business.name,
        industry: business.industry,
        description: business.agent?.systemPrompt ?? "",
        whatsappNumber: displayNumber,
        city: ownerMembership?.user.city,
        country: ownerMembership?.user.country,
        instagram: ownerMembership?.user.instagram,
        facebook: ownerMembership?.user.facebook,
        tiktok: ownerMembership?.user.tiktok,
        purpose: input.purpose,
        ctaUrl: input.ctaUrl,
        designPrompt: input.designPrompt,
        salesContext,
      }),
      generateHeroImage({
        businessName: business.name,
        industry: business.industry,
        description: business.agent?.systemPrompt ?? "",
      }),
    ]));
    await recordWebsiteGeneration(businessId);

    const slug = await generateUniqueWebsiteSlug(business.name, name, existingCount === 0);

    const website = await prisma.website.create({
      data: {
        businessId,
        name,
        purpose: input.purpose || null,
        designPrompt: input.designPrompt || null,
        slug,
        content,
        aiImageUrl,
        whatsappNumber: displayNumber,
        model: "claude-sonnet-5",
      },
    });

    revalidatePath(`/dashboard/businesses/${businessId}/website`);
    return { id: website.id };
  } catch (err) {
    console.error(`createWebsitePage failed for business ${businessId}:`, err);
    throw new Error(err instanceof Error ? err.message : "No se pudo generar el sitio web");
  }
}

/** Regenerates one page's content from scratch, reusing its stored name/purpose/design brief. */
export async function regenerateWebsitePage(
  businessId: string,
  websiteId: string,
): Promise<{ content: WebsiteContent; generatedAt: Date }> {
  const session = await auth();
  if (!session?.user?.id) throw new Error("Not authenticated");
  await requireBusinessMembership(session.user.id, businessId);
  await requireActiveAccount(session.user.id, businessId);
  await assertWebsiteGenerationAllowed(businessId);

  // Same safety net as createWebsitePage above — see its comment.
  try {
    const [business, ownerMembership, website] = await Promise.all([
      prisma.business.findUniqueOrThrow({ where: { id: businessId }, include: { agent: true } }),
      prisma.membership.findFirst({
        where: { businessId, role: "OWNER" },
        include: { user: { select: { city: true, country: true, facebook: true, instagram: true, tiktok: true } } },
      }),
      prisma.website.findFirstOrThrow({ where: { id: websiteId, businessId } }),
    ]);

    const [{ displayNumber }, salesContext] = await Promise.all([
      resolveWhatsappNumberForBusiness(businessId),
      buildSalesContext(businessId, business.agent?.diagnosisReport),
    ]);
    const existingContent = WebsiteContentSchema.safeParse(website.content);

    const [content, aiImageUrl] = await withAiUsage(businessId, "WEBSITE", () => Promise.all([
      generateWebsiteContent({
        businessName: business.name,
        industry: business.industry,
        description: business.agent?.systemPrompt ?? "",
        whatsappNumber: displayNumber,
        city: ownerMembership?.user.city,
        country: ownerMembership?.user.country,
        instagram: ownerMembership?.user.instagram,
        facebook: ownerMembership?.user.facebook,
        tiktok: ownerMembership?.user.tiktok,
        purpose: website.purpose,
        ctaUrl: (existingContent.success ? existingContent.data.hero.ctaUrl : null) ?? undefined,
        designPrompt: website.designPrompt,
        salesContext,
      }),
      generateHeroImage({
        businessName: business.name,
        industry: business.industry,
        description: business.agent?.systemPrompt ?? "",
      }),
    ]));
    await recordWebsiteGeneration(businessId);

    const generatedAt = new Date();
    await prisma.website.update({
      where: { id: websiteId },
      // Keep the previous image if this regeneration's image call failed
      // (API hiccup, content-policy refusal) — a transient failure
      // shouldn't cost the client an image that was already working.
      // generatedAt is bumped so "Última versión" reflects this regeneration.
      data: {
        content,
        aiImageUrl: aiImageUrl ?? website.aiImageUrl,
        whatsappNumber: displayNumber,
        model: "claude-sonnet-5",
        generatedAt,
      },
    });

    revalidatePath(`/dashboard/businesses/${businessId}/website`);
    revalidatePath(`/dashboard/businesses/${businessId}/website/${websiteId}`);
    // Returned so the open editor can swap in the new content directly —
    // its form state is seeded once from props, so a router.refresh alone
    // left it showing (and a later "Guardar" re-saving) the old version.
    return { content, generatedAt };
  } catch (err) {
    console.error(`regenerateWebsitePage failed for website ${websiteId}:`, err);
    throw new Error(err instanceof Error ? err.message : "No se pudo regenerar el sitio web");
  }
}

/** Saves edits made in the WebsiteEditor — text, colors, fonts, services/testimonials, video. Live immediately, no separate publish step. */
export async function updateWebsiteContent(businessId: string, websiteId: string, content: WebsiteContent): Promise<void> {
  const session = await auth();
  if (!session?.user?.id) throw new Error("Not authenticated");
  await requireBusinessMembership(session.user.id, businessId);

  const parsed = WebsiteContentSchema.parse(content);

  await prisma.website.update({
    where: { id: websiteId, businessId },
    data: { content: parsed },
  });

  revalidatePath(`/dashboard/businesses/${businessId}/website`);
}

/**
 * The "pide cambios con IA" box in the editor — takes a free-text
 * instruction (e.g. "pon el botón en azul", "agrega una sección de
 * preguntas frecuentes"), applies it to the page's current content, and
 * saves the result immediately (same as editing a field by hand and
 * hitting Guardar). Returns the updated content so the editor can sync its
 * local state without a full reload.
 */
export async function applyWebsitePrompt(
  businessId: string,
  websiteId: string,
  instruction: string,
): Promise<WebsiteContent> {
  const session = await auth();
  if (!session?.user?.id) throw new Error("Not authenticated");
  await requireBusinessMembership(session.user.id, businessId);

  const trimmed = instruction.trim();
  if (!trimmed) throw new Error("Escribe qué cambio quieres");
  await assertWebsiteGenerationAllowed(businessId);

  // Same safety net as createWebsitePage — see its comment.
  try {
    const website = await prisma.website.findFirstOrThrow({ where: { id: websiteId, businessId } });
    const currentContent = WebsiteContentSchema.parse(website.content);

    const updated = await withAiUsage(businessId, "WEBSITE", () => applyWebsiteEdit(currentContent, trimmed));
    await recordWebsiteGeneration(businessId);

    await prisma.website.update({
      where: { id: websiteId },
      data: { content: updated },
    });

    revalidatePath(`/dashboard/businesses/${businessId}/website`);
    return updated;
  } catch (err) {
    console.error(`applyWebsitePrompt failed for website ${websiteId}:`, err);
    throw new Error(err instanceof Error ? err.message : "No se pudo aplicar el cambio");
  }
}

export type UpdateCustomDomainResult = { ok: true } | { ok: false; error: string };

/**
 * Records the custom domain a client wants pointed at this specific page.
 * There's no automated Vercel-domain wiring here — the agency still has to
 * add the domain in the Vercel project dashboard once — but the DNS record
 * itself never depends on that step: it's shown to the client immediately
 * in DomainSection, computed straight from the hostname they typed, because
 * a subdomain's CNAME target (cname.vercel-dns.com) is the same for every
 * domain on this project.
 *
 * Only subdomains are accepted on purpose (agency policy: never point a
 * client's bare root domain here, so a mistake on our side can never take
 * down their main website) — enforced here, not just in the UI's copy, so
 * a request can't slip through. This is a simple label-count heuristic, not
 * a real public-suffix check, so it can't tell a true subdomain (x.example.com)
 * from a root domain under a two-part TLD (example.com.co) — good enough for
 * a soft guardrail, not a substitute for a human glancing at the request.
 */
export async function updateWebsiteCustomDomain(
  businessId: string,
  websiteId: string,
  formData: FormData,
): Promise<UpdateCustomDomainResult> {
  const session = await auth();
  if (!session?.user?.id) throw new Error("Not authenticated");
  await requireBusinessMembership(session.user.id, businessId);

  const domainCheck = checkCustomDomain(String(formData.get("customDomain") ?? ""));
  if (!domainCheck.ok) return { ok: false, error: domainCheck.error };
  const customDomain = domainCheck.domain;

  const before = await prisma.website.findUniqueOrThrow({
    where: { id: websiteId, businessId },
    select: { name: true, customDomain: true },
  });

  try {
    await prisma.website.update({
      where: { id: websiteId, businessId },
      data: { customDomain: customDomain || null },
    });
  } catch (err) {
    // customDomain is @unique: it can only point at one page.
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
      return { ok: false, error: "Ese dominio ya está en uso en otra página de la plataforma. Si es tuyo, escríbenos y lo revisamos." };
    }
    throw err;
  }

  // Notifies whoever has access to this business (the agency included, same
  // as any other notification here) that a manual step is waiting — the DNS
  // record itself doesn't need us (see DomainSection), but activating it
  // still means someone adds the domain in Vercel → Settings → Domains.
  // Only fires on a genuinely new request, not a re-save of the same value
  // or a clear, so it can't spam the bell every time the editor autosaves.
  if (customDomain && customDomain !== before.customDomain) {
    await prisma.notification.create({
      data: {
        businessId,
        type: "DOMAIN_REQUEST",
        message: `Piden conectar el dominio "${customDomain}" en "${before.name}" — agrégalo en Vercel → Settings → Domains.`,
      },
    });
  }

  revalidatePath(`/dashboard/businesses/${businessId}/website`);
  return { ok: true };
}

export async function deleteWebsitePage(businessId: string, websiteId: string): Promise<void> {
  const session = await auth();
  if (!session?.user?.id) throw new Error("Not authenticated");
  await requireBusinessMembership(session.user.id, businessId);

  await prisma.website.delete({ where: { id: websiteId, businessId } });

  revalidatePath(`/dashboard/businesses/${businessId}/website`);
}

/** Publishes a page, or turns it back into a draft that only the owner can see. */
export async function setWebsitePublished(businessId: string, websiteId: string, published: boolean): Promise<BuilderResult<{ published: boolean }>> {
  try {
    const session = await auth();
    if (!session?.user?.id) throw new Error("Tu sesión expiró, vuelve a iniciar sesión");
    await requireBusinessMembership(session.user.id, businessId);
    await requireActiveAccount(session.user.id, businessId);
    await prisma.website.update({ where: { id: websiteId, businessId }, data: { published } });
    revalidatePath(`/dashboard/businesses/${businessId}/website`);
    return { ok: true, published };
  } catch (err) {
    return builderError(`setWebsitePublished(${websiteId})`, err);
  }
}

/**
 * Creates a real booking-calendar page (Website.pageType = "agenda") — no
 * AI content generation at all (nothing here calls Anthropic, so it
 * doesn't touch the daily generation cap), just a page backed by
 * AgendaConfig and served by lib/agendaTemplate.ts. Lets a business chain
 * an offer page's button straight into a "página 2" that handles real
 * scheduling, entirely inside this app — no external tool required.
 * notificationEmail defaults to the owner's own login email so bookings
 * are never silently unreachable; editable afterward from the agenda's own
 * settings panel (see updateAgendaConfig below).
 */
export async function createAgendaPage(businessId: string, input: { name?: string; style?: string }): Promise<{ id: string }> {
  const session = await auth();
  if (!session?.user?.id) throw new Error("Not authenticated");
  await requireBusinessMembership(session.user.id, businessId);

  try {
    const [business, existingCount] = await Promise.all([
      prisma.business.findUniqueOrThrow({ where: { id: businessId } }),
      prisma.website.count({ where: { businessId } }),
    ]);
    const name = input.name?.trim() || `Agenda ${existingCount + 1}`;
    const [{ displayNumber }, slug] = await Promise.all([
      resolveWhatsappNumberForBusiness(businessId),
      generateUniqueWebsiteSlug(business.name, name, existingCount === 0),
    ]);

    const website = await prisma.website.create({
      data: {
        businessId,
        pageType: "agenda",
        name,
        slug,
        content: {},
        whatsappNumber: displayNumber,
        agendaConfig: {
          create: {
            notificationEmail: session.user.email ?? "",
            timezone: "America/Bogota",
            slotMinutes: 30,
            availability: DEFAULT_AVAILABILITY,
            style: agendaStyleOrDefault(input.style),
          },
        },
      },
    });

    revalidatePath(`/dashboard/businesses/${businessId}/website`);
    return { id: website.id };
  } catch (err) {
    console.error(`createAgendaPage failed for business ${businessId}:`, err);
    throw new Error(err instanceof Error ? err.message : "No se pudo crear la agenda");
  }
}

/** Saves an agenda page's settings (hours, slot length, notification email, timezone, accent color) — live immediately, same as updateWebsiteContent. */
export async function updateAgendaConfig(
  businessId: string,
  websiteId: string,
  input: {
    notificationEmail: string;
    timezone: string;
    slotMinutes: number;
    availability: Availability;
    primaryColor: string;
    style: string;
    /** Empty: the business's own name. */
    displayName: string;
    title: string;
    subtitle: string;
    address: string;
    mapUrl: string;
    logoUrl: string;
    askNote: boolean;
    services: unknown;
    fields: unknown;
  },
): Promise<void> {
  const session = await auth();
  if (!session?.user?.id) throw new Error("Not authenticated");
  await requireBusinessMembership(session.user.id, businessId);

  const website = await prisma.website.findFirstOrThrow({ where: { id: websiteId, businessId } });
  if (website.pageType !== "agenda") throw new Error("Esta página no es una agenda");

  const notificationEmail = input.notificationEmail.trim();
  if (!notificationEmail) throw new Error("Falta el correo de notificaciones");
  if (!EMAIL_SHAPE.test(notificationEmail) || notificationEmail.length > 254) throw new Error("El correo de notificaciones no es válido");
  const timezone = input.timezone;
  try {
    new Intl.DateTimeFormat("en", { timeZone: timezone });
  } catch {
    throw new Error("La zona horaria no es válida");
  }
  const availability = AvailabilitySchema.parse(input.availability);
  const slotMinutes = Math.max(5, Math.min(240, Math.round(input.slotMinutes) || 30));
  const primaryColor = /^#[0-9a-fA-F]{3}([0-9a-fA-F]{3}){0,2}$/.test(input.primaryColor) ? input.primaryColor : "#1f6feb";

  const style = agendaStyleOrDefault(input.style);
  const displayName = String(input.displayName ?? "").replace(/\s+/g, " ").trim().slice(0, 80) || null;
  const title = input.title.trim().slice(0, 80) || null;
  const subtitle = input.subtitle.trim().slice(0, 200) || null;
  const address = input.address.trim().slice(0, 200) || null;
  const mapUrl = safeHttpUrl(input.mapUrl);
  if (input.mapUrl.trim() && !mapUrl) throw new Error("El link del mapa no es válido (debe empezar por https://)");
  const logoUrl = safeHttpUrl(input.logoUrl);
  if (input.logoUrl.trim() && !logoUrl) throw new Error("El logo no es válido");
  const askNote = !!input.askNote;
  const services = parseServices(input.services);
  const formFields = parseFields(input.fields);

  const fields = { notificationEmail, timezone, slotMinutes, availability, primaryColor, style, displayName, title, subtitle, address, mapUrl, logoUrl, askNote, services, fields: formFields };
  await prisma.agendaConfig.upsert({
    where: { websiteId },
    create: { websiteId, ...fields },
    update: fields,
  });

  revalidatePath(`/dashboard/businesses/${businessId}/website/${websiteId}`);
}

/**
 * Adds a staff member to an agenda — the moment there's at least one, the
 * public booking page adds a "choose your professional" step and each one's
 * own hours (starting from a copy of the agenda's current ones, not the
 * empty DEFAULT_AVAILABILITY, so a new hire's schedule starts from
 * something reasonable) govern their bookable slots instead of the
 * agenda-level ones. See lib/agenda.ts's bookAppointment/getAvailableSlotsForDate.
 */
export async function createProfessional(
  businessId: string,
  websiteId: string,
  input: { name: string },
): Promise<{ id: string }> {
  const session = await auth();
  if (!session?.user?.id) throw new Error("Not authenticated");
  await requireBusinessMembership(session.user.id, businessId);

  const name = input.name.trim().slice(0, 80);
  if (!name) throw new Error("Falta el nombre");

  const agendaConfig = await prisma.agendaConfig.findFirstOrThrow({ where: { websiteId, website: { businessId } } });
  const position = await prisma.professional.count({ where: { agendaConfigId: agendaConfig.id } });
  const availability = AvailabilitySchema.catch(DEFAULT_AVAILABILITY).parse(agendaConfig.availability);

  const professional = await prisma.professional.create({
    data: { agendaConfigId: agendaConfig.id, name, availability, position },
  });

  revalidatePath(`/dashboard/businesses/${businessId}/website/${websiteId}`);
  return { id: professional.id };
}

export async function updateProfessional(
  businessId: string,
  professionalId: string,
  input: { name: string; title: string; email: string; photoUrl: string; availability: Availability; active: boolean; pipelineId: string | null },
): Promise<void> {
  const session = await auth();
  if (!session?.user?.id) throw new Error("Not authenticated");
  await requireBusinessMembership(session.user.id, businessId);

  const professional = await prisma.professional.findFirstOrThrow({
    where: { id: professionalId, agendaConfig: { website: { businessId } } },
    select: { agendaConfig: { select: { websiteId: true } } },
  });

  const name = input.name.trim().slice(0, 80);
  if (!name) throw new Error("Falta el nombre");
  const title = input.title.trim().slice(0, 80);
  const email = input.email.trim().slice(0, 180);
  const photoUrl = safeHttpUrl(input.photoUrl);
  const availability = AvailabilitySchema.parse(input.availability);
  // Trust the FK, not the input — a stale/forged pipelineId from a different
  // business would otherwise silently succeed (Prisma only checks the FK
  // exists, not that it's this business's own).
  const pipelineId = input.pipelineId
    ? (await prisma.pipeline.findFirst({ where: { id: input.pipelineId, businessId }, select: { id: true } }))?.id ?? null
    : null;

  await prisma.professional.update({
    where: { id: professionalId },
    data: { name, title: title || null, email: email || null, photoUrl, availability, active: input.active, pipelineId },
  });

  revalidatePath(`/dashboard/businesses/${businessId}/website/${professional.agendaConfig.websiteId}`);
}

export async function deleteProfessional(businessId: string, professionalId: string): Promise<void> {
  const session = await auth();
  if (!session?.user?.id) throw new Error("Not authenticated");
  await requireBusinessMembership(session.user.id, businessId);

  const professional = await prisma.professional.findFirstOrThrow({
    where: { id: professionalId, agendaConfig: { website: { businessId } } },
    select: { agendaConfig: { select: { websiteId: true } } },
  });

  // Past appointments keep their history — Appointment.professionalId just
  // goes null on delete (onDelete: SetNull in schema.prisma), same as any
  // other agenda that never had professionals.
  await prisma.professional.delete({ where: { id: professionalId } });

  revalidatePath(`/dashboard/businesses/${businessId}/website/${professional.agendaConfig.websiteId}`);
}

// Photos/PDFs the AI agent can choose to send mid-conversation — see
// lib/ai.ts's "send_media" tool. Only image/document are offered here (no
// audio/video — an AI-initiated voice note or video doesn't make sense).
/**
 * Saves a photo or PDF the browser already uploaded straight to Blob (a PDF
 * of several MB cannot travel through a Server Action: the body limit is 4 MB).
 * The description is optional: without one, the file's own name stands in.
 */
export async function saveAgentMedia(businessId: string, input: { url: string; label?: string }): Promise<{ ok: true; id: string } | { ok: false; error: string }> {
  const session = await auth();
  if (!session?.user?.id) return { ok: false, error: "Tu sesión venció. Vuelve a entrar." };
  await requireBusinessOwnerOrAdmin(session.user.id, businessId);

  const existingCount = await prisma.agentMedia.count({ where: { businessId } });
  if (existingCount >= MAX_AGENT_MEDIA_PER_BUSINESS) {
    return {
      ok: false,
      error: `Ya tienes el máximo de ${MAX_AGENT_MEDIA_PER_BUSINESS} archivos — borra uno para poder subir otro. Deja solo tus ${MAX_AGENT_MEDIA_PER_BUSINESS} productos más importantes.`,
    };
  }

  try {
    const uploaded = await verifyChatUpload({ url: input.url, businessId, folder: "agent-media" });
    if (uploaded.mediaType !== "image" && uploaded.mediaType !== "document") {
      await deleteAttachment(uploaded.url);
      return { ok: false, error: "Solo se aceptan fotos o documentos (PDF) para esto" };
    }
    // The stored name, without the folder and the random suffix Blob adds.
    const filename = decodeURIComponent(uploaded.pathname.split("/").pop() ?? "archivo").replace(/-[A-Za-z0-9]{20,}(?=\.[^.]+$|$)/, "");
    const label = (input.label ?? "").trim().slice(0, 200) || labelFromFilename(filename);
    const created = await prisma.agentMedia.create({
      data: { businessId, url: uploaded.url, mediaType: uploaded.mediaType, filename, label, sizeBytes: uploaded.size },
      select: { id: true },
    });
    revalidatePath(`/dashboard/businesses/${businessId}`);
    return { ok: true, id: created.id };
  } catch (err) {
    console.error(`saveAgentMedia(${businessId}) failed:`, err);
    const known = err instanceof Error && /(Archivo inválido|No encontramos|supera el máximo|Tipo de archivo)/.test(err.message);
    return { ok: false, error: known ? safeMessage(err, "No se pudo guardar el archivo. Inténtalo de nuevo.") : "No se pudo guardar el archivo. Inténtalo de nuevo." };
  }
}

/** Renames a file of the agent's library: the name is all the AI reads to decide when to send it. */
export async function renameAgentMedia(businessId: string, mediaId: string, label: string): Promise<{ ok: true } | { ok: false; error: string }> {
  const session = await auth();
  if (!session?.user?.id) return { ok: false, error: "Tu sesión venció. Vuelve a entrar." };
  await requireBusinessOwnerOrAdmin(session.user.id, businessId);

  // One line: the name is a line of the AI's own list of files.
  const clean = label.replace(/\s+/g, " ").trim().slice(0, 200);
  if (!clean) return { ok: false, error: "Escribe qué es este archivo." };
  const { count } = await prisma.agentMedia.updateMany({ where: { id: mediaId, businessId }, data: { label: clean } });
  if (count === 0) return { ok: false, error: "Ese archivo ya no existe. Recarga la página." };

  revalidatePath(`/dashboard/businesses/${businessId}`);
  return { ok: true };
}

export async function deleteAgentMedia(businessId: string, mediaId: string): Promise<void> {
  const session = await auth();
  if (!session?.user?.id) throw new Error("Not authenticated");
  await requireBusinessOwnerOrAdmin(session.user.id, businessId);

  await prisma.agentMedia.delete({ where: { id: mediaId, businessId } });

  revalidatePath(`/dashboard/businesses/${businessId}`);
}

export type InviteTeamMemberResult =
  | { status: "created"; email: string }
  | { status: "existing_user_added"; email: string };

/**
 * Lets the business owner (or the agency) add a teammate — e.g. a
 * salesperson — with their own login, so two people can be logged in at the
 * same time each working their own embudo (see the Pipeline model),
 * instead of everyone sharing one password. Deliberately role MEMBER, not
 * OWNER: see requireBusinessOwnerOrAdmin in lib/authz.ts for exactly what
 * that locks out (WhatsApp credentials, AI agent config, billing, deleting
 * the business, managing the team itself).
 *
 * The owner types the teammate's username and password themselves (instead
 * of the platform generating one) so the account is usable immediately —
 * no separate "reveal this once" step to relay.
 */
export async function inviteTeamMember(businessId: string, formData: FormData): Promise<InviteTeamMemberResult> {
  const session = await auth();
  if (!session?.user?.id) throw new Error("Not authenticated");
  await requireBusinessOwnerOrAdmin(session.user.id, businessId);

  const name = String(formData.get("name") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  if (!name || !email) throw new Error("Nombre y correo son obligatorios");

  const business = await prisma.business.findUniqueOrThrow({ where: { id: businessId }, select: { planTier: true } });
  const teamLimit = TEAM_MEMBER_LIMITS[business.planTier];
  if (teamLimit !== null) {
    const teamCount = await prisma.membership.count({ where: { businessId, role: "MEMBER" } });
    if (teamCount >= teamLimit) {
      throw new Error(
        `Alcanzaste el límite de ${teamLimit} usuarios de equipo de tu plan ${PLAN_LABELS[business.planTier]}. Actualiza de plan o contáctanos para agregar más.`,
      );
    }
  }

  const existingUser = await prisma.user.findUnique({ where: { email } });

  if (existingUser) {
    const existingMembership = await prisma.membership.findUnique({
      where: { userId_businessId: { userId: existingUser.id, businessId } },
    });
    if (existingMembership) throw new Error("Esa persona ya es parte de este equipo");

    await prisma.membership.create({
      data: { userId: existingUser.id, businessId, role: "MEMBER" },
    });
    revalidatePath("/dashboard/account");
    // Already has an account (and its own password) from elsewhere — nothing
    // new to set, they just log in as usual and now see this business too.
    return { status: "existing_user_added", email };
  }

  const inviteProblem = passwordProblem(password);
  if (inviteProblem) throw new Error(inviteProblem);

  const passwordHash = await bcrypt.hash(password, 12);

  await prisma.user.create({
    data: {
      email,
      name,
      passwordHash,
      // Invited by the business owner, who handed over the password.
      emailVerifiedAt: new Date(),
      memberships: { create: { businessId, role: "MEMBER" } },
    },
  });

  revalidatePath("/dashboard/account");
  return { status: "created", email };
}

export async function removeTeamMember(businessId: string, userId: string): Promise<void> {
  const session = await auth();
  if (!session?.user?.id) throw new Error("Not authenticated");
  await requireBusinessOwnerOrAdmin(session.user.id, businessId);

  const membership = await prisma.membership.findUnique({
    where: { userId_businessId: { userId, businessId } },
  });
  if (!membership) throw new Error("Esa persona no es parte de este equipo");
  if (membership.role !== "MEMBER") {
    throw new Error("No puedes quitar al dueño del negocio o a la agencia desde aquí");
  }

  await prisma.membership.delete({ where: { userId_businessId: { userId, businessId } } });
  revalidatePath("/dashboard/account");
}

/**
 * The owner switches, per salesperson, whether they can create and edit the
 * business's conversation flows ("Puede crear flujos" in Equipo de ventas).
 */
export async function setTeamMemberFlowAccess(businessId: string, userId: string, allowed: boolean): Promise<void> {
  const session = await auth();
  if (!session?.user?.id) throw new Error("Not authenticated");
  await requireBusinessOwnerOrAdmin(session.user.id, businessId);

  const membership = await prisma.membership.findUnique({ where: { userId_businessId: { userId, businessId } } });
  if (!membership) throw new Error("Esa persona no es parte de este equipo");
  if (membership.role !== "MEMBER") throw new Error("El dueño y la agencia siempre pueden crear flujos");

  await prisma.membership.update({ where: { userId_businessId: { userId, businessId } }, data: { canManageFlows: allowed } });
  revalidatePath("/dashboard/account");
  revalidatePath(`/dashboard/businesses/${businessId}/automatizaciones`);
}

/** Marks one notification read — e.g. when the user clicks it to open the conversation it's about. */
export async function markNotificationRead(notificationId: string): Promise<void> {
  const session = await auth();
  if (!session?.user?.id) throw new Error("Not authenticated");

  const notification = await prisma.notification.findUnique({
    where: { id: notificationId },
    select: { businessId: true },
  });
  if (!notification) return;
  await requireBusinessMembership(session.user.id, notification.businessId);

  await prisma.notification.update({ where: { id: notificationId }, data: { readAt: new Date() } });
  revalidatePath("/dashboard", "layout");
}

/** "Marcar todas como leídas" in the notification bell — every unread notification across every business this user belongs to. */
export async function markAllNotificationsRead(): Promise<void> {
  const session = await auth();
  if (!session?.user?.id) throw new Error("Not authenticated");

  const businessIds = (
    await prisma.membership.findMany({ where: { userId: session.user.id }, select: { businessId: true } })
  ).map((m) => m.businessId);

  await prisma.notification.updateMany({
    where: { businessId: { in: businessIds }, readAt: null },
    data: { readAt: new Date() },
  });
  revalidatePath("/dashboard", "layout");
}


// ---------------------------------------------------------------------------
// Website builder v2 (see lib/websiteContentV2.ts): pages with page types,
// 12 visual styles, product catalog, a creation chat and chat edits.

async function buildWebsiteV2Context(
  businessId: string,
  // The creation chat never needs the WhatsApp number (and resolving it
  // calls Meta), so only page generation asks for it.
  opts: { withNumber?: boolean } = { withNumber: true },
): Promise<WebsiteV2Context & { displayNumber: string }> {
  const [business, ownerMembership, products, photoCount] = await Promise.all([
    prisma.business.findUniqueOrThrow({ where: { id: businessId }, include: { agent: true } }),
    prisma.membership.findFirst({
      where: { businessId, role: "OWNER" },
      include: { user: { select: { city: true, country: true, facebook: true, instagram: true, tiktok: true } } },
    }),
    getCatalogProducts(businessId),
    prisma.agentMedia.count({ where: { businessId, mediaType: "image" } }),
  ]);
  const [{ displayNumber }, salesContext] = await Promise.all([
    opts.withNumber ? resolveWhatsappNumberForBusiness(businessId) : Promise.resolve({ displayNumber: "" }),
    buildSalesContext(businessId, business.agent?.diagnosisReport),
  ]);
  return {
    businessName: business.name,
    industry: business.industry,
    description: business.agent?.systemPrompt ?? "",
    whatsappNumber: displayNumber,
    displayNumber,
    city: ownerMembership?.user.city,
    country: ownerMembership?.user.country,
    instagram: ownerMembership?.user.instagram,
    facebook: ownerMembership?.user.facebook,
    tiktok: ownerMembership?.user.tiktok,
    salesContext,
    products,
    photoCount,
    brandColors: await resolveBrandColors(business),
  };
}

const HEX_COLOR = /^#[0-9a-fA-F]{6}$/;

/**
 * The business's brand colors: the ones saved from the creation studio, or
 * failing that the accent of its most recent page, so a second page matches
 * the first without asking again.
 */
async function resolveBrandColors(business: {
  id: string;
  brandPrimaryColor: string | null;
  brandSecondaryColor: string | null;
}): Promise<{ primary: string; secondary: string | null } | null> {
  if (business.brandPrimaryColor && HEX_COLOR.test(business.brandPrimaryColor)) {
    return {
      primary: business.brandPrimaryColor,
      secondary: business.brandSecondaryColor && HEX_COLOR.test(business.brandSecondaryColor) ? business.brandSecondaryColor : null,
    };
  }
  const latest = await prisma.website.findFirst({
    where: { businessId: business.id, pageType: "landing" },
    orderBy: { generatedAt: "desc" },
    select: { content: true },
  });
  const theme = (latest?.content as { theme?: { primaryColor?: unknown }; primaryColor?: unknown } | null) ?? null;
  const fromPage = theme?.theme?.primaryColor ?? theme?.primaryColor;
  return typeof fromPage === "string" && HEX_COLOR.test(fromPage) ? { primary: fromPage, secondary: null } : null;
}

/** One turn of the "Crear con IA" chat — proposals, one question at a time, then a ready brief. */
// The builder actions below return { ok: false, error } instead of throwing:
// Next.js strips a thrown error's message in production (the client only
// sees "Minified React error #441"), and these errors are meant for the user.
export type BuilderResult<T> = ({ ok: true } & T) | { ok: false; error: string };

function builderError(where: string, err: unknown): { ok: false; error: string } {
  console.error(`${where} failed:`, err);
  // Errors from the Claude API (or anything with an HTTP status) carry raw
  // JSON in their message; show the person something they can act on.
  const status = typeof err === "object" && err !== null && "status" in err ? (err as { status?: unknown }).status : undefined;
  if (typeof status === "number") {
    if (status === 429 || status === 529) {
      return { ok: false, error: "La IA está saturada en este momento. Espera un minuto e intenta de nuevo." };
    }
    // A short technical detail, so a screenshot of the error tells us what
    // actually failed (production logs aren't always at hand).
    const apiMessage =
      typeof err === "object" && err !== null && "error" in err
        ? ((err as { error?: { error?: { message?: unknown } } }).error?.error?.message ?? "")
        : "";
    const detail = `${status}${typeof apiMessage === "string" && apiMessage ? ` · ${apiMessage.slice(0, 140)}` : ""}`;
    return { ok: false, error: `La IA no respondió. Intenta de nuevo en unos segundos; si sigue pasando, envíanos esta captura. (Detalle: ${detail})` };
  }
  return { ok: false, error: safeMessage(err, "Algo salió mal, intenta de nuevo") };
}

export async function websiteCreationChat(
  businessId: string,
  history: { role: "user" | "assistant"; text: string }[],
): Promise<BuilderResult<{ turn: CreationTurn }>> {
  try {
    const session = await auth();
    if (!session?.user?.id) throw new Error("Tu sesión expiró, vuelve a iniciar sesión");
    await requireBusinessMembership(session.user.id, businessId);
    await requireActiveAccount(session.user.id, businessId);

    const key = `website-chat:${businessId}`;
    if (await isRateLimited(key, 80, 24 * 60 * 60 * 1000)) {
      throw new Error("Llegaste al límite de mensajes de hoy con el asistente. Intenta mañana.");
    }
    await recordRateLimitEvent(key);

    const ctx = await buildWebsiteV2Context(businessId, { withNumber: false });
    const trimmed = history.slice(-16).map((m) => ({ role: m.role, text: m.text.slice(0, 8000) }));
    return { ok: true, turn: await withAiUsage(businessId, "WEBSITE", () => websiteCreationTurn(ctx, trimmed)) };
  } catch (err) {
    return builderError(`websiteCreationChat(${businessId})`, err);
  }
}

/** The "Crear con IA" conversation, kept per person and business so a reload never loses it. */
export async function saveWebsiteCreationDraft(businessId: string, data: unknown): Promise<{ ok: boolean }> {
  try {
    const session = await auth();
    if (!session?.user?.id) return { ok: false };
    await requireBusinessMembership(session.user.id, businessId);
    const json = JSON.stringify(data ?? null);
    // A real conversation is a few KB; refuse anything absurd rather than store it.
    if (!json || json === "null" || json.length > 200_000) return { ok: false };
    await prisma.websiteCreationDraft.upsert({
      where: { userId_businessId: { userId: session.user.id, businessId } },
      create: { userId: session.user.id, businessId, data: JSON.parse(json) },
      update: { data: JSON.parse(json) },
    });
    return { ok: true };
  } catch (err) {
    console.error(`saveWebsiteCreationDraft(${businessId}) failed:`, err);
    return { ok: false };
  }
}

export async function clearWebsiteCreationDraft(businessId: string): Promise<{ ok: boolean }> {
  try {
    const session = await auth();
    if (!session?.user?.id) return { ok: false };
    await requireBusinessMembership(session.user.id, businessId);
    await prisma.websiteCreationDraft.deleteMany({ where: { userId: session.user.id, businessId } });
    return { ok: true };
  } catch (err) {
    console.error(`clearWebsiteCreationDraft(${businessId}) failed:`, err);
    return { ok: false };
  }
}

/**
 * Saves the WhatsApp number a person typed while creating a page as the owner's phone (only when
 * the owner has none), so this and future pages, and the rest of the platform, have it. Returns an
 * error message for the person, or null when it is fine (or nothing was typed).
 */
async function rememberWhatsappNumber(businessId: string, raw: string | undefined): Promise<string | null> {
  if (!raw?.trim()) return null;
  const digits = raw.replace(/\D/g, "");
  if (digits.length < 8 || digits.length > 15) return "Escribe tu WhatsApp con el indicativo del país, por ejemplo +57 300 123 4567";
  const owner = await prisma.membership.findFirst({ where: { businessId, role: "OWNER" }, select: { user: { select: { id: true, phone: true } } } });
  if (owner && !owner.user.phone?.trim()) {
    await prisma.user.update({ where: { id: owner.user.id }, data: { phone: `+${digits}` } });
  }
  return null;
}

/**
 * A page from a ready-made niche template (contadores, estéticas, odontólogos…): created at once,
 * with no AI, so it costs nothing and does not count against the AI limit. The owner edits it in
 * the builder afterwards.
 */
export async function createWebsiteFromTemplate(
  businessId: string,
  input: { templateId: string; name?: string; whatsappNumber?: string },
): Promise<BuilderResult<{ id: string; draft: boolean }>> {
  try {
    const session = await auth();
    if (!session?.user?.id) throw new Error("Tu sesión expiró, vuelve a iniciar sesión");
    await requireBusinessMembership(session.user.id, businessId);
    await requireActiveAccount(session.user.id, businessId);

    // An online store: its own kind of page (products, cart, payment).
    const store = storeOfCard(input.templateId);
    if (store) {
      const phoneError = await rememberWhatsappNumber(businessId, input.whatsappNumber);
      if (phoneError) return { ok: false, error: phoneError };
      const business = await prisma.business.findUniqueOrThrow({ where: { id: businessId }, select: { name: true } });
      // A store sells without WhatsApp: its number can come later, from its settings.
      const displayNumber = await resolveWhatsappNumberForBusiness(businessId).then((r) => phoneDigits(r.displayNumber) ?? "", () => "");
      const existingCount = await prisma.website.count({ where: { businessId } });
      const name = input.name?.trim().slice(0, 80) || "Tienda";
      const slug = await generateUniqueWebsiteSlug(business.name, name, existingCount === 0);
      const created = await prisma.website.create({
        data: { businessId, name, slug, pageType: "store", content: buildStoreContent(store, business), whatsappNumber: displayNumber, model: `template:${input.templateId}`, published: false },
      });
      revalidatePath(`/dashboard/businesses/${businessId}`, "layout");
      return { ok: true, id: created.id, draft: true };
    }

    // A funnel template, or a page for a kind of business.
    const funnel = getFunnelTemplate(input.templateId);
    const template = funnel ? null : getNicheTemplate(input.templateId);
    if (!funnel && !template) return { ok: false, error: "Esa plantilla ya no está disponible. Elige otra." };

    const phoneError = await rememberWhatsappNumber(businessId, input.whatsappNumber);
    if (phoneError) return { ok: false, error: phoneError };

    const ctx = await buildWebsiteV2Context(businessId);
    if (!ctx.displayNumber) {
      return { ok: false, error: "Escribe tu WhatsApp con el indicativo del país, por ejemplo +57 300 123 4567: todos los botones de la página llevan a ese número." };
    }
    const existingCount = await prisma.website.count({ where: { businessId } });
    const defaultName = funnel ? `Embudo · ${funnel.name}`.slice(0, 80) : `${template!.niche.name} · ${template!.index + 1}`;
    const name = input.name?.trim().slice(0, 80) || (existingCount === 0 && !funnel ? "Sitio principal" : defaultName);
    const content = funnel
      ? buildFunnelContent(funnel, { businessName: ctx.businessName, brandColor: ctx.brandColors?.primary })
      : buildNicheContent(template!, { businessName: ctx.businessName, brandColor: ctx.brandColors?.primary });
    const slug = await generateUniqueWebsiteSlug(ctx.businessName, name, existingCount === 0 && !funnel);
    // Every template starts as a draft: the owner sees it, edits it and publishes it from the builder.
    const draft = true;
    const created = await prisma.website.create({
      data: { businessId, name, purpose: null, designPrompt: null, slug, content, aiImageUrl: null, whatsappNumber: ctx.displayNumber, model: `template:${input.templateId}`, published: !draft },
    });
    revalidatePath(`/dashboard/businesses/${businessId}/website`);
    return { ok: true, id: created.id, draft };
  } catch (err) {
    return builderError(`createWebsiteFromTemplate(${businessId})`, err);
  }
}

/** A page that is only the owner's own HTML (uploaded as a file or pasted): "Subir mi HTML". */
export async function createHtmlWebsite(businessId: string, input: { name?: string; address?: string; html: string; whatsappNumber?: string }): Promise<BuilderResult<{ id: string }>> {
  try {
    const session = await auth();
    if (!session?.user?.id) throw new Error("Tu sesión expiró, vuelve a iniciar sesión");
    await requireBusinessMembership(session.user.id, businessId);
    await requireActiveAccount(session.user.id, businessId);

    const checked = checkUploadedHtml(input.html);
    if (!checked.ok) return { ok: false, error: checked.error };

    // The address the owner chose; empty, one is made from the names.
    const chosen = cleanAddress(input.address ?? "");
    if (input.address?.trim()) {
      const problem = addressProblem(chosen);
      if (problem) return { ok: false, error: `Dirección de la página: ${problem}` };
      if (!(await isAddressFree(chosen))) return { ok: false, error: "Esa dirección ya la usa otra página. Prueba con otra." };
    }

    const phoneError = await rememberWhatsappNumber(businessId, input.whatsappNumber);
    if (phoneError) return { ok: false, error: phoneError };

    const ctx = await buildWebsiteV2Context(businessId);
    if (!ctx.displayNumber) {
      return { ok: false, error: "Escribe tu WhatsApp con el indicativo del país, por ejemplo +57 300 123 4567: lo usamos para tus avisos y tus enlaces." };
    }
    const existingCount = await prisma.website.count({ where: { businessId } });
    const name = input.name?.trim().slice(0, 80) || "Mi página HTML";
    const content = buildHtmlPageContent({ businessName: ctx.businessName, brandColor: ctx.brandColors?.primary, html: checked.html, title: name });
    const slug = chosen || (await generateUniqueWebsiteSlug(ctx.businessName, name, false));
    const created = await prisma.website.create({
      data: { businessId, name, purpose: null, designPrompt: null, slug, content, aiImageUrl: null, whatsappNumber: ctx.displayNumber, model: "template:html" },
    });
    revalidatePath(`/dashboard/businesses/${businessId}/website`);
    return { ok: true, id: created.id };
  } catch (err) {
    return builderError(`createHtmlWebsite(${businessId})`, err);
  }
}

// ---- Saved page templates ("Guardar como plantilla") ----

const MAX_SAVED_TEMPLATES = 20;

/** A page that is (or holds) the owner's own HTML. */
function holdsOwnHtml(content: WebsiteContentV2): boolean {
  return !!content.fullHtml || content.sections.some((s) => s.type === "html");
}

/** The page without the pictures of the business it came from (photos, logo): another account must not get them. */
function withoutPrivateImages(content: WebsiteContentV2): WebsiteContentV2 {
  const copy = structuredClone(content) as WebsiteContentV2;
  for (const s of copy.sections) {
    delete s.image;
    delete s.bgImage;
    if (s.extras) s.extras = s.extras.filter((x) => x.type !== "image");
    if (s.type === "layout") for (const c of s.cells) c.items = c.items.filter((x) => x.type !== "image");
  }
  if (copy.chrome) delete copy.chrome.logo;
  return copy;
}

/** Saves a page with the owner's own HTML as a template of their account. */
export async function saveWebsiteAsTemplate(businessId: string, websiteId: string, name: string): Promise<BuilderResult<{ id: string }>> {
  try {
    const session = await auth();
    if (!session?.user?.id) throw new Error("Tu sesión expiró, vuelve a iniciar sesión");
    await requireBusinessMembership(session.user.id, businessId);
    const title = (typeof name === "string" ? name : "").replace(/\s+/g, " ").trim().slice(0, 60);
    if (!title) return { ok: false, error: "Ponle un nombre a la plantilla." };
    const website = await prisma.website.findFirst({ where: { id: websiteId, businessId } });
    if (!website) return { ok: false, error: "No encontramos esa página." };
    const parsed = WebsiteContentV2Schema.safeParse(website.content);
    if (!parsed.success || !holdsOwnHtml(parsed.data)) return { ok: false, error: "Solo se pueden guardar como plantilla las páginas con tu propio código HTML." };
    if (JSON.stringify(parsed.data).length > 400_000) return { ok: false, error: "Esa página es muy pesada para guardarla como plantilla." };
    if ((await prisma.savedPageTemplate.count({ where: { businessId } })) >= MAX_SAVED_TEMPLATES) return { ok: false, error: `Ya tienes ${MAX_SAVED_TEMPLATES} plantillas guardadas: quita alguna para guardar otra.` };
    const created = await prisma.savedPageTemplate.create({ data: { businessId, name: title, content: parsed.data } });
    revalidatePath(`/dashboard/businesses/${businessId}/website`);
    return { ok: true, id: created.id };
  } catch (err) {
    return builderError(`saveWebsiteAsTemplate(${businessId})`, err);
  }
}

/** Takes a saved template out of the library (the account that saved it, or the agency admin). */
export async function deleteSavedPageTemplate(businessId: string, templateId: string): Promise<BuilderResult<object>> {
  try {
    const session = await auth();
    if (!session?.user?.id) throw new Error("Tu sesión expiró, vuelve a iniciar sesión");
    const admin = await isAgencyAdmin(session.user.id);
    const tpl = await prisma.savedPageTemplate.findUnique({ where: { id: templateId }, select: { businessId: true, websiteId: true } });
    if (!tpl) return { ok: true };
    if (tpl.businessId !== businessId && !admin) return { ok: false, error: "No puedes quitar esa plantilla." };
    if (!admin) await requireBusinessMembership(session.user.id, tpl.businessId);
    await prisma.savedPageTemplate.delete({ where: { id: templateId } });
    // Its page does not make it again by itself. `updatedAt` stays: the page did not change.
    if (tpl.websiteId) await prisma.$executeRaw`UPDATE "Website" SET "autoTemplate" = false WHERE "id" = ${tpl.websiteId}`;
    revalidatePath(`/dashboard/businesses/${businessId}/website`);
    return { ok: true };
  } catch (err) {
    return builderError(`deleteSavedPageTemplate(${businessId})`, err);
  }
}

/** Files a saved template under a kind of business, or shows it to every account (only the agency, and only its own). */
export async function updateSavedPageTemplate(businessId: string, templateId: string, patch: { niche?: string | null; shared?: boolean }): Promise<BuilderResult<object>> {
  try {
    const session = await auth();
    if (!session?.user?.id) throw new Error("Tu sesión expiró, vuelve a iniciar sesión");
    await requireBusinessMembership(session.user.id, businessId);
    const tpl = await prisma.savedPageTemplate.findFirst({ where: { id: templateId, businessId }, select: { id: true } });
    if (!tpl) return { ok: false, error: "Esa plantilla no es de tu cuenta." };
    const data: { niche?: string | null; shared?: boolean } = {};
    if (patch.niche !== undefined) {
      if (patch.niche !== null && !NICHES.some((n) => n.id === patch.niche)) return { ok: false, error: "Ese nicho no existe." };
      data.niche = patch.niche;
    }
    if (patch.shared !== undefined) {
      if (!(await isAgencyAdmin(session.user.id)) || (await agencyBusinessId()) !== businessId) return { ok: false, error: "Solo la agencia puede mostrar una plantilla a todos." };
      data.shared = !!patch.shared;
    }
    await prisma.savedPageTemplate.update({ where: { id: templateId }, data });
    revalidatePath(`/dashboard/businesses/${businessId}/website`);
    return { ok: true };
  } catch (err) {
    return builderError(`updateSavedPageTemplate(${businessId})`, err);
  }
}

/** A new page (draft) from a saved template: the account's own, one the agency shows to everybody, or any when the agency admin asks. */
export async function createWebsiteFromSavedTemplate(businessId: string, templateId: string, input: { whatsappNumber?: string } = {}): Promise<BuilderResult<{ id: string }>> {
  try {
    const session = await auth();
    if (!session?.user?.id) throw new Error("Tu sesión expiró, vuelve a iniciar sesión");
    await requireBusinessMembership(session.user.id, businessId);
    await requireActiveAccount(session.user.id, businessId);
    const tpl = await prisma.savedPageTemplate.findUnique({ where: { id: templateId } });
    if (!tpl) return { ok: false, error: "Esa plantilla ya no está disponible." };
    if (tpl.businessId !== businessId && !tpl.shared && !(await isAgencyAdmin(session.user.id))) return { ok: false, error: "Esa plantilla no es de tu cuenta." };

    const phoneError = await rememberWhatsappNumber(businessId, input.whatsappNumber);
    if (phoneError) return { ok: false, error: phoneError };
    const ctx = await buildWebsiteV2Context(businessId);
    if (!ctx.displayNumber) {
      return { ok: false, error: "Escribe tu WhatsApp con el indicativo del país, por ejemplo +57 300 123 4567: lo usamos para tus avisos y tus enlaces." };
    }
    const parsed = WebsiteContentV2Schema.safeParse(tpl.content);
    if (!parsed.success) return { ok: false, error: "Esa plantilla ya no se puede abrir." };
    const content = tpl.businessId === businessId ? parsed.data : withoutPrivateImages(parsed.data);
    if (tpl.businessId !== businessId) {
      // Its customers must reach this account, not the one the template comes from.
      const [agendaUrl, theirs] = await Promise.all([agendaUrlForBusiness(businessId), prisma.website.findMany({ where: { businessId: tpl.businessId }, select: { slug: true, oldAddresses: { select: { slug: true } } } })]);
      const slugs = theirs.flatMap((w) => [w.slug, ...w.oldAddresses.map((o) => o.slug)]);
      for (const sec of content.sections) if (sec.type === "html") sec.code = withOwnContact(sec.code, { whatsapp: ctx.displayNumber, agendaUrl, slugs });
    }
    const name = tpl.name.slice(0, 80);
    const slug = await generateUniqueWebsiteSlug(ctx.businessName, name, false);
    const created = await prisma.website.create({
      // A draft: the owner reviews it and publishes it from the builder.
      data: { businessId, name, purpose: null, designPrompt: null, slug, content: { ...content, hidden: content.hidden ?? [] }, aiImageUrl: null, whatsappNumber: ctx.displayNumber, model: "template:saved", published: false },
    });
    revalidatePath(`/dashboard/businesses/${businessId}/website`);
    return { ok: true, id: created.id };
  } catch (err) {
    return builderError(`createWebsiteFromSavedTemplate(${businessId})`, err);
  }
}

/** A page with nothing on it, to build block by block or with the owner's own HTML. */
export async function createBlankWebsite(businessId: string, input: { name?: string; whatsappNumber?: string } = {}): Promise<BuilderResult<{ id: string }>> {
  try {
    const session = await auth();
    if (!session?.user?.id) throw new Error("Tu sesión expiró, vuelve a iniciar sesión");
    await requireBusinessMembership(session.user.id, businessId);
    await requireActiveAccount(session.user.id, businessId);

    const phoneError = await rememberWhatsappNumber(businessId, input.whatsappNumber);
    if (phoneError) return { ok: false, error: phoneError };

    const ctx = await buildWebsiteV2Context(businessId);
    if (!ctx.displayNumber) {
      return { ok: false, error: "Escribe tu WhatsApp con el indicativo del país, por ejemplo +57 300 123 4567: los botones de la página llevan a ese número." };
    }
    const existingCount = await prisma.website.count({ where: { businessId } });
    const name = input.name?.trim().slice(0, 80) || (existingCount === 0 ? "Sitio principal" : "Página en blanco");
    const content = buildBlankContent({ businessName: ctx.businessName, brandColor: ctx.brandColors?.primary });
    const slug = await generateUniqueWebsiteSlug(ctx.businessName, name, existingCount === 0);
    const created = await prisma.website.create({
      data: { businessId, name, purpose: null, designPrompt: null, slug, content, aiImageUrl: null, whatsappNumber: ctx.displayNumber, model: "template:blank" },
    });
    revalidatePath(`/dashboard/businesses/${businessId}/website`);
    return { ok: true, id: created.id };
  } catch (err) {
    return builderError(`createBlankWebsite(${businessId})`, err);
  }
}

export async function createWebsitePageV2(
  businessId: string,
  input: {
    name?: string;
    purpose?: string;
    brief?: string;
    pageType?: PageType | null;
    style?: StyleKey | null;
    ctaUrl?: string;
    // Typed in the creation studio when the business has no WhatsApp
    // connected and the owner has no phone on file yet.
    whatsappNumber?: string;
    // Brand colors picked in the studio; saved on the business for every
    // future page.
    brandPrimaryColor?: string | null;
    brandSecondaryColor?: string | null;
  },
): Promise<BuilderResult<{ id: string }>> {
  try {
    const session = await auth();
    if (!session?.user?.id) throw new Error("Tu sesión expiró, vuelve a iniciar sesión");
    await requireBusinessMembership(session.user.id, businessId);
    await requireActiveAccount(session.user.id, businessId);
    await assertWebsiteGenerationAllowed(businessId);

    const phoneError = await rememberWhatsappNumber(businessId, input.whatsappNumber);
    if (phoneError) return { ok: false, error: phoneError };

    if (input.brandPrimaryColor !== undefined || input.brandSecondaryColor !== undefined) {
      const clean = (v: string | null | undefined) => (v && HEX_COLOR.test(v) ? v.toLowerCase() : null);
      await prisma.business.update({
        where: { id: businessId },
        data: { brandPrimaryColor: clean(input.brandPrimaryColor), brandSecondaryColor: clean(input.brandSecondaryColor) },
      });
    }

    const ctx = await buildWebsiteV2Context(businessId);
    const existingCount = await prisma.website.count({ where: { businessId } });
    const name = input.name?.trim().slice(0, 80) || (existingCount === 0 ? "Sitio principal" : `Página ${existingCount + 1}`);
    const ctaUrl = input.ctaUrl && /^https?:\/\//i.test(input.ctaUrl.trim()) ? input.ctaUrl.trim() : null;

    // Showroom and Scroll Story pages are built on the hand-designed templates: the AI fills the
    // texts, the catalog supplies the products, photos and prices.
    const template = templateForPageType(input.pageType);
    if (template) {
      const showcase = await getShowcaseProducts(businessId);
      if (!showcase.some((p) => p.imageUrl)) {
        return { ok: false, error: "Para este tipo de página primero sube las fotos de tus productos (en Productos, con precio) o a tu biblioteca de fotos." };
      }
      const templateContent = await withAiUsage(businessId, "WEBSITE", () =>
        generateTemplateSite({ ...ctx, products: showcase, purpose: input.purpose?.trim() || null, designPrompt: input.brief?.trim() || null, template }),
      );
      await recordWebsiteGeneration(businessId);
      const templateSlug = await generateUniqueWebsiteSlug(ctx.businessName, name, existingCount === 0);
      const created = await prisma.website.create({
        data: {
          businessId,
          name,
          purpose: input.purpose?.trim() || null,
          designPrompt: input.brief?.trim() || null,
          slug: templateSlug,
          content: templateContent,
          aiImageUrl: null,
          whatsappNumber: ctx.displayNumber,
          model: "claude-sonnet-5",
        },
      });
      revalidatePath(`/dashboard/businesses/${businessId}/website`);
      return { ok: true, id: created.id };
    }

    const [content, aiImageUrl] = await withAiUsage(businessId, "WEBSITE", () => Promise.all([
      generateWebsiteContentV2({
        ...ctx,
        purpose: input.purpose?.trim() || null,
        designPrompt: input.brief?.trim() || null,
        pageType: input.pageType ?? null,
        style: input.style ?? null,
        ctaUrl,
      }),
      ctx.photoCount > 0 ? Promise.resolve(null) : generateHeroImage({ businessName: ctx.businessName, industry: ctx.industry, description: ctx.description }),
    ]));
    if (ctaUrl) content.heroCtaUrl = ctaUrl;
    await recordWebsiteGeneration(businessId);

    const slug = await generateUniqueWebsiteSlug(ctx.businessName, name, existingCount === 0);
    const website = await prisma.website.create({
      data: {
        businessId,
        name,
        purpose: input.purpose?.trim() || null,
        designPrompt: input.brief?.trim() || null,
        slug,
        content,
        aiImageUrl,
        whatsappNumber: ctx.displayNumber,
        model: "claude-sonnet-5",
      },
    });
    revalidatePath(`/dashboard/businesses/${businessId}/website`);
    return { ok: true, id: website.id };
  } catch (err) {
    return builderError(`createWebsitePageV2(${businessId})`, err);
  }
}

/** Chat edit on a v2 page; v1 pages are upgraded to v2 by regenerating. */
export async function applyWebsitePromptV2(
  businessId: string,
  websiteId: string,
  instruction: string,
): Promise<BuilderResult<{ content: WebsiteContentV2 }>> {
  try {
    const session = await auth();
    if (!session?.user?.id) throw new Error("Tu sesión expiró, vuelve a iniciar sesión");
    await requireBusinessMembership(session.user.id, businessId);
    const trimmed = instruction.trim().slice(0, 6000);
    if (!trimmed) throw new Error("Escribe qué cambio quieres");
    await assertWebsiteGenerationAllowed(businessId);

    const website = await prisma.website.findFirstOrThrow({ where: { id: websiteId, businessId } });
    if (isTemplateContent(website.content)) {
      const currentTemplate = parseTemplateSite(website.content);
      if (!currentTemplate) throw new Error("Esta página necesita regenerarse una vez para poder editarla");
      const catalog = await getShowcaseProducts(businessId);
      const editedTemplate = await withAiUsage(businessId, "WEBSITE", () => applyTemplateEdit(currentTemplate, trimmed, { businessName: currentTemplate.brand.name, products: catalog }));
      await recordWebsiteGeneration(businessId);
      await prisma.website.update({ where: { id: websiteId }, data: { content: editedTemplate } });
      revalidatePath(`/dashboard/businesses/${businessId}/website`);
      return { ok: true, content: editedTemplate as unknown as WebsiteContentV2 };
    }
    const current = WebsiteContentV2Schema.parse(website.content);
    const [products, library] = await Promise.all([
      getCatalogProducts(businessId),
      prisma.agentMedia.findMany({ where: { businessId, mediaType: "image" }, orderBy: { createdAt: "desc" }, take: 30, select: { url: true, label: true } }),
    ]);
    const photos = [...(website.aiImageUrl ? [{ url: website.aiImageUrl, label: "Imagen generada para la portada" }] : []), ...library];
    const updated = await withAiUsage(businessId, "WEBSITE", () => applyWebsiteEditV2(current, trimmed, products, photos));
    await recordWebsiteGeneration(businessId);
    await prisma.website.update({ where: { id: websiteId }, data: { content: updated } });
    revalidatePath(`/dashboard/businesses/${businessId}/website`);
    return { ok: true, content: updated };
  } catch (err) {
    return builderError(`applyWebsitePromptV2(${websiteId})`, err);
  }
}

/** Regenerates a page as v2 from its stored brief (also how a v1 page gets upgraded). */
export async function regenerateWebsitePageV2(businessId: string, websiteId: string, newBrief?: string | null): Promise<BuilderResult<object>> {
  try {
    const session = await auth();
    if (!session?.user?.id) throw new Error("Tu sesión expiró, vuelve a iniciar sesión");
    await requireBusinessMembership(session.user.id, businessId);
    await requireActiveAccount(session.user.id, businessId);
    await assertWebsiteGenerationAllowed(businessId);

    const found = await prisma.website.findFirstOrThrow({ where: { id: websiteId, businessId } });
    // A new prompt pasted when remaking the page replaces the saved brief.
    const briefOverride = typeof newBrief === "string" && newBrief.trim() ? newBrief.trim().slice(0, 6000) : null;
    const website = briefOverride ? { ...found, designPrompt: briefOverride } : found;
    const ctx = await buildWebsiteV2Context(businessId);
    // A page made as Showroom / Scroll Story stays on its template, including the ones saved
    // before the templates existed (they were v2 pages of the same type).
    const previousV2 = isV2Content(website.content) ? WebsiteContentV2Schema.safeParse(website.content) : null;
    const templateToKeep = isTemplateContent(website.content) ? (parseTemplateSite(website.content)?.template ?? "showroom") : previousV2?.success ? templateForPageType(previousV2.data.pageType) : null;
    if (templateToKeep) {
      const showcase = await getShowcaseProducts(businessId);
      if (!showcase.some((p) => p.imageUrl)) {
        return { ok: false, error: "Para esta página primero sube las fotos de tus productos (en Productos, con precio) o a tu biblioteca de fotos." };
      }
      const regenerated = await withAiUsage(businessId, "WEBSITE", () =>
        generateTemplateSite({ ...ctx, products: showcase, purpose: website.purpose, designPrompt: website.designPrompt, template: templateToKeep }),
      );
      await recordWebsiteGeneration(businessId);
      await prisma.website.update({ where: { id: websiteId }, data: { content: regenerated, designPrompt: website.designPrompt, whatsappNumber: ctx.displayNumber, generatedAt: new Date(), model: "claude-sonnet-5" } });
      revalidatePath(`/dashboard/businesses/${businessId}/website`);
      return { ok: true };
    }
    const previous = isV2Content(website.content) ? WebsiteContentV2Schema.safeParse(website.content) : null;
    const content = await withAiUsage(businessId, "WEBSITE", () =>
      generateWebsiteContentV2({
        ...ctx,
        purpose: website.purpose,
        designPrompt: website.designPrompt,
        pageType: previous?.success ? previous.data.pageType : null,
        style: previous?.success ? previous.data.style : null,
        ctaUrl: previous?.success ? previous.data.heroCtaUrl : null,
      }),
    );
    await recordWebsiteGeneration(businessId);
    await prisma.website.update({
      where: { id: websiteId },
      data: { content, designPrompt: website.designPrompt, whatsappNumber: ctx.displayNumber, generatedAt: new Date(), model: "claude-sonnet-5" },
    });
    revalidatePath(`/dashboard/businesses/${businessId}/website`);
    return { ok: true };
  } catch (err) {
    return builderError(`regenerateWebsitePageV2(${websiteId})`, err);
  }
}

/** Builder controls that don't need AI: style, hidden sections, order, colors, fonts. */
export async function updateWebsiteDesignV2(
  businessId: string,
  websiteId: string,
  patch: {
    style?: StyleKey;
    hidden?: number[];
    move?: { from: number; to: number };
    theme?: Partial<WebsiteContentV2["theme"]>;
    heroCtaUrl?: string | null;
    thankYouUrl?: string | null;
    sticky?: boolean;
    fullHtml?: boolean;
    motion?: boolean;
    plain?: boolean;
    /** Logo, name, colors and footer texts of the page (only what is sent changes; null/"" clears it). */
    chrome?: Partial<Record<keyof Chrome, string | null>>;
    /** Shape of all the buttons (null: the style's own). */
    btnShape?: "square" | "soft" | "round" | null;
  },
): Promise<WebsiteContentV2> {
  const session = await auth();
  if (!session?.user?.id) throw new Error("Not authenticated");
  await requireBusinessMembership(session.user.id, businessId);

  const website = await prisma.website.findFirstOrThrow({ where: { id: websiteId, businessId } });
  const current = WebsiteContentV2Schema.parse(website.content);
  const next: WebsiteContentV2 = { ...current, sections: [...current.sections], hidden: [...current.hidden] };
  if (patch.style) {
    next.style = patch.style;
    // Picking a style also brings its palette and fonts, so the change is
    // obvious; colors can still be fine-tuned right after.
    next.theme = { ...current.theme, ...STYLE_THEME[patch.style] } as WebsiteContentV2["theme"];
  }
  if (patch.theme) next.theme = { ...next.theme, ...patch.theme };
  if (patch.hidden) next.hidden = patch.hidden.filter((i) => Number.isInteger(i) && i > 0 && i < next.sections.length);
  if (patch.heroCtaUrl !== undefined) next.heroCtaUrl = patch.heroCtaUrl && /^https?:\/\//i.test(patch.heroCtaUrl) ? patch.heroCtaUrl : null;
  if (patch.thankYouUrl !== undefined) next.thankYouUrl = patch.thankYouUrl && /^https?:\/\/\S+$/i.test(patch.thankYouUrl.trim()) ? patch.thankYouUrl.trim().slice(0, 500) : null;
  if (patch.sticky !== undefined) next.sticky = patch.sticky ? true : undefined;
  if (patch.fullHtml !== undefined) next.fullHtml = patch.fullHtml ? true : undefined;
  if (patch.motion !== undefined) next.motion = patch.motion ? true : undefined;
  if (patch.plain !== undefined) next.plain = patch.plain ? true : undefined;
  if (patch.btnShape !== undefined) next.btnShape = patch.btnShape && ["square", "soft", "round"].includes(patch.btnShape) ? patch.btnShape : undefined;
  if (patch.chrome) {
    // Only the business's own pictures can be the logo: never a url typed in by the browser.
    if (patch.chrome.logo && !(await ownImageUrls(businessId, website.aiImageUrl)).has(patch.chrome.logo)) throw new Error("Esa foto ya no está en tu biblioteca");
    const merged: Record<string, unknown> = { ...(current.chrome ?? {}) };
    for (const [k, v] of Object.entries(patch.chrome)) {
      if (v === null || v === "" || v === undefined) delete merged[k];
      else merged[k] = v;
    }
    next.chrome = (Object.keys(merged).length ? merged : undefined) as WebsiteContentV2["chrome"];
  }
  if (patch.move) {
    const { from, to } = patch.move;
    // The hero always stays first.
    if (from > 0 && to > 0 && from < next.sections.length && to < next.sections.length) {
      const [moved] = next.sections.splice(from, 1);
      next.sections.splice(to, 0, moved);
      next.hidden = next.hidden.map((i) => (i === from ? to : from < to && i > from && i <= to ? i - 1 : from > to && i >= to && i < from ? i + 1 : i));
    }
  }
  const parsed = WebsiteContentV2Schema.parse(next);
  await prisma.website.update({ where: { id: websiteId }, data: { content: parsed } });
  revalidatePath(`/dashboard/businesses/${businessId}/website`);
  return parsed;
}

// ---- Click-to-edit in the builder's preview ----

/** Saves one text edited directly on the preview (see lib/websiteEdit.ts for what can be edited). */
export async function updateWebsiteTextV2(businessId: string, websiteId: string, path: string, value: string): Promise<BuilderResult<{ content: WebsiteContentV2 }>> {
  try {
    const session = await auth();
    if (!session?.user?.id) throw new Error("Tu sesión expiró, vuelve a iniciar sesión");
    await requireBusinessMembership(session.user.id, businessId);
    if (typeof path !== "string" || typeof value !== "string" || path.length > 80 || value.length > 5000) throw new Error("No se pudo guardar ese texto");

    const website = await prisma.website.findFirstOrThrow({ where: { id: websiteId, businessId } });
    const result = setTextAtPath(WebsiteContentV2Schema.parse(website.content), path, value);
    if (!result.ok) throw new Error(result.error);
    await prisma.website.update({ where: { id: websiteId }, data: { content: result.content } });
    revalidatePath(`/dashboard/businesses/${businessId}/website`);
    return { ok: true, content: result.content };
  } catch (err) {
    return builderError(`updateWebsiteTextV2(${websiteId})`, err);
  }
}

/** Saves one text edited directly on a Showroom / Scroll Story page's preview (see lib/templateSite/edit.ts). */
export async function updateTemplateSiteTextV3(businessId: string, websiteId: string, path: string, value: string): Promise<BuilderResult<{ ok: true }>> {
  try {
    const session = await auth();
    if (!session?.user?.id) throw new Error("Tu sesión expiró, vuelve a iniciar sesión");
    await requireBusinessMembership(session.user.id, businessId);
    if (typeof path !== "string" || typeof value !== "string" || path.length > 80 || value.length > 5000) throw new Error("No se pudo guardar ese texto");

    const website = await prisma.website.findFirstOrThrow({ where: { id: websiteId, businessId } });
    const current = parseTemplateSite(website.content);
    if (!current) throw new Error("Esta página necesita actualizarse.");
    const result = setTemplateTextAtPath(current, path, value);
    if (!result.ok) throw new Error(result.error);
    await prisma.website.update({ where: { id: websiteId }, data: { content: result.content } });
    revalidatePath(`/dashboard/businesses/${businessId}/website`);
    return { ok: true };
  } catch (err) {
    return builderError(`updateTemplateSiteTextV3(${websiteId})`, err);
  }
}

/** The business's own pictures a section can use: uploaded photos and product photos. */
async function ownImageUrls(businessId: string, aiImageUrl: string | null): Promise<Set<string>> {
  const [media, products] = await Promise.all([
    prisma.agentMedia.findMany({ where: { businessId, mediaType: "image" }, select: { url: true } }),
    prisma.product.findMany({ where: { businessId, OR: [{ imageUrl: { not: null } }, { galleryUrls: { isEmpty: false } }] }, select: { imageUrl: true, galleryUrls: true } }),
  ]);
  return new Set([...media.map((m) => m.url), ...products.flatMap((p) => [...(p.imageUrl ? [p.imageUrl] : []), ...p.galleryUrls]), ...(aiImageUrl ? [aiImageUrl] : [])]);
}

/** Pictures for the builder's image picker: the ones the owner uploaded and the ones of the catalog's products. */
export async function listWebsiteImagesV2(businessId: string): Promise<{ url: string; label: string; source: "subida" | "catalogo" }[]> {
  const session = await auth();
  if (!session?.user?.id) throw new Error("Not authenticated");
  await requireBusinessMembership(session.user.id, businessId);
  const [media, products] = await Promise.all([
    prisma.agentMedia.findMany({ where: { businessId, mediaType: "image" }, orderBy: { createdAt: "desc" }, take: 60, select: { url: true, label: true } }),
    prisma.product.findMany({ where: { businessId, active: true }, orderBy: { createdAt: "desc" }, take: 60, select: { name: true, imageUrl: true, galleryUrls: true } }),
  ]);
  const seen = new Set(media.map((m) => m.url));
  const catalog: { url: string; label: string; source: "catalogo" }[] = [];
  for (const p of products) {
    for (const url of [...(p.imageUrl ? [p.imageUrl] : []), ...p.galleryUrls]) {
      if (seen.has(url)) continue;
      seen.add(url);
      catalog.push({ url, label: p.name, source: "catalogo" });
    }
  }
  return [...media.map((m) => ({ ...m, source: "subida" as const })), ...catalog.slice(0, 80)];
}

/** Where a button of a page can go: the business's WhatsApp (the connected one, when there is) and its other pages. */
export async function listLinkTargets(businessId: string, websiteId: string): Promise<{ whatsapp: { number: string; connected: boolean }; pages: { name: string; url: string; agenda: boolean }[] }> {
  const session = await auth();
  if (!session?.user?.id) throw new Error("Not authenticated");
  await requireBusinessMembership(session.user.id, businessId);
  const [business, websites] = await Promise.all([
    prisma.business.findUniqueOrThrow({ where: { id: businessId }, select: { wabaPhoneNumberId: true, wabaAccessToken: true } }),
    prisma.website.findMany({ where: { businessId, published: true }, orderBy: { generatedAt: "desc" }, take: 60, select: { id: true, name: true, slug: true, pageType: true } }),
  ]);
  let number = "";
  if (business.wabaPhoneNumberId && business.wabaAccessToken) {
    try {
      number = (await fetchWhatsAppDisplayNumber({ phoneNumberId: business.wabaPhoneNumberId, accessToken: decryptSecret(business.wabaAccessToken) }))?.replace(/\D/g, "") ?? "";
    } catch (err) {
      console.error(`listLinkTargets: could not read the WhatsApp number of ${businessId}:`, err);
    }
  }
  const connected = !!number;
  if (!number) {
    const own = await prisma.website.findFirst({ where: { id: websiteId, businessId }, select: { whatsappNumber: true } });
    number = own?.whatsappNumber.replace(/\D/g, "") ?? "";
  }
  const host = process.env.APP_HOST ?? "agente.funnelslabs.app";
  return {
    whatsapp: { number, connected },
    pages: websites.filter((w) => w.id !== websiteId).map((w) => ({ name: w.name, url: `https://${host}/sitio/${w.slug}`, agenda: w.pageType === "agenda" })),
  };
}

/** Uploads a photo from the builder straight into the business's library (the same one the AI agent and the gallery use). */
export async function uploadWebsiteImageV2(businessId: string, formData: FormData): Promise<BuilderResult<{ url: string; label: string }>> {
  try {
    const session = await auth();
    if (!session?.user?.id) throw new Error("Tu sesión expiró, vuelve a iniciar sesión");
    // The photo lands in the business library the AI agent also sends from, so it takes the same permission as saveAgentMedia.
    await requireBusinessOwnerOrAdmin(session.user.id, businessId);

    const fileEntry = formData.get("file");
    const file = fileEntry instanceof File && fileEntry.size > 0 ? fileEntry : null;
    if (!file) throw new Error("Elige una foto");
    if (resolveMediaType(file.type) !== "image") throw new Error("Solo se aceptan fotos (JPG, PNG o WebP)");
    if (file.size > MAX_ATTACHMENT_BYTES.image) throw new Error(`La foto supera el máximo permitido (${maxMbFor("image")} MB)`);
    if ((await prisma.agentMedia.count({ where: { businessId } })) >= MAX_AGENT_MEDIA_PER_BUSINESS) {
      throw new Error(`Ya tienes el máximo de ${MAX_AGENT_MEDIA_PER_BUSINESS} archivos: borra alguno para subir otro.`);
    }

    const { url, size } = await uploadAttachment({ bytes: Buffer.from(await file.arrayBuffer()), filename: file.name, contentType: file.type });
    const label = (file.name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ").trim() || "Foto de la página").slice(0, 80);
    await prisma.agentMedia.create({ data: { businessId, url, mediaType: "image", filename: file.name, label, sizeBytes: size } });
    revalidatePath(`/dashboard/businesses/${businessId}`);
    return { ok: true, url, label };
  } catch (err) {
    return builderError(`uploadWebsiteImageV2(${businessId})`, err);
  }
}

const BlockOpSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("add"), type: z.enum(BLOCK_LIBRARY.map((b) => b.type) as [string, ...string[]]), at: z.number().int().optional() }),
  z.object({ kind: z.literal("duplicate"), index: z.number().int() }),
  z.object({ kind: z.literal("remove"), index: z.number().int() }),
  z.object({ kind: z.literal("move"), from: z.number().int(), to: z.number().int() }),
  z.object({ kind: z.literal("eventDate"), index: z.number().int(), date: z.string().max(40) }),
  z.object({ kind: z.literal("extras"), index: z.number().int(), extras: z.array(z.record(z.string(), z.string().max(600))).max(6) }),
  z.object({ kind: z.literal("galleryLayout"), index: z.number().int(), layout: z.enum(["grid", "mosaic", "carousel"]) }),
  z.object({ kind: z.literal("html"), index: z.number().int(), code: z.string().max(100_000), height: z.number().int().min(0).max(3000) }),
  z.object({ kind: z.literal("htmlStyle"), index: z.number().int(), textIndex: z.number().int().min(0).max(5000), text: z.string().max(2000).nullable(), from: z.number().int().min(0).max(2000), to: z.number().int().min(0).max(2000), style: z.string().max(400) }),
  z.object({ kind: z.literal("htmlMedia"), index: z.number().int(), k: z.enum(["img", "video", "bg", "before", "after"]), u: z.string().min(1).max(1500), p: z.string().max(600), t: z.string().max(1000).nullable() }),
  z.object({ kind: z.literal("htmlLink"), index: z.number().int(), u: z.string().min(1).max(1500), p: z.string().max(600), t: z.string().max(1200).nullable() }),
  z.object({ kind: z.literal("htmlText"), index: z.number().int(), textIndex: z.number().int().min(0).max(5000), text: z.string().max(2000) }),
  z.object({ kind: z.literal("videoOpts"), index: z.number().int(), opts: z.record(z.string().max(12), z.union([z.number(), z.boolean(), z.null()])) }),
  z.object({ kind: z.literal("layoutStructure"), index: z.number().int(), structure: z.string().max(8).nullable() }),
  z.object({ kind: z.literal("cellItems"), index: z.number().int(), cell: z.number().int(), items: z.array(z.unknown()).max(8) }),
  z.object({ kind: z.literal("buttonStyle"), index: z.number().int(), key: z.string().max(40), patch: z.object({ bg: z.string().max(7).nullable().optional(), color: z.string().max(7).nullable().optional(), shape: z.string().max(8).nullable().optional(), w: z.string().max(3).nullable().optional(), h: z.string().max(2).nullable().optional(), fs: z.string().max(3).nullable().optional() }) }),
  z.object({ kind: z.literal("buttonLink"), index: z.number().int(), key: z.string().max(40), url: z.string().max(300).nullable() }),
  z.object({ kind: z.literal("fieldColor"), index: z.number().int(), key: z.string().max(40), color: z.string().max(7).nullable() }),
  z.object({ kind: z.literal("look"), index: z.number().int(), patch: z.record(z.string(), z.union([z.string().max(40), z.null()])) }),
]);

/**
 * One structural change from the builder: add a block from the library,
 * duplicate, delete, move, or restyle one (see lib/websiteBlocks.ts).
 */
export async function editWebsiteBlocksV2(businessId: string, websiteId: string, rawOp: unknown): Promise<BuilderResult<{ content: WebsiteContentV2; focus: number }>> {
  try {
    const session = await auth();
    if (!session?.user?.id) throw new Error("Tu sesión expiró, vuelve a iniciar sesión");
    await requireBusinessMembership(session.user.id, businessId);
    const parsedOp = BlockOpSchema.safeParse(rawOp);
    if (!parsedOp.success) throw new Error("No se pudo hacer ese cambio.");

    const website = await prisma.website.findFirstOrThrow({ where: { id: websiteId, businessId } });
    const op = parsedOp.data as BlockOp;
    const firstProduct = op.kind === "add" && op.type === "productSpotlight" ? await prisma.product.findFirst({ where: { businessId, active: true }, orderBy: { createdAt: "asc" }, select: { id: true } }) : null;
    const stored = WebsiteContentV2Schema.parse(website.content);
    if (op.kind === "extras") {
      // A photo added inside a block must be one of the business's own (or one the block already had).
      const allowed = await ownImageUrls(businessId, website.aiImageUrl);
      for (const x of stored.sections[op.index]?.extras ?? []) if (x.type === "image") allowed.add(x.url);
      for (const x of op.extras as { type?: string; url?: string }[]) if (x.type === "image" && !(x.url && allowed.has(x.url))) throw new Error("Esa foto no está en tu biblioteca: súbela primero.");
    }
    if (op.kind === "cellItems") {
      // A photo put in a column must be one of the business's own (or one the column already had).
      const allowed = await ownImageUrls(businessId, website.aiImageUrl);
      const sec = stored.sections[op.index];
      if (sec?.type === "layout") for (const c of sec.cells) for (const x of c.items) if (x.type === "image") allowed.add(x.url);
      for (const x of op.items as { type?: string; url?: string }[]) if (x?.type === "image" && !(x.url && allowed.has(x.url))) throw new Error("Esa foto no está en tu biblioteca: súbela primero.");
    }
    const result = applyBlockOp(stored, op, { firstProductId: firstProduct?.id ?? null });
    if (!result.ok) throw new Error(result.error);
    await prisma.website.update({ where: { id: websiteId }, data: { content: result.content } });
    revalidatePath(`/dashboard/businesses/${businessId}/website`);
    return { ok: true, content: result.content, focus: result.focus };
  } catch (err) {
    return builderError(`editWebsiteBlocksV2(${websiteId})`, err);
  }
}

/**
 * Undo / redo: puts back a version of the page the builder had before. The
 * browser sends the whole content, so it is validated like any other and its
 * pictures must be ones the page already used or the business owns.
 */
export async function restoreWebsiteContentV2(businessId: string, websiteId: string, raw: unknown): Promise<BuilderResult<{ content: WebsiteContentV2 }>> {
  try {
    const session = await auth();
    if (!session?.user?.id) throw new Error("Tu sesión expiró, vuelve a iniciar sesión");
    await requireBusinessMembership(session.user.id, businessId);
    if (JSON.stringify(raw ?? null).length > 300_000) throw new Error("No se pudo deshacer ese cambio.");
    const parsed = WebsiteContentV2Schema.safeParse(raw);
    if (!parsed.success || parsed.data.sections[0]?.type !== "hero" || parsed.data.sections.length > MAX_SECTIONS) throw new Error("No se pudo deshacer ese cambio.");

    const website = await prisma.website.findFirstOrThrow({ where: { id: websiteId, businessId } });
    const allowed = await ownImageUrls(businessId, website.aiImageUrl);
    const stored = WebsiteContentV2Schema.parse(website.content);
    for (const s of stored.sections) for (const u of [s.image, s.bgImage]) if (u) allowed.add(u);
    for (const s of parsed.data.sections) for (const u of [s.image, s.bgImage]) if (u && !allowed.has(u)) throw new Error("Una foto de esa versión ya no está en tu biblioteca.");

    const content = { ...parsed.data, hidden: parsed.data.hidden.filter((i) => i > 0 && i < parsed.data.sections.length) };
    await prisma.website.update({ where: { id: websiteId }, data: { content } });
    revalidatePath(`/dashboard/businesses/${businessId}/website`);
    return { ok: true, content };
  } catch (err) {
    return builderError(`restoreWebsiteContentV2(${websiteId})`, err);
  }
}

/** Puts one of the business's own pictures on a section (as its photo or as its background), or clears it. */
export async function setWebsiteSectionImageV2(
  businessId: string,
  websiteId: string,
  index: number,
  field: SectionImageField,
  url: string | null,
): Promise<BuilderResult<{ content: WebsiteContentV2 }>> {
  try {
    const session = await auth();
    if (!session?.user?.id) throw new Error("Tu sesión expiró, vuelve a iniciar sesión");
    await requireBusinessMembership(session.user.id, businessId);
    if (field !== "image" && field !== "bgImage") throw new Error("No se pudo cambiar la imagen");

    const website = await prisma.website.findFirstOrThrow({ where: { id: websiteId, businessId } });
    // Only the business's own pictures: never a url typed in by the browser.
    if (url && !(await ownImageUrls(businessId, website.aiImageUrl)).has(url)) throw new Error("Esa foto ya no está en tu biblioteca");
    const next = setSectionImage(WebsiteContentV2Schema.parse(website.content), index, field, url);
    if (!next) throw new Error("No se pudo cambiar la imagen de esa sección");
    await prisma.website.update({ where: { id: websiteId }, data: { content: next } });
    revalidatePath(`/dashboard/businesses/${businessId}/website`);
    return { ok: true, content: next };
  } catch (err) {
    return builderError(`setWebsiteSectionImageV2(${websiteId})`, err);
  }
}

export type UpdateTrackingResult =
  | { ok: true; metaPixelId: string | null; googleTagId: string | null }
  | { ok: false; error: string };

/**
 * Saves the Meta Pixel / Google tag ids for one public page. Only ids are
 * accepted — the page adds the standard snippets itself (lib/siteTracking.ts).
 */
export async function updateWebsiteTracking(businessId: string, websiteId: string, formData: FormData): Promise<UpdateTrackingResult> {
  const session = await auth();
  if (!session?.user?.id) return { ok: false, error: "Inicia sesión de nuevo" };
  await requireBusinessMembership(session.user.id, businessId);

  const rawPixel = String(formData.get("metaPixelId") ?? "").trim();
  const rawGoogle = String(formData.get("googleTagId") ?? "").trim();
  const metaPixelId = rawPixel ? cleanMetaPixelId(rawPixel) : null;
  const googleTagId = rawGoogle ? cleanGoogleTagId(rawGoogle) : null;
  if (rawPixel && !metaPixelId) {
    return { ok: false, error: "El ID del Píxel de Meta son solo números (ej: 1234567890123456). Lo encuentras en Administrador de eventos." };
  }
  if (rawGoogle && !googleTagId) {
    return { ok: false, error: "El ID de Google empieza por G- (Analytics) o AW- (Google Ads), ej: G-ABC123XYZ." };
  }

  await prisma.website.update({ where: { id: websiteId, businessId }, data: { metaPixelId, googleTagId } });
  return { ok: true, metaPixelId, googleTagId };
}
