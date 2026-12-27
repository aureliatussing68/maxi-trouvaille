import { randomUUID } from "node:crypto";
import { promises as fs } from "fs";
import path from "path";
import postgres from "postgres";

/**
 * Champs de service client assiste. TOUS OPTIONNELS : un message enregistre
 * avant l'activation de la fonctionnalite reste parfaitement valide.
 */
export type ProductMessageSupport = {
  supportCategory?: string;
  supportStatus?: string;
  supportDraft?: string;
  supportDraftSource?: string;
  supportDraftModel?: string;
  supportReason?: string;
  supportDraftAt?: string;
  supportSentAt?: string;
};

export type ProductMessage = {
  id: string;
  customerName: string;
  customerEmail: string;
  message: string;
  productId: string;
  productName: string;
  productPrice: number;
  productUrl: string;
  createdAt: string;
} & ProductMessageSupport;

export type ProductMessageInput = Omit<
  ProductMessage,
  "id" | "createdAt" | keyof ProductMessageSupport
>;

type ProductMessageRow = {
  id: string;
  customer_name: string;
  customer_email: string;
  message: string;
  product_id: string;
  product_name: string;
  product_price: number | string;
  product_url: string | null;
  created_at: Date | string;
  support_category: string | null;
  support_status: string | null;
  support_draft: string | null;
  support_draft_source: string | null;
  support_draft_model: string | null;
  support_reason: string | null;
  support_draft_at: Date | string | null;
  support_sent_at: Date | string | null;
};

const localMessagesPath = path.join(process.cwd(), "data", "product-messages.json");
const duplicateWindowMs = 120_000;

let sqlClient: ReturnType<typeof postgres> | null = null;
let schemaReady: Promise<void> | null = null;

function getDatabaseUrl() {
  return (
    process.env.PRODUCT_MESSAGES_DATABASE_URL?.trim() ||
    process.env.PRODUCT_STATS_DATABASE_URL?.trim() ||
    process.env.POSTGRES_URL?.trim() ||
    process.env.DATABASE_URL?.trim() ||
    ""
  );
}

function getSqlClient() {
  const databaseUrl = getDatabaseUrl();

  if (!databaseUrl) {
    if (process.env.NODE_ENV === "development" && !process.env.VERCEL && !process.env.VERCEL_ENV) {
      return null;
    }
    throw new Error("Stockage PostgreSQL des messages non configuré.");
  }

  sqlClient ??= postgres(databaseUrl, {
    max: 1,
    idle_timeout: 20,
    connect_timeout: 10,
    prepare: false,
    onnotice: () => {},
  });

  return sqlClient;
}

async function ensureMessagesSchema() {
  const sql = getSqlClient();
  if (!sql) {
    return;
  }

  schemaReady ??= sql.begin(async (tx) => {
    // Deux instances peuvent démarrer en même temps sur une base neuve.
    await tx`SELECT pg_advisory_xact_lock(81173, 1)`;
    await tx`
      CREATE TABLE IF NOT EXISTS product_messages (
        id text PRIMARY KEY,
        customer_name text NOT NULL,
        customer_email text NOT NULL,
        message text NOT NULL,
        product_id text NOT NULL,
        product_name text NOT NULL,
        product_price integer NOT NULL DEFAULT 0 CHECK (product_price >= 0),
        product_url text NOT NULL DEFAULT '',
        created_at timestamptz NOT NULL DEFAULT now()
      )
    `;

    // CREATE TABLE IF NOT EXISTS n'ajoute jamais de colonne a une table deja
    // creee : les colonnes de service client doivent etre ajoutees a part,
    // sinon l'INSERT casse en production sur une base existante.
    await tx`
      ALTER TABLE product_messages
        ADD COLUMN IF NOT EXISTS support_category text,
        ADD COLUMN IF NOT EXISTS support_status text,
        ADD COLUMN IF NOT EXISTS support_draft text,
        ADD COLUMN IF NOT EXISTS support_draft_source text,
        ADD COLUMN IF NOT EXISTS support_draft_model text,
        ADD COLUMN IF NOT EXISTS support_reason text,
        ADD COLUMN IF NOT EXISTS support_draft_at timestamptz,
        ADD COLUMN IF NOT EXISTS support_sent_at timestamptz
    `;
    await tx`
      CREATE INDEX IF NOT EXISTS product_messages_created_at_idx
      ON product_messages (created_at DESC)
    `;
  }).catch((error) => {
    // Un premier échec de connexion ne doit pas bloquer toute l'instance.
    schemaReady = null;
    throw error;
  });

  await schemaReady;
}

