import { eq, desc } from "drizzle-orm";
import { quotes, type Quote, type InsertQuote } from "@shared/schema";

// ── Database setup ────────────────────────────────────────────────────────────
// Uses Postgres (Neon) in production via DATABASE_URL, SQLite in development.

let db: any;

async function getDb() {
  if (db) return db;

  if (process.env.DATABASE_URL) {
    // Neon Postgres (production)
    const { neon } = await import("@neondatabase/serverless");
    const { drizzle } = await import("drizzle-orm/neon-http");
    const sql = neon(process.env.DATABASE_URL);
    db = drizzle(sql);
    // Ensure table exists
    await sql`
      CREATE TABLE IF NOT EXISTS quotes (
        id SERIAL PRIMARY KEY,
        quote_id TEXT NOT NULL UNIQUE,
        status TEXT NOT NULL DEFAULT 'Draft',
        named_insured TEXT NOT NULL DEFAULT '',
        dba TEXT NOT NULL DEFAULT '',
        entity_type TEXT NOT NULL DEFAULT '',
        mailing_address TEXT NOT NULL DEFAULT '',
        effective_date TEXT NOT NULL DEFAULT '',
        assigned_producer TEXT NOT NULL DEFAULT '',
        contact_name TEXT NOT NULL DEFAULT '',
        phone TEXT NOT NULL DEFAULT '',
        email TEXT NOT NULL DEFAULT '',
        owners TEXT NOT NULL DEFAULT '[]',
        physical_address TEXT NOT NULL DEFAULT '',
        owner_or_tenant TEXT NOT NULL DEFAULT '',
        year_built INTEGER,
        sqft INTEGER,
        patio_sqft INTEGER,
        construction_type TEXT NOT NULL DEFAULT '',
        sprinklered BOOLEAN NOT NULL DEFAULT false,
        building_limit REAL,
        tenant_improvements REAL,
        bpp_limit REAL,
        alarm_type TEXT NOT NULL DEFAULT '',
        has_cameras BOOLEAN NOT NULL DEFAULT false,
        camera_retention TEXT NOT NULL DEFAULT '',
        roof_updated INTEGER,
        plumbing_updated INTEGER,
        electrical_updated INTEGER,
        hvac_updated INTEGER,
        operations_desc TEXT NOT NULL DEFAULT '',
        hours_of_operation TEXT NOT NULL DEFAULT '',
        annual_food_sales REAL,
        annual_liquor_sales REAL,
        other_sales REAL,
        ft_employees INTEGER,
        pt_employees INTEGER,
        catering BOOLEAN NOT NULL DEFAULT false,
        catering_pct INTEGER,
        delivery BOOLEAN NOT NULL DEFAULT false,
        third_party_delivery BOOLEAN NOT NULL DEFAULT false,
        has_fryer BOOLEAN NOT NULL DEFAULT false,
        num_fryers INTEGER,
        solid_fuel_cooking BOOLEAN NOT NULL DEFAULT false,
        drink_specials BOOLEAN NOT NULL DEFAULT false,
        bottle_service BOOLEAN NOT NULL DEFAULT false,
        bottle_service_by TEXT NOT NULL DEFAULT '',
        has_security BOOLEAN NOT NULL DEFAULT false,
        has_entertainment BOOLEAN NOT NULL DEFAULT false,
        ent_dj BOOLEAN NOT NULL DEFAULT false,
        ent_karaoke BOOLEAN NOT NULL DEFAULT false,
        ent_live_bands BOOLEAN NOT NULL DEFAULT false,
        ent_other TEXT NOT NULL DEFAULT '',
        wants_wc BOOLEAN NOT NULL DEFAULT false,
        tax_id TEXT NOT NULL DEFAULT '',
        payroll REAL,
        coverages TEXT NOT NULL DEFAULT '{}',
        has_losses BOOLEAN NOT NULL DEFAULT false,
        losses TEXT NOT NULL DEFAULT '[]',
        internal_notes TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL DEFAULT '',
        updated_at TEXT NOT NULL DEFAULT ''
      )
    `;
  } else {
    // SQLite (development)
    const Database = (await import("better-sqlite3")).default;
    const { drizzle } = await import("drizzle-orm/better-sqlite3");
    const sqlite = new Database("bri_quotes.db");
    db = drizzle(sqlite);
    sqlite.exec(`
      CREATE TABLE IF NOT EXISTS quotes (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        quote_id TEXT NOT NULL UNIQUE,
        status TEXT NOT NULL DEFAULT 'Draft',
        named_insured TEXT NOT NULL DEFAULT '',
        dba TEXT NOT NULL DEFAULT '',
        entity_type TEXT NOT NULL DEFAULT '',
        mailing_address TEXT NOT NULL DEFAULT '',
        effective_date TEXT NOT NULL DEFAULT '',
        assigned_producer TEXT NOT NULL DEFAULT '',
        contact_name TEXT NOT NULL DEFAULT '',
        phone TEXT NOT NULL DEFAULT '',
        email TEXT NOT NULL DEFAULT '',
        owners TEXT NOT NULL DEFAULT '[]',
        physical_address TEXT NOT NULL DEFAULT '',
        owner_or_tenant TEXT NOT NULL DEFAULT '',
        year_built INTEGER,
        sqft INTEGER,
        patio_sqft INTEGER,
        construction_type TEXT NOT NULL DEFAULT '',
        sprinklered INTEGER NOT NULL DEFAULT 0,
        building_limit REAL,
        tenant_improvements REAL,
        bpp_limit REAL,
        alarm_type TEXT NOT NULL DEFAULT '',
        has_cameras INTEGER NOT NULL DEFAULT 0,
        camera_retention TEXT NOT NULL DEFAULT '',
        roof_updated INTEGER,
        plumbing_updated INTEGER,
        electrical_updated INTEGER,
        hvac_updated INTEGER,
        operations_desc TEXT NOT NULL DEFAULT '',
        hours_of_operation TEXT NOT NULL DEFAULT '',
        annual_food_sales REAL,
        annual_liquor_sales REAL,
        other_sales REAL,
        ft_employees INTEGER,
        pt_employees INTEGER,
        catering INTEGER NOT NULL DEFAULT 0,
        catering_pct INTEGER,
        delivery INTEGER NOT NULL DEFAULT 0,
        third_party_delivery INTEGER NOT NULL DEFAULT 0,
        has_fryer INTEGER NOT NULL DEFAULT 0,
        num_fryers INTEGER,
        solid_fuel_cooking INTEGER NOT NULL DEFAULT 0,
        drink_specials INTEGER NOT NULL DEFAULT 0,
        bottle_service INTEGER NOT NULL DEFAULT 0,
        bottle_service_by TEXT NOT NULL DEFAULT '',
        has_security INTEGER NOT NULL DEFAULT 0,
        has_entertainment INTEGER NOT NULL DEFAULT 0,
        ent_dj INTEGER NOT NULL DEFAULT 0,
        ent_karaoke INTEGER NOT NULL DEFAULT 0,
        ent_live_bands INTEGER NOT NULL DEFAULT 0,
        ent_other TEXT NOT NULL DEFAULT '',
        wants_wc INTEGER NOT NULL DEFAULT 0,
        tax_id TEXT NOT NULL DEFAULT '',
        payroll REAL,
        coverages TEXT NOT NULL DEFAULT '{}',
        has_losses INTEGER NOT NULL DEFAULT 0,
        losses TEXT NOT NULL DEFAULT '[]',
        internal_notes TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL DEFAULT '',
        updated_at TEXT NOT NULL DEFAULT ''
      )
    `);
  }
  return db;
}

