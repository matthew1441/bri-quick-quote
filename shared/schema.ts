import { sqliteTable, text, integer, real } from "drizzle-orm/sqlite-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

// ── Quotes (master record) ──────────────────────────────────────────────────
export const quotes = sqliteTable("quotes", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  quoteId: text("quote_id").notNull().unique(), // BRI-2026-00001
  status: text("status").notNull().default("Draft"), // Draft | In Progress | Submitted | Quoted | Bound | Declined

  // Step 1 - Business Basics
  namedInsured: text("named_insured").notNull().default(""),
  dba: text("dba").notNull().default(""),
  entityType: text("entity_type").notNull().default(""),
  mailingAddress: text("mailing_address").notNull().default(""),
  effectiveDate: text("effective_date").notNull().default(""),
  assignedProducer: text("assigned_producer").notNull().default(""),

  // Step 2 - Contact & Ownership
  contactName: text("contact_name").notNull().default(""),
  phone: text("phone").notNull().default(""),
  email: text("email").notNull().default(""),
  // Owners stored as JSON array
  owners: text("owners").notNull().default("[]"),

  // Step 3 - Location & Building
  physicalAddress: text("physical_address").notNull().default(""),
  ownerOrTenant: text("owner_or_tenant").notNull().default(""),
  yearBuilt: integer("year_built"),
  sqft: integer("sqft"),
  patioSqft: integer("patio_sqft"),
  constructionType: text("construction_type").notNull().default(""),
  sprinklered: integer("sprinklered", { mode: "boolean" }).notNull().default(false),
  buildingLimit: real("building_limit"),
  tenantImprovements: real("tenant_improvements"),
  bppLimit: real("bpp_limit"),
  alarmType: text("alarm_type").notNull().default(""),
  hasCameras: integer("has_cameras", { mode: "boolean" }).notNull().default(false),
  cameraRetention: text("camera_retention").notNull().default(""),
  roofUpdated: integer("roof_updated"),
  plumbingUpdated: integer("plumbing_updated"),
  electricalUpdated: integer("electrical_updated"),
  hvacUpdated: integer("hvac_updated"),

  // Step 4 - Operations & Exposures
  operationsDesc: text("operations_desc").notNull().default(""),
  hoursOfOperation: text("hours_of_operation").notNull().default(""),
  annualFoodSales: real("annual_food_sales"),
  annualLiquorSales: real("annual_liquor_sales"),
  otherSales: real("other_sales"),
  ftEmployees: integer("ft_employees"),
  ptEmployees: integer("pt_employees"),
  catering: integer("catering", { mode: "boolean" }).notNull().default(false),
  cateringPct: integer("catering_pct"),
  delivery: integer("delivery", { mode: "boolean" }).notNull().default(false),
  thirdPartyDelivery: integer("third_party_delivery", { mode: "boolean" }).notNull().default(false),
  hasFryer: integer("has_fryer", { mode: "boolean" }).notNull().default(false),
  numFryers: integer("num_fryers"),
  solidFuelCooking: integer("solid_fuel_cooking", { mode: "boolean" }).notNull().default(false),
  drinkSpecials: integer("drink_specials", { mode: "boolean" }).notNull().default(false),
  bottleService: integer("bottle_service", { mode: "boolean" }).notNull().default(false),
  bottleServiceBy: text("bottle_service_by").notNull().default(""),
  hasSecurity: integer("has_security", { mode: "boolean" }).notNull().default(false),
  hasEntertainment: integer("has_entertainment", { mode: "boolean" }).notNull().default(false),
  entDj: integer("ent_dj", { mode: "boolean" }).notNull().default(false),
  entKaraoke: integer("ent_karaoke", { mode: "boolean" }).notNull().default(false),
  entLiveBands: integer("ent_live_bands", { mode: "boolean" }).notNull().default(false),
  entOther: text("ent_other").notNull().default(""),

  // Step 5 - Workers Comp (optional)
  wantsWc: integer("wants_wc", { mode: "boolean" }).notNull().default(false),
  taxId: text("tax_id").notNull().default(""),
  payroll: real("payroll"),

  // Step 6 - Coverages (JSON object)
  coverages: text("coverages").notNull().default("{}"),

  // Step 7 - Losses
  hasLosses: integer("has_losses", { mode: "boolean" }).notNull().default(false),
  losses: text("losses").notNull().default("[]"),
  internalNotes: text("internal_notes").notNull().default(""),

  createdAt: text("created_at").notNull().default(""),
  updatedAt: text("updated_at").notNull().default(""),
});

export const insertQuoteSchema = createInsertSchema(quotes).omit({
  id: true,
  quoteId: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertQuote = z.infer<typeof insertQuoteSchema>;
export type Quote = typeof quotes.$inferSelect;

// Owner shape (stored as JSON in quotes.owners)
export interface Owner {
  name: string;
  dob: string;
  ownershipPct: number;
  execExcluded: boolean;
  mgmtExperience: string;
}

// Loss shape (stored as JSON in quotes.losses)
export interface Loss {
  lossDate: string;
  lossType: string;
  lossAmount: number | null;
  lossDesc: string;
  lossStatus: string;
}

// Coverage shape (stored as JSON in quotes.coverages)
export interface CoverageItem {
  selected: boolean;
  limit: string;
}
export interface Coverages {
  gl: CoverageItem;
  liquor: CoverageItem;
  property: CoverageItem;
  bpp: CoverageItem;
  wc: CoverageItem;
  auto: CoverageItem;
  crime: CoverageItem;
  cyber: CoverageItem;
  umbrella: CoverageItem;
  epli: CoverageItem;
  wpv: CoverageItem;
}