function cleanText(value: unknown, maxLength: number) {
  return String(value ?? "").trim().slice(0, maxLength);
}

// Les anciens formulaires acceptaient une URL arbitraire. Ne jamais en faire
// un lien externe dans la boîte de réception ou la réponse de l'administrateur.
function safeProductUrl(value: string | null) {
  const localPath = value?.match(/^(?:https:\/\/(?:www\.)?maxitrouvaille\.fr)?\/((?:produit|demande-prix)\/[a-z0-9_-]+)$/i)?.[1];
  return localPath ? `https://maxitrouvaille.fr/${localPath}` : "";
}

function normalizeDate(input: Date | string) {
  return input instanceof Date ? input.toISOString() : new Date(input).toISOString();
}

function optionalText(value: unknown, maxLength: number) {
  if (typeof value !== "string") {
    return undefined;
  }

  const cleaned = value.trim().slice(0, maxLength);
  return cleaned || undefined;
}

function optionalDate(input: Date | string | null | undefined) {
  if (!input) {
    return undefined;
  }

  const parsed = input instanceof Date ? input : new Date(input);
  return Number.isNaN(parsed.getTime()) ? undefined : parsed.toISOString();
}

/**
 * Lecture des champs de service client. Ils sont toujours facultatifs :
 * jamais de rejet ni de valeur par defaut inventee.
 */
function readSupportFields(source: Partial<ProductMessageSupport>): ProductMessageSupport {
  return {
    supportCategory: optionalText(source.supportCategory, 40),
    supportStatus: optionalText(source.supportStatus, 40),
    supportDraft: optionalText(source.supportDraft, 4000),
    supportDraftSource: optionalText(source.supportDraftSource, 40),
    supportDraftModel: optionalText(source.supportDraftModel, 80),
    supportReason: optionalText(source.supportReason, 500),
    supportDraftAt: optionalText(source.supportDraftAt, 40),
    supportSentAt: optionalText(source.supportSentAt, 40),
  };
}

function mapRow(row: ProductMessageRow): ProductMessage {
  return {
    id: row.id,
    customerName: cleanText(row.customer_name, 120),
    customerEmail: cleanText(row.customer_email, 180),
    message: cleanText(row.message, 2000),
    productId: cleanText(row.product_id, 120),
    productName: cleanText(row.product_name, 220),
    productPrice: Math.max(0, Math.trunc(Number(row.product_price)) || 0),
    productUrl: safeProductUrl(row.product_url),
    createdAt: normalizeDate(row.created_at),
    ...supportFieldsFromRow(row),
  };
}

function supportFieldsFromRow(row: ProductMessageRow): ProductMessageSupport {
  return {
    supportCategory: optionalText(row.support_category, 40),
    supportStatus: optionalText(row.support_status, 40),
    supportDraft: optionalText(row.support_draft, 4000),
    supportDraftSource: optionalText(row.support_draft_source, 40),
    supportDraftModel: optionalText(row.support_draft_model, 80),
    supportReason: optionalText(row.support_reason, 500),
    supportDraftAt: optionalDate(row.support_draft_at),
    supportSentAt: optionalDate(row.support_sent_at),
  };
}