async function generateQuoteId(): Promise<string> {
  const d = await getDb();
  const year = new Date().getFullYear();
  const rows = await d.select({ quoteId: quotes.quoteId }).from(quotes);
  const thisYear = rows.filter((r: any) => r.quoteId.startsWith(`BRI-${year}-`));
  let maxNum = 0;
  for (const r of thisYear) {
    const parts = r.quoteId.split("-");
    const num = parseInt(parts[2] || "0", 10);
    if (num > maxNum) maxNum = num;
  }
  const next = String(maxNum + 1).padStart(5, "0");
  return `BRI-${year}-${next}`;
}

export interface IStorage {
  createQuote(data: Partial<InsertQuote>): Promise<Quote>;
  getQuote(id: number): Promise<Quote | undefined>;
  getAllQuotes(): Promise<Quote[]>;
  updateQuote(id: number, data: Partial<InsertQuote>): Promise<Quote | undefined>;
  deleteQuote(id: number): Promise<void>;
}

export const storage: IStorage = {
  async createQuote(data) {
    const d = await getDb();
    const now = new Date().toISOString();
    const quoteId = await generateQuoteId();
    const result = await d.insert(quotes).values({
      ...data,
      quoteId,
      status: "Draft",
      createdAt: now,
      updatedAt: now,
    } as any).returning();
    return (Array.isArray(result) ? result[0] : result) as Quote;
  },

  async getQuote(id) {
    const d = await getDb();
    const result = await d.select().from(quotes).where(eq(quotes.id, id));
    return (Array.isArray(result) ? result[0] : result) as Quote | undefined;
  },

  async getAllQuotes() {
    const d = await getDb();
    return d.select().from(quotes).orderBy(desc(quotes.id)) as Promise<Quote[]>;
  },

  async updateQuote(id, data) {
    const d = await getDb();
    const now = new Date().toISOString();
    const result = await d.update(quotes)
      .set({ ...data, updatedAt: now } as any)
      .where(eq(quotes.id, id))
      .returning();
    return (Array.isArray(result) ? result[0] : result) as Quote | undefined;
  },

  async deleteQuote(id) {
    const d = await getDb();
    await d.delete(quotes).where(eq(quotes.id, id));
  },
};
