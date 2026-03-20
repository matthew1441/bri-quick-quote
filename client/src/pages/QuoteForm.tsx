import { useState, useEffect, useCallback } from "react";
import { useLocation, Link } from "wouter";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import type { Quote, Owner, Loss } from "@shared/schema";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { ArrowLeft, ArrowRight, Check, Save, Download, ChevronLeft, Plus, Trash2, AlertCircle } from "lucide-react";

// ── Constants ─────────────────────────────────────────────────────────────────
const STEPS = [
  { id: 1, label: "Business" },
  { id: 2, label: "Contacts" },
  { id: 3, label: "Location" },
  { id: 4, label: "Operations" },
  { id: 5, label: "Work Comp" },
  { id: 6, label: "Coverages" },
  { id: 7, label: "Losses" },
];

const STATUSES = ["Draft","In Progress","Submitted","Quoted","Bound","Declined"];
const ENTITY_TYPES = ["LLC","Corporation","Sole Proprietorship","Partnership","Non-Profit","Other"];
const CONSTRUCTION_TYPES = ["Frame","Joisted Masonry","Masonry Noncombustible","Other"];
const ALARM_TYPES = ["None","Central Station","Local","Both"];
const LOSS_TYPES = ["GL","Property","Liquor Liability","Workers Comp","Auto","Other"];
const LOSS_STATUSES = ["Open","Closed","Reserved"];
const COVERAGE_LINES = [
  { key: "gl",       label: "General Liability",           required: true,  alwaysShow: true },
  { key: "liquor",   label: "Liquor Liability",            required: false, alwaysShow: false, showIf: "liquor" },
  { key: "property", label: "Property (Building)",         required: false, alwaysShow: false, showIf: "owner" },
  { key: "bpp",      label: "Business Personal Property",  required: true,  alwaysShow: true },
  { key: "wc",       label: "Workers Compensation",        required: false, alwaysShow: false, showIf: "wc" },
  { key: "auto",     label: "Business Auto",               required: false, alwaysShow: true },
  { key: "crime",    label: "Crime",                       required: false, alwaysShow: true },
  { key: "cyber",    label: "Cyber Liability",             required: false, alwaysShow: true },
  { key: "umbrella", label: "Umbrella",                    required: false, alwaysShow: true, hasLimit: true },
  { key: "epli",     label: "Employment Practices Liab.",  required: false, alwaysShow: true },
  { key: "wpv",      label: "Workplace Violence",          required: false, alwaysShow: true },
];

type FormData = Omit<Quote, "id" | "quoteId" | "createdAt" | "updatedAt">;

const defaultOwner = (): Owner => ({ name: "", dob: "", ownershipPct: 0, execExcluded: false, mgmtExperience: "" });
const defaultLoss = (): Loss => ({ lossDate: "", lossType: "", lossAmount: null, lossDesc: "", lossStatus: "" });
const defaultCoverages = () => Object.fromEntries(
  COVERAGE_LINES.map(c => [c.key, { selected: c.required, limit: "" }])
);

function emptyForm(): Partial<FormData> {
  return {
    status: "Draft",
    namedInsured: "", dba: "", entityType: "", mailingAddress: "",
    effectiveDate: "", assignedProducer: "",
    contactName: "", phone: "", email: "",
    owners: JSON.stringify([defaultOwner()]),
    physicalAddress: "", ownerOrTenant: "", constructionType: "",
    sprinklered: false, alarmType: "", hasCameras: false, cameraRetention: "",
    operationsDesc: "", hoursOfOperation: "",
    catering: false, delivery: false, hasFryer: false, solidFuelCooking: false,
    drinkSpecials: false, bottleService: false, hasSecurity: false, hasEntertainment: false,
    entDj: false, entKaraoke: false, entLiveBands: false, entOther: "",
    wantsWc: false, taxId: "",
    coverages: JSON.stringify(defaultCoverages()),
    hasLosses: false, losses: JSON.stringify([]), internalNotes: "",
  };
}

// ── Field components ─────────────────────────────────────────────────────────
function FLabel({ children, required }: { children: React.ReactNode; required?: boolean }) {
  return (
    <Label className="text-sm font-medium text-foreground mb-1.5 block">
      {children} {required && <span className="text-destructive">*</span>}
    </Label>
  );
}

function FInput({ label, required, currency, ...props }: any) {
  return (
    <div>
      {label && <FLabel required={required}>{label}</FLabel>}
      {currency ? (
        <div className="currency-wrapper">
          <span className="currency-prefix">$</span>
          <Input {...props} data-testid={props["data-testid"] || `input-${label?.toLowerCase().replace(/\s+/g,"-")}`} />
        </div>
      ) : (
        <Input {...props} data-testid={props["data-testid"] || `input-${label?.toLowerCase().replace(/\s+/g,"-")}`} />
      )}
    </div>
  );
}