function sanitizeMessage(input: unknown): ProductMessage[] {
  if (!Array.isArray(input)) {
    return [];
  }

  return input.flatMap((item): ProductMessage[] => {
    if (!item || typeof item !== "object") {
      return [];
    }

    const maybeMessage = item as Partial<ProductMessage>;
    if (
      typeof maybeMessage.id !== "string" ||
      typeof maybeMessage.customerName !== "string" ||
      typeof maybeMessage.customerEmail !== "string" ||
      typeof maybeMessage.message !== "string" ||
      typeof maybeMessage.productId !== "string" ||
      typeof maybeMessage.productName !== "string" ||
      typeof maybeMessage.productUrl !== "string" ||
      typeof maybeMessage.createdAt !== "string"
    ) {
      return [];
    }

    return [
      {
        id: maybeMessage.id,
        customerName: cleanText(maybeMessage.customerName, 120),
        customerEmail: cleanText(maybeMessage.customerEmail, 180),
        message: cleanText(maybeMessage.message, 2000),
        productId: cleanText(maybeMessage.productId, 120),
        productName: cleanText(maybeMessage.productName, 220),
        productPrice: Math.max(0, Math.trunc(Number(maybeMessage.productPrice)) || 0),
        productUrl: safeProductUrl(maybeMessage.productUrl),
        createdAt: maybeMessage.createdAt,
        ...readSupportFields(maybeMessage),
      },
    ];
  });
}

async function readLocalMessages() {
  let content: string;
  try {
    content = await fs.readFile(localMessagesPath, "utf8");
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return [];
    throw error;
  }

  const parsed: unknown = JSON.parse(content);
  const messages = sanitizeMessage(parsed);
  if (!Array.isArray(parsed) || parsed.length !== messages.length) {
    throw new Error("Fichier local de messages invalide.");
  }
  return messages;
}

// Compatibilité avec le fichier de développement uniquement. Les éditions
// sont sérialisées et le remplacement est atomique, même en cas d'erreur.
let localWrites = Promise.resolve();

function editLocalMessages(
  edit: (messages: ProductMessage[]) => ProductMessage | null,
) {
  const operation = localWrites.then(async () => {
    const directory = path.dirname(localMessagesPath);
    await fs.mkdir(directory, { recursive: true });
    const pending = path.join(directory, "tmp-product-messages.json");
    // Ouverture exclusive pour éviter d'écraser une autre instance locale.
    const file = await fs.open(pending, "wx", 0o600);
    let replaced = false;
    try {
      const messages = await readLocalMessages();
      const result = edit(messages);
      if (result) {
        await file.writeFile(JSON.stringify(messages, null, 2), "utf8");
        await file.close();
        await fs.rename(pending, localMessagesPath);
        replaced = true;
      }
      return result;
    } finally {
      if (!replaced) {
        await file.close();
        await fs.rm(pending, { force: true });
      }
    }
  });
  localWrites = operation.then(() => undefined, () => undefined);
  return operation;
}

export async function readProductMessages() {
  const sql = getSqlClient();

  if (sql) {
    await ensureMessagesSchema();
    const rows = await sql<ProductMessageRow[]>`
      SELECT
        id,
        customer_name,
        customer_email,
        message,
        product_id,
        product_name,
        product_price,
        product_url,
        created_at,
        support_category,
        support_status,
        support_draft,
        support_draft_source,
        support_draft_model,
        support_reason,
        support_draft_at,
        support_sent_at
      FROM product_messages
      ORDER BY created_at DESC
    `;

    return rows.map(mapRow);
  }

  return readLocalMessages();
}

