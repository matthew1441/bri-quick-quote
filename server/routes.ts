import type { Express } from "express";
import type { Server } from "http";
import { storage } from "./storage";

export function registerRoutes(httpServer: Server, app: Express) {

  // GET all quotes
  app.get("/api/quotes", async (_req, res) => {
    try {
      const all = await storage.getAllQuotes();
      res.json(all);
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  // GET single quote
  app.get("/api/quotes/:id", async (req, res) => {
    const id = parseInt(req.params.id);
    const quote = await storage.getQuote(id);
    if (!quote) return res.status(404).json({ error: "Not found" });
    res.json(quote);
  });

  // POST create quote
  app.post("/api/quotes", async (req, res) => {
    try {
      const quote = await storage.createQuote(req.body);
      res.status(201).json(quote);
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  // PATCH update quote
  app.patch("/api/quotes/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const updated = await storage.updateQuote(id, req.body);
      if (!updated) return res.status(404).json({ error: "Not found" });
      res.json(updated);
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  // DELETE quote
  app.delete("/api/quotes/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      await storage.deleteQuote(id);
      res.json({ ok: true });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  // Export single quote as CSV
  app.get("/api/quotes/:id/export", async (req, res) => {
    const id = parseInt(req.params.id);
    const q = await storage.getQuote(id);
    if (!q) return res.status(404).json({ error: "Not found" });

    const owners = JSON.parse(q.owners || "[]");
    const losses = JSON.parse(q.losses || "[]");
    const coverages = JSON.parse(q.coverages || "{}");

    const ownerNames = owners.map((o: any) => o.name).join("|");
    const ownerDobs = owners.map((o: any) => o.dob).join("|");
    const ownerPcts = owners.map((o: any) => o.ownershipPct).join("|");
    const lossTypes = losses.map((l: any) => l.lossType).join("|");
    const lossAmounts = losses.map((l: any) => l.lossAmount || "").join("|");
    const lossDescs = losses.map((l: any) => l.lossDesc).join("|");

    const escape = (v: any) => {
      if (v === null || v === undefined) return "";
      const s = String(v);
      if (s.includes(",") || s.includes('"') || s.includes("\n")) return `"${s.replace(/"/g, '""')}"`;
      return s;
    };

    const cols = [
      "QUOTE_ID","STATUS","CREATED_DATE","EFFECTIVE_DATE","NAMED_INSURED","DBA","ENTITY_TYPE",
      "MAILING_ADDRESS","CONTACT_NAME","CONTACT_PHONE","CONTACT_EMAIL","ASSIGNED_PRODUCER",
      "OWNER_NAMES","OWNER_DOBS","OWNER_PCT","PHYSICAL_ADDRESS","OWNER_OR_TENANT","YEAR_BUILT",
      "TOTAL_SQFT","PATIO_SQFT","CONSTRUCTION_TYPE","SPRINKLERED","BUILDING_LIMIT",
      "TENANT_IMPROVEMENTS","BPP_LIMIT","ALARM_TYPE","HAS_CAMERAS","CAMERA_RETENTION",
      "ROOF_UPDATED","PLUMBING_UPDATED","ELECTRICAL_UPDATED","HVAC_UPDATED",
      "OPERATIONS_DESC","HOURS_OF_OPERATION","ANNUAL_FOOD_SALES","ANNUAL_LIQUOR_SALES",
      "OTHER_SALES","FT_EMPLOYEES","PT_EMPLOYEES","PAYROLL","CATERING","CATERING_PCT",
      "DELIVERY","THIRD_PARTY_DELIVERY","HAS_FRYER","NUM_FRYERS","SOLID_FUEL_COOKING",
      "DRINK_SPECIALS","BOTTLE_SERVICE","BOTTLE_SERVICE_BY","HAS_SECURITY","HAS_ENTERTAINMENT",
      "ENT_TYPES","COV_GL","COV_LIQUOR","COV_PROPERTY","COV_BPP","COV_WC","COV_AUTO",
      "COV_CRIME","COV_CYBER","COV_UMBRELLA","COV_UMBRELLA_LIMIT","COV_EPLI","COV_WPV",
      "HAS_LOSSES","LOSS_TYPES","LOSS_AMOUNTS","LOSS_DESCRIPTIONS","INTERNAL_NOTES"
    ];

    const entTypes = [
      q.entDj && "DJ", q.entKaraoke && "Karaoke", q.entLiveBands && "Live Bands",
      q.entOther && q.entOther
    ].filter(Boolean).join("|");

    const covLabel = (key: string) => {
      const c = coverages[key];
      if (!c) return "";
      return c.selected ? "Accept" : "Decline";
    };

    const vals = [
      q.quoteId, q.status, (q.createdAt||"").split("T")[0], q.effectiveDate,
      q.namedInsured, q.dba, q.entityType, q.mailingAddress, q.contactName,
      q.phone, q.email, q.assignedProducer,
      ownerNames, ownerDobs, ownerPcts,
      q.physicalAddress, q.ownerOrTenant, q.yearBuilt,
      q.sqft, q.patioSqft, q.constructionType, q.sprinklered ? "Yes" : "No",
      q.buildingLimit, q.tenantImprovements, q.bppLimit, q.alarmType,
      q.hasCameras ? "Yes" : "No", q.cameraRetention,
      q.roofUpdated, q.plumbingUpdated, q.electricalUpdated, q.hvacUpdated,
      q.operationsDesc, q.hoursOfOperation, q.annualFoodSales, q.annualLiquorSales,
      q.otherSales, q.ftEmployees, q.ptEmployees, q.payroll,
      q.catering ? "Yes" : "No", q.cateringPct,
      q.delivery ? "Yes" : "No", q.thirdPartyDelivery ? "Yes" : "No",
      q.hasFryer ? "Yes" : "No", q.numFryers, q.solidFuelCooking ? "Yes" : "No",
      q.drinkSpecials ? "Yes" : "No", q.bottleService ? "Yes" : "No", q.bottleServiceBy,
      q.hasSecurity ? "Yes" : "No", q.hasEntertainment ? "Yes" : "No", entTypes,
      covLabel("gl"), covLabel("liquor"), covLabel("property"), covLabel("bpp"),
      covLabel("wc"), covLabel("auto"), covLabel("crime"), covLabel("cyber"),
      covLabel("umbrella"), coverages.umbrella?.limit || "", covLabel("epli"), covLabel("wpv"),
      q.hasLosses ? "Yes" : "No", lossTypes, lossAmounts, lossDescs, q.internalNotes
    ];

    const csv = [cols.join(","), vals.map(escape).join(",")].join("\n");
    res.setHeader("Content-Type", "text/csv");
    res.setHeader("Content-Disposition", `attachment; filename="${q.quoteId}.csv"`);
    res.send(csv);
  });

  return httpServer;
}
