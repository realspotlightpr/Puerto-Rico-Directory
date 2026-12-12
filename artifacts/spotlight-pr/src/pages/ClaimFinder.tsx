import { useEffect, useState } from "react";
import { Link } from "wouter";
import { ArrowRight, Search, Store } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useLanguage } from "@/contexts/LanguageContext";
import { useDebounce } from "@/hooks/use-debounce";
import { supabase } from "@/lib/supabase";

type Result = { id: number; name: string; slug: string | null; municipality: string | null; is_claimed: boolean | null };

export default function ClaimFinder() {
  const { language } = useLanguage();
  const es = language === "es";
  const [search, setSearch] = useState("");
  const cleaned = search.trim().replace(/[%_]/g, "").trim().slice(0, 80);
  const term = useDebounce(cleaned, 300);
  const [state, setState] = useState<{ term: string; results: Result[]; failed: boolean }>({ term: "", results: [], failed: false });

  useEffect(() => {
    if (term.length < 2) return;
    let active = true;
    void (async () => {
      try {
        const { data, error } = await supabase
          .from("businesses")
          .select("id,name,slug,municipality,is_claimed")
          .eq("status", "approved")
          .ilike("name", `%${term}%`)
          .order("name")
          .limit(20);
        if (error) throw error;
        if (active) setState({ term, results: data ?? [], failed: false });
      } catch {
        if (active) setState({ term, results: [], failed: true });
      }
    })();
    return () => { active = false; };
  }, [term]);

  const waiting = cleaned.length >= 2 && (cleaned !== term || state.term !== term);

  return (
    <section className="container mx-auto max-w-3xl px-4 py-12 sm:py-20">
      <div className="rounded-3xl border bg-card p-6 shadow-sm sm:p-10">
        <Store className="mb-4 h-8 w-8 text-primary" aria-hidden="true" />
        <h1 className="font-display text-3xl font-bold sm:text-4xl">{es ? "Busca y reclama tu negocio" : "Find and claim your business"}</h1>
        <p className="mt-3 text-muted-foreground">
          {es ? "Si tu negocio ya está en Spotlight, abre su perfil y toca la opción para reclamarlo. Nuestro equipo revisará tu solicitud antes de darte acceso." : "If your business is already on Spotlight, open its profile and choose the claim option. Our team reviews your request before granting access."}
        </p>
        <label htmlFor="claim-business-search" className="mt-7 block text-sm font-semibold">{es ? "Nombre del negocio" : "Business name"}</label>
        <div className="relative mt-2">
          <Search className="pointer-events-none absolute left-3 top-3 h-5 w-5 text-muted-foreground" aria-hidden="true" />
          <Input id="claim-business-search" type="search" className="h-11 pl-10" value={search} maxLength={80} onChange={e => setSearch(e.target.value)} placeholder={es ? "Escribe el nombre del negocio" : "Enter your business name"} />
        </div>
        <div className="mt-4" aria-live="polite">
          {waiting ? <p role="status" className="text-sm text-muted-foreground">{es ? "Buscando…" : "Searching…"}</p> : cleaned.length >= 2 && (
            state.failed ? <p className="text-sm text-destructive">{es ? "No pudimos buscar ahora. Intenta de nuevo antes de crear otro perfil." : "Search is unavailable right now. Try again before creating another listing."}</p>
            : state.results.length === 0 ? <p className="text-sm text-muted-foreground">{es ? "No encontramos un perfil con ese nombre." : "No listings matched that name."}</p>
            : <ul className="space-y-2">
              {state.results.map(item => <li key={item.id}>
                <Link href={`/businesses/${encodeURIComponent(item.slug || String(item.id))}`} className="group flex items-center justify-between gap-3 rounded-xl border px-4 py-3 hover:border-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary">
                  <span className="min-w-0"><span className="block font-semibold">{item.name}</span><span className="block text-sm text-muted-foreground">{item.municipality}{item.is_claimed && (es ? " · Ya reclamado" : " · Already claimed")}</span></span>
                  <ArrowRight className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                </Link>
              </li>)}
            </ul>
          )}
        </div>
        <div className="mt-7 flex flex-wrap items-center gap-3 border-t pt-5">
          <span className="text-sm text-muted-foreground">{es ? "¿Tu negocio aún no está en Spotlight?" : "Is your business new to Spotlight?"}</span>
          <Button asChild variant="outline"><Link href="/list-your-business">{es ? "Añadir negocio" : "Add a business"}</Link></Button>
        </div>
      </div>
    </section>
  );
}