// null signifie qu'une demande identique vient déjà d'être validée.
// Dans ce cas, l'appelant confirme la réception sans relancer l'alerte.
export async function createProductMessage(input: ProductMessageInput) {
  const message: ProductMessage = {
    ...input,
    productUrl: safeProductUrl(input.productUrl),
    id: `msg_${randomUUID()}`,
    createdAt: new Date().toISOString(),
  };

  const sql = getSqlClient();

  if (sql) {
    await ensureMessagesSchema();
    return sql.begin(async (tx) => {
      // Ce verrou ne couvre que les demandes pour ce produit et ce courriel.
      // La relecture se fait après son acquisition, y compris entre instances.
      const key = `${message.productId}:${message.customerEmail}`;
      await tx`SELECT pg_advisory_xact_lock(81174, hashtext(${key}))`;
      const [existing] = await tx`
        SELECT id FROM product_messages
        WHERE created_at >= now() - ${duplicateWindowMs} * interval '1 millisecond'
          AND product_id = ${message.productId}
          AND customer_email = ${message.customerEmail}
          AND customer_name = ${message.customerName}
          AND message = ${message.message}
        LIMIT 1
      `;
      if (existing) return null;

      const [saved] = await tx<{ id: string }[]>`
        INSERT INTO product_messages (
          id, customer_name, customer_email, message, product_id,
          product_name, product_price, product_url, created_at
        )
        VALUES (
          ${message.id}, ${message.customerName}, ${message.customerEmail},
          ${message.message}, ${message.productId}, ${message.productName},
          ${message.productPrice}, ${message.productUrl}, now()
        )
        RETURNING id
      `;
      if (saved?.id !== message.id) throw new Error("Échec du stockage du message.");
      return message;
    });
  }

  return editLocalMessages((messages) => {
    const duplicate = messages.some((entry) =>
      Date.parse(entry.createdAt) >= Date.now() - duplicateWindowMs &&
      entry.productId === message.productId &&
      entry.customerEmail === message.customerEmail &&
      entry.customerName === message.customerName &&
      entry.message === message.message
    );
    if (duplicate) return null;
    messages.unshift(message);
    return message;
  });
}

/**
 * Met a jour uniquement les champs de service client d'un message.
 * Les champs absents du patch sont conserves tels quels.
 * Rend null si le message n'existe pas.
 */
export async function updateProductMessageSupport(
  id: string,
  patch: ProductMessageSupport,
  onlyIfUntouched = false,
): Promise<ProductMessage | null> {
  const messageId = cleanText(id, 120);
  if (!messageId) {
    return null;
  }

  const support = readSupportFields(patch);
  const sql = getSqlClient();

  if (sql) {
    await ensureMessagesSchema();
    const rows = await sql<ProductMessageRow[]>`
      UPDATE product_messages
      SET
        support_category = COALESCE(${support.supportCategory ?? null}::text, support_category),
        support_status = COALESCE(${support.supportStatus ?? null}::text, support_status),
        support_draft = COALESCE(${support.supportDraft ?? null}::text, support_draft),
        support_draft_source = COALESCE(${support.supportDraftSource ?? null}::text, support_draft_source),
        support_draft_model = COALESCE(${support.supportDraftModel ?? null}::text, support_draft_model),
        support_reason = COALESCE(${support.supportReason ?? null}::text, support_reason),
        support_draft_at = COALESCE(${support.supportDraftAt ?? null}::timestamptz, support_draft_at),
        support_sent_at = COALESCE(${support.supportSentAt ?? null}::timestamptz, support_sent_at)
      WHERE id = ${messageId}
        AND (NOT ${onlyIfUntouched}::boolean OR (
          support_status IS NULL AND support_draft IS NULL AND support_sent_at IS NULL
        ))
      RETURNING
        id,
        customer_name,
        customer_email,
        message,
        product_id,
        product_name,
        product_price,
        product_url,
        created_at,
        support_category,
        support_status,
        support_draft,
        support_draft_source,
        support_draft_model,
        support_reason,
        support_draft_at,
        support_sent_at
    `;

    return rows[0] ? mapRow(rows[0]) : null;
  }

  return editLocalMessages((messages) => {
    const updated = messages.find((entry) => entry.id === messageId);
    if (!updated) return null;
    if (onlyIfUntouched && (updated.supportStatus || updated.supportDraft || updated.supportSentAt)) {
      return null;
    }

    for (const [key, value] of Object.entries(support)) {
      if (value !== undefined) {
        (updated as Record<string, unknown>)[key] = value;
      }
    }
    return updated;
  });
}
