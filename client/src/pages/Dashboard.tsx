import { useQuery, useMutation } from "@tanstack/react-query";
import { Link } from "wouter";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import type { Quote } from "@shared/schema";
import { useState, useMemo } from "react";
import { Plus, Search, Download, Trash2, FileText, TrendingUp, ChevronRight } from "lucide-react";
import PerplexityAttribution from "@/components/PerplexityAttribution";

const STATUS_COLORS: Record<string, { bg: string; text: string }> = {
  "Draft":       { bg: "bg-gray-100 dark:bg-gray-800", text: "text-gray-600 dark:text-gray-300" },
  "In Progress": { bg: "bg-yellow-100 dark:bg-yellow-900/40", text: "text-yellow-700 dark:text-yellow-400" },
  "Submitted":   { bg: "bg-blue-100 dark:bg-blue-900/40", text: "text-blue-700 dark:text-blue-400" },
  "Quoted":      { bg: "bg-green-100 dark:bg-green-900/40", text: "text-green-700 dark:text-green-400" },
  "Bound":       { bg: "bg-emerald-600", text: "text-white" },
  "Declined":    { bg: "bg-red-100 dark:bg-red-900/40", text: "text-red-700 dark:text-red-400" },
};

function StatusBadge({ status }: { status: string }) {
  const c = STATUS_COLORS[status] || STATUS_COLORS["Draft"];
  return (
    <span className={`status-badge ${c.bg} ${c.text}`} data-testid={`status-${status}`}>
      {status}
    </span>
  );
}