function FSelect({ label, required, options, value, onChange, placeholder }: any) {
  return (
    <div>
      {label && <FLabel required={required}>{label}</FLabel>}
      <Select value={value || ""} onValueChange={onChange}>
        <SelectTrigger data-testid={`select-${label?.toLowerCase().replace(/\s+/g,"-")}`}>
          <SelectValue placeholder={placeholder || `Select ${label}`} />
        </SelectTrigger>
        <SelectContent>
          {options.map((o: string) => (
            <SelectItem key={o} value={o}>{o}</SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

function FToggle({ label, sub, checked, onCheckedChange, testId }: any) {
  return (
    <div className="toggle-row">
      <div>
        <div className="toggle-label">{label}</div>
        {sub && <div className="toggle-sub">{sub}</div>}
      </div>
      <Switch checked={!!checked} onCheckedChange={onCheckedChange} data-testid={testId || `switch-${label?.toLowerCase().replace(/\s+/g,"-")}`} />
    </div>
  );
}

// ── Main Form ────────────────────────────────────────────────────────────────
export default function QuoteForm({ params }: { params?: { id?: string } }) {
  const quoteId = params?.id ? parseInt(params.id) : null;
  const [, navigate] = useLocation();
  const { toast } = useToast();
  const [step, setStep] = useState(1);
  const [form, setForm] = useState<Partial<FormData>>(emptyForm());
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saved, setSaved] = useState(false);
  const [savedId, setSavedId] = useState<number | null>(quoteId);

  // Derived JSON fields
  const owners: Owner[] = JSON.parse(form.owners || "[]");
  const losses: Loss[] = JSON.parse(form.losses || "[]");
  const coverages: Record<string, { selected: boolean; limit: string }> = JSON.parse(form.coverages || "{}");

  const setOwners = (o: Owner[]) => setForm(f => ({ ...f, owners: JSON.stringify(o) }));
  const setLosses = (l: Loss[]) => setForm(f => ({ ...f, losses: JSON.stringify(l) }));
  const setCoverages = (c: any) => setForm(f => ({ ...f, coverages: JSON.stringify(c) }));

  // Load existing quote
  const { data: existingQuote } = useQuery<Quote>({
    queryKey: ["/api/quotes", quoteId],
    enabled: !!quoteId,
  });

  useEffect(() => {
    if (existingQuote) {
      const { id, quoteId: qid, createdAt, updatedAt, ...rest } = existingQuote;
      setForm(rest);
      setSavedId(existingQuote.id);
      setSaved(true);
    }
  }, [existingQuote]);

  const set = (key: keyof FormData, value: any) => {
    setForm(f => ({ ...f, [key]: value }));
    if (errors[key]) setErrors(e => { const n = {...e}; delete n[key]; return n; });
  };

  // Auto-save mutation
  const saveMutation = useMutation({
    mutationFn: async (data: Partial<FormData>) => {
      if (savedId) {
        return apiRequest("PATCH", `/api/quotes/${savedId}`, data);
      } else {
        return apiRequest("POST", "/api/quotes", data);
      }
    },
    onSuccess: async (res) => {
      const quote = await res.json();
      setSavedId(quote.id);
      setSaved(true);
      queryClient.invalidateQueries({ queryKey: ["/api/quotes"] });
    },
  });

  const handleSave = useCallback(async (status?: string) => {
    const data = status ? { ...form, status } : form;
    saveMutation.mutate(data);
  }, [form, saveMutation]);

  const handleSubmit = async () => {
    // Validate required fields
    const errs: Record<string, string> = {};
    if (!form.namedInsured) errs.namedInsured = "Named Insured is required";
    if (!form.effectiveDate) errs.effectiveDate = "Effective Date is required";
    if (!form.contactName) errs.contactName = "Contact Name is required";
    if (!form.email) errs.email = "Email is required";
    if (Object.keys(errs).length > 0) {
      setErrors(errs);
      setStep(1);
      toast({ title: "Missing required fields", description: "Please complete all required fields.", variant: "destructive" });
      return;
    }
    await saveMutation.mutateAsync({ ...form, status: "Submitted" });
    toast({ title: "Quote submitted!", description: `${savedId ? "Updated and submitted" : "Quote saved and submitted"} successfully.` });
    navigate("/");
  };

  // Year built → show building age warning
  const buildingOver20 = form.yearBuilt ? (new Date().getFullYear() - form.yearBuilt > 20) : false;
  const showLiquor = (form.annualLiquorSales ?? 0) > 0;
  const isOwner = form.ownerOrTenant === "Owner";

  // Ownership total
  const ownershipTotal = owners.reduce((sum, o) => sum + (Number(o.ownershipPct) || 0), 0);

  // Coverage visibility
  const covVisible = (key: string) => {
    if (key === "liquor") return showLiquor;
    if (key === "property") return isOwner;
    if (key === "wc") return !!form.wantsWc;
    return true;
  };

  const goNext = () => {
    if (step < 7) {
      setStep(s => s + 1);
      window.scrollTo({ top: 0, behavior: "smooth" });
      // Auto-save on step advance
      const newStatus = form.status === "Draft" ? "In Progress" : form.status;
      if (!saved) {
        saveMutation.mutate({ ...form, status: newStatus });
      } else {
        saveMutation.mutate({ ...form, status: newStatus });
      }
    }
  };

  const goPrev = () => {
    if (step > 1) { setStep(s => s - 1); window.scrollTo({ top: 0, behavior: "smooth" }); }
  };

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="bri-header px-3 sm:px-6 py-2.5 sm:py-4 flex items-center justify-between sticky top-0 z-20">
        <div className="flex items-center gap-2 min-w-0">
          <Link href="/">
            <Button variant="ghost" size="icon" className="text-white hover:bg-white/10 h-8 w-8 flex-shrink-0">
              <ChevronLeft size={18} />
            </Button>
          </Link>
          <div className="min-w-0">
            <div className="text-white font-bold text-sm leading-tight truncate" style={{fontFamily:"'Cabinet Grotesk',sans-serif"}}>
              {savedId && existingQuote?.quoteId ? existingQuote.quoteId : "New Quote"}
            </div>
            <div className="text-green-200 text-xs truncate">{form.namedInsured || "Bar & Restaurant Insurance"}</div>
          </div>
        </div>
        <div className="flex items-center gap-1 sm:gap-2 flex-shrink-0">
          {savedId && (
            <Button
              variant="ghost"
              size="sm"
              className="text-white hover:bg-white/10 gap-1 text-xs px-2 hidden sm:flex"
              onClick={() => window.open(`/api/quotes/${savedId}/export`, "_blank")}
            >
              <Download size={13} /> Export CSV
            </Button>
          )}
          {savedId && (
            <Button
              variant="ghost"
              size="icon"
              className="text-white hover:bg-white/10 h-8 w-8 sm:hidden"
              onClick={() => window.open(`/api/quotes/${savedId}/export`, "_blank")}
              title="Export CSV"
            >
              <Download size={15} />
            </Button>
          )}
          <Button
            variant="secondary"
            size="sm"
            className="gap-1 text-xs px-2.5"
            onClick={() => handleSave()}
            disabled={saveMutation.isPending}
            data-testid="button-save"
          >
            <Save size={13} />
            <span className="hidden sm:inline">{saveMutation.isPending ? "Saving…" : "Save"}</span>
          </Button>
        </div>
      </header>

      <div className="max-w-4xl mx-auto px-3 sm:px-6 py-4 sm:py-6 pb-24 sm:pb-6">
        {/* Status bar */}
        <div className="flex items-center justify-between mb-3 sm:mb-4">
          <div className="text-sm text-muted-foreground">
            {saved && savedId ? <span className="text-green-600 font-medium text-xs sm:text-sm">✓ Saved</span> : <span className="text-muted-foreground text-xs sm:text-sm">Unsaved</span>}
          </div>
          <Select value={form.status || "Draft"} onValueChange={v => set("status", v)}>
            <SelectTrigger className="w-32 sm:w-36 h-8 text-xs" data-testid="select-status">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {STATUSES.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>

        {/* Step progress — desktop: full dots+labels, mobile: compact dots + current label */}
        <div className="mb-5 sm:mb-6">
          {/* Mobile: show current step label prominently */}
          <div className="sm:hidden flex items-center justify-between mb-2">
            <span className="text-xs text-muted-foreground">Step {step} of {STEPS.length}</span>
            <span className="text-xs font-semibold text-primary">{STEPS[step - 1]?.label}</span>
          </div>
          <div className="step-indicator px-0 sm:px-2">
            {STEPS.map(s => (
              <div key={s.id} className={`step-item ${step === s.id ? "active" : step > s.id ? "completed" : ""}`}>
                <button
                  className="step-dot"
                  onClick={() => { if (step > s.id || saved) setStep(s.id); }}
                  data-testid={`step-${s.id}`}
                >
                  {step > s.id ? <Check size={12} /> : s.id}
                </button>
                <span className="step-label hidden sm:block">{s.label}</span>
              </div>
            ))}
          </div>
        </div>

        {/* ── STEP 1: Business Basics ─────────────────────────────────────── */}
        {step === 1 && (
          <div>
            <h2 className="text-xl font-bold mb-1" style={{fontFamily:"'Cabinet Grotesk',sans-serif"}}>Business Basics</h2>
            <p className="text-sm text-muted-foreground mb-5">Tell us about the business being insured.</p>

            <div className="form-section">
              <div className="form-section-title">Business Identity</div>
              <div className="space-y-4">
                <div className="field-row cols-2">
                  <FInput label="Named Insured" required value={form.namedInsured} onChange={(e: any) => set("namedInsured", e.target.value)} placeholder="Legal business name" />
                  <FInput label="DBA (if different)" value={form.dba} onChange={(e: any) => set("dba", e.target.value)} placeholder="Doing-business-as name" />
                </div>
                <div className="field-row cols-2">
                  <FSelect label="Entity Type" required options={ENTITY_TYPES} value={form.entityType} onChange={(v: string) => set("entityType", v)} />
                  <FInput label="Effective Date" required type="date" value={form.effectiveDate} onChange={(e: any) => set("effectiveDate", e.target.value)}
                    min={new Date().toISOString().split("T")[0]} />
                </div>
                <FInput label="Mailing Address" required value={form.mailingAddress} onChange={(e: any) => set("mailingAddress", e.target.value)} placeholder="Street, City, State, ZIP" />
                <FSelect label="Assigned Producer" required options={["David DeLorenzo","Account Manager 2","Account Manager 3"]} value={form.assignedProducer} onChange={(v: string) => set("assignedProducer", v)} placeholder="Select producer" />
              </div>
            </div>

            {errors.namedInsured && <p className="text-destructive text-sm flex items-center gap-1 mt-2"><AlertCircle size={14}/>{errors.namedInsured}</p>}
          </div>
        )}

        {/* ── STEP 2: Contact & Ownership ─────────────────────────────────── */}
        {step === 2 && (
          <div>
            <h2 className="text-xl font-bold mb-1" style={{fontFamily:"'Cabinet Grotesk',sans-serif"}}>Contact & Ownership</h2>
            <p className="text-sm text-muted-foreground mb-5">Primary contact and ownership breakdown.</p>

            <div className="form-section">
              <div className="form-section-title">Primary Contact</div>
              <div className="space-y-4">
                <FInput label="Contact Name" required value={form.contactName} onChange={(e: any) => set("contactName", e.target.value)} placeholder="Full name" />
                <div className="field-row cols-2">
                  <FInput label="Phone Number" required value={form.phone} onChange={(e: any) => set("phone", e.target.value)} placeholder="(602) 555-0100" type="tel" />
                  <FInput label="Email Address" required type="email" value={form.email} onChange={(e: any) => set("email", e.target.value)} placeholder="owner@business.com" />
                </div>
              </div>
            </div>

            <div className="form-section">
              <div className="form-section-title flex items-center justify-between">
                <span>Owners</span>
                <div className="flex items-center gap-2">
                  <span className={`text-sm font-normal ${ownershipTotal === 100 ? "text-green-600" : "text-destructive"}`}>
                    {ownershipTotal}% of 100% allocated
                  </span>
                </div>
              </div>

              {owners.map((owner, i) => (
                <div key={i} className="owner-card">
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-sm font-semibold text-primary">Owner {i + 1}</span>
                    {owners.length > 1 && (
                      <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive" onClick={() => setOwners(owners.filter((_, idx) => idx !== i))}>
                        <Trash2 size={13} />
                      </Button>
                    )}
                  </div>
                  <div className="space-y-3">
                    <div className="field-row cols-2">
                      <FInput label="Full Name" required value={owner.name} onChange={(e: any) => { const o=[...owners]; o[i]={...o[i],name:e.target.value}; setOwners(o); }} />
                      <FInput label="Date of Birth" required type="date" value={owner.dob} onChange={(e: any) => { const o=[...owners]; o[i]={...o[i],dob:e.target.value}; setOwners(o); }} />
                    </div>
                    <div className="field-row cols-2">
                      <FInput label="Ownership %" required type="number" min="1" max="100" value={owner.ownershipPct || ""} onChange={(e: any) => { const o=[...owners]; o[i]={...o[i],ownershipPct:parseInt(e.target.value)||0}; setOwners(o); }} placeholder="e.g. 60" />
                      <div className="flex items-end gap-3 pb-1">
                        <div className="flex items-center gap-2">
                          <Checkbox checked={owner.execExcluded} onCheckedChange={(v) => { const o=[...owners]; o[i]={...o[i],execExcluded:!!v}; setOwners(o); }} id={`exec-${i}`} />
                          <Label htmlFor={`exec-${i}`} className="text-sm cursor-pointer">Exec excluded (WC)</Label>
                        </div>
                      </div>
                    </div>
                    <div>
                      <FLabel>Management Experience</FLabel>
                      <Textarea rows={2} value={owner.mgmtExperience} onChange={(e: any) => { const o=[...owners]; o[i]={...o[i],mgmtExperience:e.target.value}; setOwners(o); }}
                        placeholder='e.g., "Owned The Rusty Nail — 5 years, managed La Mesa Cantina — 3 years"' />
                    </div>
                  </div>
                </div>
              ))}

              {owners.length < 4 && (
                <Button variant="outline" size="sm" className="gap-1.5 w-full" onClick={() => setOwners([...owners, defaultOwner()])} data-testid="button-add-owner">
                  <Plus size={14} /> Add Owner
                </Button>
              )}
            </div>
          </div>
        )}

        {/* ── STEP 3: Location & Building ─────────────────────────────────── */}
        {step === 3 && (
          <div>
            <h2 className="text-xl font-bold mb-1" style={{fontFamily:"'Cabinet Grotesk',sans-serif"}}>Location & Building</h2>
            <p className="text-sm text-muted-foreground mb-5">Physical location and property details.</p>

            <div className="form-section">
              <div className="form-section-title">Location</div>
              <div className="space-y-4">
                <FInput label="Physical Address" required value={form.physicalAddress} onChange={(e: any) => set("physicalAddress", e.target.value)} placeholder="Street, City, State, ZIP" />
                <div className="field-row cols-2">
                  <FSelect label="Owner or Tenant?" required options={["Owner","Tenant"]} value={form.ownerOrTenant} onChange={(v: string) => set("ownerOrTenant", v)} />
                  <FInput label="Year Built" type="number" min="1800" max={new Date().getFullYear()} value={form.yearBuilt || ""} onChange={(e: any) => set("yearBuilt", parseInt(e.target.value)||undefined)} placeholder="e.g. 1998" />
                </div>
                <div className="field-row cols-2">
                  <FInput label="Total Sq Ft" type="number" value={form.sqft || ""} onChange={(e: any) => set("sqft", parseInt(e.target.value)||undefined)} />
                  <FInput label="Patio Sq Ft" type="number" value={form.patioSqft || ""} onChange={(e: any) => set("patioSqft", parseInt(e.target.value)||undefined)} />
                </div>
              </div>
            </div>

            <div className="form-section">
              <div className="form-section-title">Building Details</div>
              <div className="space-y-4">
                <div className="field-row cols-2">
                  <FSelect label="Construction Type" required options={CONSTRUCTION_TYPES} value={form.constructionType} onChange={(v: string) => set("constructionType", v)} />
                  <FSelect label="Alarm System" required options={ALARM_TYPES} value={form.alarmType} onChange={(v: string) => set("alarmType", v)} />
                </div>
                <div className="field-row cols-2">
                  <FToggle label="Sprinklered?" checked={form.sprinklered} onCheckedChange={(v: boolean) => set("sprinklered", v)} />
                  <FToggle label="Security Cameras?" checked={form.hasCameras} onCheckedChange={(v: boolean) => set("hasCameras", v)} />
                </div>
                {form.hasCameras && (
                  <div className="conditional-block">
                    <FInput label="How long is footage stored?" value={form.cameraRetention} onChange={(e: any) => set("cameraRetention", e.target.value)} placeholder="e.g., 30 days" />
                  </div>
                )}
              </div>
            </div>

            {/* Owner-only fields */}
            {isOwner && (
              <div className="form-section">
                <div className="form-section-title">Building Coverage (Owner)</div>
                <div className="space-y-4">
                  <FInput label="Building Coverage Limit ($)" currency type="number" value={form.buildingLimit || ""} onChange={(e: any) => set("buildingLimit", parseFloat(e.target.value)||undefined)} placeholder="0" />
                </div>
              </div>
            )}

            {/* Tenant improvements */}
            <div className="form-section">
              <div className="form-section-title">Contents & Improvements</div>
              <div className="space-y-4">
                {!isOwner && (
                  <FInput label="Tenant Improvements / Build-Out ($)" currency type="number" value={form.tenantImprovements || ""} onChange={(e: any) => set("tenantImprovements", parseFloat(e.target.value)||undefined)} placeholder="0" />
                )}
                <FInput label="Business Personal Property ($)" currency required type="number" value={form.bppLimit || ""} onChange={(e: any) => set("bppLimit", parseFloat(e.target.value)||undefined)} placeholder="Chairs, TVs, tables, equipment…" />
              </div>
            </div>

            {/* Building age warning */}
            {buildingOver20 && (
              <div className="form-section border-yellow-300 dark:border-yellow-700">
                <div className="flex items-start gap-2 mb-4">
                  <AlertCircle size={16} className="text-yellow-600 mt-0.5 flex-shrink-0" />
                  <p className="text-sm text-yellow-700 dark:text-yellow-400">Building is over 20 years old — please provide last update dates for all major systems.</p>
                </div>
                <div className="field-row cols-2">
                  <FInput label="Year Roof Updated" type="number" value={form.roofUpdated || ""} onChange={(e: any) => set("roofUpdated", parseInt(e.target.value)||undefined)} />
                  <FInput label="Year Plumbing Updated" type="number" value={form.plumbingUpdated || ""} onChange={(e: any) => set("plumbingUpdated", parseInt(e.target.value)||undefined)} />
                  <FInput label="Year Electrical Updated" type="number" value={form.electricalUpdated || ""} onChange={(e: any) => set("electricalUpdated", parseInt(e.target.value)||undefined)} />
                  <FInput label="Year HVAC Updated" type="number" value={form.hvacUpdated || ""} onChange={(e: any) => set("hvacUpdated", parseInt(e.target.value)||undefined)} />
                </div>
              </div>
            )}
          </div>
        )}

        {/* ── STEP 4: Operations ───────────────────────────────────────────── */}
        {step === 4 && (
          <div>
            <h2 className="text-xl font-bold mb-1" style={{fontFamily:"'Cabinet Grotesk',sans-serif"}}>Operations & Exposures</h2>
            <p className="text-sm text-muted-foreground mb-5">Describe the business operations and risk exposures.</p>

            <div className="form-section">
              <div className="form-section-title">Operations</div>
              <div className="space-y-4">
                <div>
                  <FLabel required>Description of Operations</FLabel>
                  <Textarea rows={3} value={form.operationsDesc} onChange={(e: any) => set("operationsDesc", e.target.value)}
                    placeholder="Type of food, style of bar, cuisine concept, seating capacity…" />
                </div>
                <FInput label="Hours of Operation" required value={form.hoursOfOperation} onChange={(e: any) => set("hoursOfOperation", e.target.value)} placeholder="e.g., Mon–Sun 11am–2am" />
              </div>
            </div>

            <div className="form-section">
              <div className="form-section-title">Annual Sales</div>
              <div className="field-row cols-3 mt-1">
                <FInput label="Est. Annual Food Sales ($)" currency type="number" value={form.annualFoodSales || ""} onChange={(e: any) => set("annualFoodSales", parseFloat(e.target.value)||undefined)} />
                <FInput label="Est. Annual Liquor Sales ($)" currency type="number" value={form.annualLiquorSales || ""} onChange={(e: any) => set("annualLiquorSales", parseFloat(e.target.value)||undefined)} />
                <FInput label="Other Sales ($)" currency type="number" value={form.otherSales || ""} onChange={(e: any) => set("otherSales", parseFloat(e.target.value)||undefined)} placeholder="Cover charges, etc." />
              </div>
              {showLiquor && <p className="text-xs text-primary mt-2 bg-accent rounded px-3 py-1.5">Liquor Liability coverage will be activated in Step 6.</p>}
            </div>

            <div className="form-section">
              <div className="form-section-title">Staff</div>
              <div className="field-row cols-2">
                <FInput label="# Full-Time Employees" type="number" min="0" value={form.ftEmployees ?? ""} onChange={(e: any) => set("ftEmployees", parseInt(e.target.value)||0)} />
                <FInput label="# Part-Time Employees" type="number" min="0" value={form.ptEmployees ?? ""} onChange={(e: any) => set("ptEmployees", parseInt(e.target.value)||0)} />
              </div>
            </div>

            <div className="form-section">
              <div className="form-section-title">Operations Questions</div>
              <FToggle label="Do you cater?" checked={form.catering} onCheckedChange={(v: boolean) => set("catering", v)} />
              {form.catering && (
                <div className="conditional-block mt-1">
                  <FInput label="Catering % of Total Sales" type="number" min="1" max="100" value={form.cateringPct || ""} onChange={(e: any) => set("cateringPct", parseInt(e.target.value)||undefined)} placeholder="e.g., 15" />
                </div>
              )}
              <FToggle label="Do you deliver?" checked={form.delivery} onCheckedChange={(v: boolean) => set("delivery", v)} />
              {form.delivery && (
                <div className="conditional-block mt-1">
                  <FToggle label="Do you use a 3rd party delivery service?" checked={form.thirdPartyDelivery} onCheckedChange={(v: boolean) => set("thirdPartyDelivery", v)} />
                </div>
              )}
              <FToggle label="Do you have a fryer?" checked={form.hasFryer} onCheckedChange={(v: boolean) => set("hasFryer", v)} />
              {form.hasFryer && (
                <div className="conditional-block mt-1">
                  <FInput label="How many fryers?" type="number" min="1" max="20" value={form.numFryers || ""} onChange={(e: any) => set("numFryers", parseInt(e.target.value)||undefined)} />
                </div>
              )}
              <FToggle label="Solid fuel cooking? (wood-fired, charcoal)" checked={form.solidFuelCooking} onCheckedChange={(v: boolean) => set("solidFuelCooking", v)} />
              <FToggle label="Happy hour or drink specials?" checked={form.drinkSpecials} onCheckedChange={(v: boolean) => set("drinkSpecials", v)} />
              <FToggle label="Bottle service?" checked={form.bottleService} onCheckedChange={(v: boolean) => set("bottleService", v)} />
              {form.bottleService && (
                <div className="conditional-block mt-1">
                  <FSelect label="Who services bottle orders?" options={["Staff","Third Party","Both"]} value={form.bottleServiceBy} onChange={(v: string) => set("bottleServiceBy", v)} />
                </div>
              )}
              <FToggle label="Security / ID checker on premises?" checked={form.hasSecurity} onCheckedChange={(v: boolean) => set("hasSecurity", v)} />
              <FToggle label="Do you offer entertainment?" checked={form.hasEntertainment} onCheckedChange={(v: boolean) => set("hasEntertainment", v)} />
              {form.hasEntertainment && (
                <div className="conditional-block mt-1">
                  <div className="form-section-title">Entertainment Types</div>
                  <div className="grid grid-cols-2 gap-3 mt-2">
                    {[
                      { key: "entDj", label: "DJ" },
                      { key: "entKaraoke", label: "Karaoke" },
                      { key: "entLiveBands", label: "Live Bands" },
                    ].map(e => (
                      <div key={e.key} className="flex items-center gap-2">
                        <Checkbox checked={!!(form as any)[e.key]} onCheckedChange={(v) => set(e.key as keyof FormData, !!v)} id={`ent-${e.key}`} />
                        <Label htmlFor={`ent-${e.key}`} className="text-sm cursor-pointer">{e.label}</Label>
                      </div>
                    ))}
                  </div>
                  <div className="mt-3">
                    <FInput label="Other entertainment (describe)" value={form.entOther} onChange={(e: any) => set("entOther", e.target.value)} placeholder="Comedy nights, trivia, etc." />
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* ── STEP 5: Workers Comp ─────────────────────────────────────────── */}
        {step === 5 && (
          <div>
            <h2 className="text-xl font-bold mb-1" style={{fontFamily:"'Cabinet Grotesk',sans-serif"}}>Workers Compensation</h2>
            <p className="text-sm text-muted-foreground mb-5">Required only if requesting Workers Comp coverage.</p>

            <div className="form-section">
              <FToggle label="Request Workers Compensation?" sub="Additional information will be required" checked={form.wantsWc} onCheckedChange={(v: boolean) => set("wantsWc", v)} />
            </div>

            {form.wantsWc && (
              <div className="form-section">
                <div className="form-section-title">Workers Comp Details</div>
                <div className="space-y-4">
                  <FInput label="Tax ID (FEIN)" required value={form.taxId} onChange={(e: any) => set("taxId", e.target.value)} placeholder="XX-XXXXXXX" />
                  <FInput label="Total Annual Payroll ($)" currency type="number" value={form.payroll || ""} onChange={(e: any) => set("payroll", parseFloat(e.target.value)||undefined)} />
                  <div>
                    <FLabel>Executive Exclusions</FLabel>
                    <p className="text-xs text-muted-foreground mb-3">Check any owners who should be excluded from Workers Comp.</p>
                    {owners.map((owner, i) => (
                      <div key={i} className="flex items-center gap-2 py-2 border-b border-border last:border-0">
                        <Checkbox
                          checked={owner.execExcluded}
                          onCheckedChange={(v) => { const o=[...owners]; o[i]={...o[i],execExcluded:!!v}; setOwners(o); }}
                          id={`wc-exec-${i}`}
                        />
                        <Label htmlFor={`wc-exec-${i}`} className="text-sm cursor-pointer">
                          {owner.name || `Owner ${i+1}`} ({owner.ownershipPct || 0}%)
                        </Label>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ── STEP 6: Coverages ────────────────────────────────────────────── */}
        {step === 6 && (
          <div>
            <h2 className="text-xl font-bold mb-1" style={{fontFamily:"'Cabinet Grotesk',sans-serif"}}>Coverage Selections</h2>
            <p className="text-sm text-muted-foreground mb-5">Accept or decline each coverage line and provide requested limits.</p>

            <div className="form-section">
              <div className="form-section-title">Core Coverages</div>
              {COVERAGE_LINES.filter(c => c.alwaysShow || covVisible(c.key)).map(cov => {
                const cv = coverages[cov.key] || { selected: cov.required, limit: "" };
                return (
                  <div key={cov.key} className="coverage-row" data-testid={`coverage-${cov.key}`}>
                    <div>
                      <div className="text-sm font-medium">{cov.label}</div>
                      {cov.required && <div className="text-xs text-muted-foreground">Required</div>}
                    </div>
                    <Switch
                      checked={cv.selected}
                      onCheckedChange={(v) => { const c={...coverages}; c[cov.key]={...cv,selected:v}; setCoverages(c); }}
                      disabled={cov.required}
                      data-testid={`switch-cov-${cov.key}`}
                    />
                    {cov.key === "umbrella" && cv.selected && (
                      <Input
                        className="w-32 text-sm"
                        placeholder="Limit ($)"
                        value={cv.limit}
                        onChange={(e) => { const c={...coverages}; c[cov.key]={...cv,limit:e.target.value}; setCoverages(c); }}
                        data-testid="input-umbrella-limit"
                      />
                    )}
                    {cov.key !== "umbrella" && <div className="w-32" />}
                  </div>
                );
              })}
            </div>

            {/* Summary */}
            <div className="form-section bg-accent/40">
              <div className="form-section-title">Coverage Summary</div>
              <div className="grid grid-cols-2 gap-2 text-sm">
                {COVERAGE_LINES.filter(c => c.alwaysShow || covVisible(c.key)).map(cov => {
                  const cv = coverages[cov.key] || { selected: cov.required, limit: "" };
                  return (
                    <div key={cov.key} className="flex items-center gap-2">
                      <span className={`w-2 h-2 rounded-full flex-shrink-0 ${cv.selected ? "bg-green-500" : "bg-gray-300"}`} />
                      <span className={cv.selected ? "text-foreground" : "text-muted-foreground line-through"}>{cov.label}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* ── STEP 7: Losses & Submit ───────────────────────────────────────── */}
        {step === 7 && (
          <div>
            <h2 className="text-xl font-bold mb-1" style={{fontFamily:"'Cabinet Grotesk',sans-serif"}}>Loss History & Submit</h2>
            <p className="text-sm text-muted-foreground mb-5">Provide up to 5 years of prior loss history, then submit your quote.</p>

            <div className="form-section">
              <FToggle label="Any losses in the past 5 years?" checked={form.hasLosses} onCheckedChange={(v: boolean) => { set("hasLosses", v); if (!v) setLosses([]); }} />
            </div>

            {form.hasLosses && (
              <div className="form-section">
                <div className="form-section-title">Prior Losses</div>
                {losses.map((loss, i) => (
                  <div key={i} className="loss-card">
                    <div className="flex items-center justify-between mb-3">
                      <span className="text-sm font-semibold text-primary">Loss {i + 1}</span>
                      <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive" onClick={() => setLosses(losses.filter((_,idx) => idx !== i))}>
                        <Trash2 size={13} />
                      </Button>
                    </div>
                    <div className="space-y-3">
                      <div className="field-row cols-2">
                        <FInput label="Loss Date" type="date" value={loss.lossDate} onChange={(e: any) => { const l=[...losses]; l[i]={...l[i],lossDate:e.target.value}; setLosses(l); }} />
                        <FSelect label="Loss Type" options={LOSS_TYPES} value={loss.lossType} onChange={(v: string) => { const l=[...losses]; l[i]={...l[i],lossType:v}; setLosses(l); }} />
                      </div>
                      <div className="field-row cols-2">
                        <FInput label="Loss Amount ($)" currency type="number" value={loss.lossAmount || ""} onChange={(e: any) => { const l=[...losses]; l[i]={...l[i],lossAmount:parseFloat(e.target.value)||null}; setLosses(l); }} />
                        <FSelect label="Status" options={LOSS_STATUSES} value={loss.lossStatus} onChange={(v: string) => { const l=[...losses]; l[i]={...l[i],lossStatus:v}; setLosses(l); }} />
                      </div>
                      <div>
                        <FLabel>Description</FLabel>
                        <Textarea rows={2} value={loss.lossDesc} onChange={(e: any) => { const l=[...losses]; l[i]={...l[i],lossDesc:e.target.value}; setLosses(l); }} placeholder="Brief description of the incident" />
                      </div>
                    </div>
                  </div>
                ))}
                {losses.length < 5 && (
                  <Button variant="outline" size="sm" className="gap-1.5 w-full" onClick={() => setLosses([...losses, defaultLoss()])} data-testid="button-add-loss">
                    <Plus size={14} /> Add Loss
                  </Button>
                )}
              </div>
            )}

            <div className="form-section">
              <div className="form-section-title">Internal Notes</div>
              <Textarea rows={3} value={form.internalNotes} onChange={(e: any) => set("internalNotes", e.target.value)} placeholder="Any additional notes for the producer…" />
            </div>

            {/* Quote Summary */}
            <div className="form-section bg-accent/30">
              <div className="form-section-title">Quote Summary</div>
              <div className="summary-panel border-0 bg-transparent p-0">
                {[
                  ["Named Insured", form.namedInsured],
                  ["Entity Type", form.entityType],
                  ["Effective Date", form.effectiveDate],
                  ["Location", form.physicalAddress],
                  ["Owner/Tenant", form.ownerOrTenant],
                  ["Sq Ft", form.sqft ? `${form.sqft.toLocaleString()} sq ft` : ""],
                  ["Annual Food Sales", form.annualFoodSales ? `$${(form.annualFoodSales||0).toLocaleString()}` : ""],
                  ["Annual Liquor Sales", form.annualLiquorSales ? `$${(form.annualLiquorSales||0).toLocaleString()}` : ""],
                  ["Employees", form.ftEmployees !== undefined ? `${form.ftEmployees} FT / ${form.ptEmployees ?? 0} PT` : ""],
                  ["Producer", form.assignedProducer],
                ].filter(([,v]) => v).map(([k,v]) => (
                  <div key={k as string} className="summary-row">
                    <span className="summary-key">{k}</span>
                    <span className="summary-val">{v}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="mt-4 p-4 bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-800 rounded-lg text-sm text-yellow-800 dark:text-yellow-300">
              <strong>Before submitting:</strong> Make sure you have requested current loss runs from the prior insurer and a copy of the lease (if tenant).
            </div>
          </div>
        )}

        {/* Navigation — desktop inline, mobile sticky bottom bar */}
        {/* Desktop nav */}
        <div className="hidden sm:flex items-center justify-between mt-8 pt-4 border-t border-border">
          <Button variant="outline" onClick={goPrev} disabled={step === 1} className="gap-1.5" data-testid="button-prev-desktop">
            <ArrowLeft size={15} /> Previous
          </Button>
          <span className="text-sm text-muted-foreground">Step {step} of {STEPS.length}</span>
          {step < 7 ? (
            <Button onClick={goNext} className="gap-1.5" data-testid="button-next-desktop">
              Next <ArrowRight size={15} />
            </Button>
          ) : (
            <Button onClick={handleSubmit} disabled={saveMutation.isPending} className="gap-1.5 bg-green-700 hover:bg-green-800 text-white" data-testid="button-submit-desktop">
              <Check size={15} /> Submit Quote
            </Button>
          )}
        </div>
      </div>

      {/* Mobile sticky bottom nav bar */}
      <div className="sm:hidden fixed bottom-0 left-0 right-0 z-30 bg-background border-t border-border px-4 py-3 flex items-center justify-between gap-3 shadow-[0_-4px_16px_rgba(0,0,0,0.08)]">
        <Button variant="outline" onClick={goPrev} disabled={step === 1} className="gap-1 flex-1 h-11" data-testid="button-prev">
          <ArrowLeft size={15} /> Prev
        </Button>
        <div className="text-xs text-muted-foreground text-center flex-shrink-0">
          <div className="font-semibold text-foreground">{step} / {STEPS.length}</div>
          <div>{STEPS[step - 1]?.label}</div>
        </div>
        {step < 7 ? (
          <Button onClick={goNext} className="gap-1 flex-1 h-11" data-testid="button-next">
            Next <ArrowRight size={15} />
          </Button>
        ) : (
          <Button onClick={handleSubmit} disabled={saveMutation.isPending} className="gap-1 flex-1 h-11 bg-green-700 hover:bg-green-800 text-white" data-testid="button-submit">
            <Check size={14} /> Submit
          </Button>
        )}
      </div>

      <footer className="py-4 text-center hidden sm:block">
        <a href="https://www.perplexity.ai/computer" target="_blank" rel="noopener noreferrer" className="text-xs text-muted-foreground hover:text-foreground">
          Created with Perplexity Computer
        </a>
      </footer>
    </div>
  );
}