export default function Dashboard() {
  const { data: quotes = [], isLoading } = useQuery<Quote[]>({
    queryKey: ["/api/quotes"],
  });
  const { toast } = useToast();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  const deleteMutation = useMutation({
    mutationFn: (id: number) => apiRequest("DELETE", `/api/quotes/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/quotes"] });
      toast({ title: "Quote deleted" });
    },
  });

  const filtered = useMemo(() => {
    return quotes.filter(q => {
      const matchSearch = !search ||
        q.namedInsured.toLowerCase().includes(search.toLowerCase()) ||
        q.quoteId.toLowerCase().includes(search.toLowerCase()) ||
        q.contactName.toLowerCase().includes(search.toLowerCase()) ||
        (q.dba || "").toLowerCase().includes(search.toLowerCase());
      const matchStatus = statusFilter === "all" || q.status === statusFilter;
      return matchSearch && matchStatus;
    });
  }, [quotes, search, statusFilter]);

  const stats = useMemo(() => ({
    total: quotes.length,
    submitted: quotes.filter(q => q.status === "Submitted").length,
    quoted: quotes.filter(q => q.status === "Quoted").length,
    bound: quotes.filter(q => q.status === "Bound").length,
  }), [quotes]);

  const handleExport = (e: React.MouseEvent, id: number) => {
    e.stopPropagation();
    window.open(`/api/quotes/${id}/export`, "_blank");
  };

  const handleDelete = (e: React.MouseEvent, id: number) => {
    e.stopPropagation();
    if (confirm("Delete this quote? This cannot be undone.")) {
      deleteMutation.mutate(id);
    }
  };

  return (
    <div className="min-h-screen bg-background">
      {/* BRI Header */}
      <header className="bri-header px-4 sm:px-6 py-3 sm:py-4 flex items-center justify-between sticky top-0 z-20">
        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
          {/* BRI Logo SVG */}
          <svg viewBox="0 0 48 48" width="32" height="32" className="flex-shrink-0" aria-label="Bar & Restaurant Insurance" fill="none">
            <circle cx="24" cy="24" r="23" fill="white" fillOpacity="0.15" />
            <path d="M24 8 C24 8 18 14 14 20 C11 25 13 30 18 32 L24 40 L30 32 C35 30 37 25 34 20 C30 14 24 8 24 8Z" fill="white" fillOpacity="0.9" />
            <path d="M17 22 C19 18 24 14 24 14 C24 14 29 18 31 22" stroke="hsl(147 63% 29%)" strokeWidth="1.5" fill="none" />
          </svg>
          <div className="min-w-0">
            <div className="text-white font-bold text-sm sm:text-base leading-tight truncate" style={{fontFamily:"'Cabinet Grotesk',sans-serif"}}>
              Bar &amp; Restaurant Insurance
            </div>
            <div className="text-green-200 text-xs hidden sm:block">Quick Quote Dashboard</div>
          </div>
        </div>
        <Link href="/new">
          <Button variant="secondary" size="sm" className="gap-1 sm:gap-1.5 flex-shrink-0 text-xs sm:text-sm" data-testid="button-new-quote">
            <Plus size={14} />
            <span>New Quote</span>
          </Button>
        </Link>
      </header>

      <main className="max-w-7xl mx-auto px-3 sm:px-6 py-4 sm:py-6">
        {/* Stats */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4 mb-4 sm:mb-6">
          {[
            { label: "Total Quotes", value: stats.total, icon: FileText, color: "text-primary" },
            { label: "Submitted", value: stats.submitted, icon: TrendingUp, color: "text-blue-600" },
            { label: "Quoted", value: stats.quoted, icon: TrendingUp, color: "text-green-600" },
            { label: "Bound", value: stats.bound, icon: TrendingUp, color: "text-emerald-600" },
          ].map(s => (
            <div key={s.label} className="bg-card border border-border rounded-xl p-3 sm:p-4 flex items-center gap-2 sm:gap-3">
              <s.icon size={20} className={`${s.color} flex-shrink-0`} />
              <div>
                <div className="text-xl sm:text-2xl font-bold" style={{fontFamily:"'Cabinet Grotesk',sans-serif"}}>{s.value}</div>
                <div className="text-xs text-muted-foreground">{s.label}</div>
              </div>
            </div>
          ))}
        </div>

        {/* Filters */}
        <div className="flex flex-col sm:flex-row gap-2 sm:gap-3 mb-3 sm:mb-4">
          <div className="relative flex-1">
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none" />
            <Input
              data-testid="input-search"
              placeholder="Search by name, DBA, or quote ID…"
              value={search}
              onChange={e => setSearch(e.target.value)}
              className="pl-9"
            />
          </div>
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="w-full sm:w-44" data-testid="select-status-filter">
              <SelectValue placeholder="All Statuses" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Statuses</SelectItem>
              <SelectItem value="Draft">Draft</SelectItem>
              <SelectItem value="In Progress">In Progress</SelectItem>
              <SelectItem value="Submitted">Submitted</SelectItem>
              <SelectItem value="Quoted">Quoted</SelectItem>
              <SelectItem value="Bound">Bound</SelectItem>
              <SelectItem value="Declined">Declined</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {/* Quote list */}
        <div className="bg-card border border-border rounded-xl overflow-hidden">
          {isLoading ? (
            <div className="p-12 text-center text-muted-foreground">Loading quotes…</div>
          ) : filtered.length === 0 ? (
            <div className="p-10 sm:p-16 text-center">
              <FileText size={40} className="mx-auto text-muted-foreground mb-3 opacity-40" />
              <p className="text-muted-foreground font-medium">No quotes found</p>
              <p className="text-sm text-muted-foreground mt-1">
                {quotes.length === 0 ? "Create your first quote to get started" : "Try adjusting your search or filter"}
              </p>
              {quotes.length === 0 && (
                <Link href="/new">
                  <Button className="mt-4 gap-1.5">
                    <Plus size={15} /> New Quote
                  </Button>
                </Link>
              )}
            </div>
          ) : (
            <>
              {/* Desktop table — hidden on mobile */}
              <div className="hidden sm:block overflow-x-auto">
                <table className="quotes-table">
                  <thead>
                    <tr>
                      <th>Quote ID</th>
                      <th>Named Insured</th>
                      <th>Contact</th>
                      <th>Eff. Date</th>
                      <th>Producer</th>
                      <th>Status</th>
                      <th className="text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.map(q => (
                      <tr key={q.id} data-testid={`row-quote-${q.id}`} onClick={() => window.location.hash = `/quote/${q.id}`}>
                        <td>
                          <span className="font-mono text-xs font-semibold text-primary">{q.quoteId}</span>
                        </td>
                        <td>
                          <div className="font-semibold text-sm">{q.namedInsured || <span className="text-muted-foreground italic">Untitled</span>}</div>
                          {q.dba && <div className="text-xs text-muted-foreground">DBA: {q.dba}</div>}
                        </td>
                        <td>
                          <div className="text-sm">{q.contactName}</div>
                          <div className="text-xs text-muted-foreground">{q.email}</div>
                        </td>
                        <td className="text-sm">{q.effectiveDate || "—"}</td>
                        <td className="text-sm">{q.assignedProducer || "—"}</td>
                        <td><StatusBadge status={q.status} /></td>
                        <td>
                          <div className="flex items-center justify-end gap-1">
                            <Button variant="ghost" size="icon" className="h-8 w-8" title="Export CSV"
                              data-testid={`button-export-${q.id}`} onClick={(e) => handleExport(e, q.id)}>
                              <Download size={14} />
                            </Button>
                            <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive hover:text-destructive"
                              title="Delete" data-testid={`button-delete-${q.id}`} onClick={(e) => handleDelete(e, q.id)}>
                              <Trash2 size={14} />
                            </Button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Mobile card list — shown only on mobile */}
              <div className="sm:hidden divide-y divide-border">
                {filtered.map(q => (
                  <div
                    key={q.id}
                    data-testid={`card-quote-${q.id}`}
                    className="p-4 active:bg-accent cursor-pointer"
                    onClick={() => window.location.hash = `/quote/${q.id}`}
                  >
                    <div className="flex items-start justify-between gap-2 mb-2">
                      <div className="min-w-0">
                        <div className="font-semibold text-sm truncate">
                          {q.namedInsured || <span className="text-muted-foreground italic">Untitled</span>}
                        </div>
                        {q.dba && <div className="text-xs text-muted-foreground">DBA: {q.dba}</div>}
                        <div className="font-mono text-xs text-primary mt-0.5">{q.quoteId}</div>
                      </div>
                      <div className="flex items-center gap-1 flex-shrink-0">
                        <StatusBadge status={q.status} />
                        <ChevronRight size={16} className="text-muted-foreground" />
                      </div>
                    </div>
                    <div className="flex items-center justify-between">
                      <div className="text-xs text-muted-foreground space-y-0.5">
                        {q.contactName && <div>{q.contactName}</div>}
                        <div className="flex gap-3">
                          {q.effectiveDate && <span>Eff: {q.effectiveDate}</span>}
                          {q.assignedProducer && <span>{q.assignedProducer}</span>}
                        </div>
                      </div>
                      <div className="flex items-center gap-0.5">
                        <Button variant="ghost" size="icon" className="h-8 w-8" title="Export CSV"
                          data-testid={`button-export-mob-${q.id}`} onClick={(e) => handleExport(e, q.id)}>
                          <Download size={14} />
                        </Button>
                        <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive hover:text-destructive"
                          title="Delete" data-testid={`button-delete-mob-${q.id}`} onClick={(e) => handleDelete(e, q.id)}>
                          <Trash2 size={14} />
                        </Button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
        <div className="mt-3 text-xs text-muted-foreground">
          {filtered.length} of {quotes.length} quotes
        </div>
      </main>
      <footer className="py-4 sm:py-6 text-center">
        <PerplexityAttribution />
      </footer>
    </div>
  );
}
