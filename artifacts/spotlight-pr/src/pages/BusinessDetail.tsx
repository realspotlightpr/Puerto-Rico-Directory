import { ListingArtwork, ListingInitials } from "@/components/business/ListingArtwork";
import { useLanguage } from "@/contexts/LanguageContext";
import { useEffect, useState, useCallback, useRef } from "react";
import { useParams, Link } from "wouter";
import { useAuth } from "@workspace/replit-auth-web";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { MapPin, Phone, Globe, Mail, ShieldCheck, BadgeCheck, Star, Clock, Tag, ExternalLink, Facebook, Instagram, Twitter, Youtube, Loader2, Bookmark } from "lucide-react";
import { BUSINESS_SELECT } from "@/lib/businessProjection";
import { supabase } from "@/lib/supabase";
import DOMPurify from "dompurify";
import { ClaimBusinessModal } from "@/components/business/ClaimBusinessModal";
import { SavePremiumButton } from "@/components/SavePremiumButton";
import { AdSlot } from "@/components/ads/AdSlot";
import { InteractiveBusinessMap } from "@/components/business/InteractiveBusinessMap";
import { isStandaloneWebsite, socialPlatformForUrl } from "@/lib/businessLinks";

// ── Analytics: log listing interactions via the log_listing_event RPC ──────────
// Never let analytics break the page — every call is best-effort.
function analyticsSession(): string {
  try {
    let s = sessionStorage.getItem("sp_sid");
    if (!s) { s = Math.random().toString(36).slice(2) + Date.now().toString(36); sessionStorage.setItem("sp_sid", s); }
    return s;
  } catch { return "anon"; }
}
async function track(businessId: number, type: "page_view" | "phone_click" | "website_click" | "maps_click" | "share") {
  try {
    let source = "direct";
    try { if (document.referrer) source = new URL(document.referrer).hostname || "direct"; } catch { /* ignore */ }
    await supabase.rpc("log_listing_event", {
      p_business_id: businessId,
      p_type: type,
      p_source: source,
      p_session: analyticsSession(),
    });
  } catch { /* analytics must never throw */ }
}

function mapsUrl(address: string, municipality?: string | null): string {
  const q = [address, municipality || "", "Puerto Rico"].filter(Boolean).join(" ");
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`;
}

type Review = {
  id: number;
  rating: number;
  title: string | null;
  body: string | null;
  author_name: string | null;
  created_at: string;
  users?: { first_name: string | null; last_name: string | null; username: string | null } | null;
};

type NearbyBusiness = {
  id: number;
  name: string;
  slug: string | null;
  logo_url: string | null;
  cover_url: string | null;
  municipality: string | null;
  address?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  average_rating: number | null;
  review_count: number | null;
  categories?: { name: string | null } | null;
};

function Stars({ rating }: { rating: number }) {
  return (
    <div className="flex items-center gap-0.5">
      {[1, 2, 3, 4, 5].map((n) => (
        <Star key={n} className={`w-4 h-4 ${n <= Math.round(rating) ? "fill-amber-400 text-amber-400" : "text-muted-foreground/30"}`} />
      ))}
    </div>
  );
}

function HoursBlock({ hours }: { hours: any }) {
  let entries: [string, any][] = [];
  if (Array.isArray(hours)) entries = hours.map((h: any, i: number) => [h?.day ?? String(i), h]);
  else if (hours && typeof hours === "object") entries = Object.entries(hours);
  if (!entries.length) return null;
  const fmt = (v: any): string => {
    if (v == null) return "";
    if (typeof v === "string") return v;
    if (v.closed) return "Closed";
    if (v.open || v.close) return `${v.open ?? ""}${v.open && v.close ? " – " : ""}${v.close ?? ""}`;
    return "";
  };
  return (
    <div className="border-t pt-4">
      <h3 className="flex items-center gap-2 font-semibold mb-2"><Clock className="w-4 h-4" /> Hours</h3>
      <div className="grid gap-1 text-sm">
        {entries.map(([day, v]) => {
          const val = fmt(v);
          if (!val) return null;
          return (
            <div key={day} className="flex justify-between max-w-xs">
              <span className="capitalize text-muted-foreground">{day}</span>
              <span className="font-medium">{val}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function NearbyCard({ b }: { b: NearbyBusiness }) {
  const rating = Number(b.average_rating || 0);
  const count = Number(b.review_count || 0);
  return (
    <Link href={`/businesses/${b.slug || b.id}`}>
      <div className="group h-full bg-card rounded-2xl overflow-hidden border border-border/60 shadow-sm transition-all duration-300 hover:shadow-xl hover:-translate-y-1 hover:border-primary/30">
        <div className="relative h-32 w-full overflow-hidden bg-muted">
          <img
            src={b.cover_url || `${import.meta.env.BASE_URL}images/hero-bg.png`}
            alt={b.name}
            className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/35 to-transparent" />
          <div className="absolute bottom-3 left-3 right-3 flex items-end gap-2">
            <div className="w-10 h-10 rounded-lg bg-white p-0.5 shadow-lg shrink-0 overflow-hidden">
              <img
                src={b.logo_url || `${import.meta.env.BASE_URL}images/placeholder-logo.png`}
                alt={`${b.name} logo`}
                className="w-full h-full object-cover rounded-md"
              />
            </div>
            <div className="text-white pb-0.5 overflow-hidden">
              <h3 className="font-display font-bold text-sm leading-tight truncate !text-white drop-shadow-[0_2px_5px_rgba(0,0,0,0.95)]">{b.name}</h3>
              <p className="text-white/90 text-xs truncate drop-shadow-[0_2px_4px_rgba(0,0,0,0.95)]">{b.categories?.name || "Local Business"}</p>
            </div>
          </div>
        </div>
        <div className="p-3 flex items-center justify-between">
          <div className="flex items-center gap-1 text-muted-foreground text-xs font-medium">
            <MapPin className="w-3 h-3 text-primary" />
            {b.municipality || "Puerto Rico"}
          </div>
          {rating > 0 ? (
            <div className="flex items-center gap-1">
              <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
              <span className="text-xs font-bold">{rating.toFixed(1)}</span>
              <span className="text-xs text-muted-foreground">({count})</span>
            </div>
          ) : (
            <span className="text-xs text-muted-foreground italic">New</span>
          )}
        </div>
      </div>
    </Link>
  );
}

function ReviewForm({ businessId, onPosted }: { businessId: number; onPosted: () => void }) {
  const { isAuthenticated, openAuthModal } = useAuth();
  const { toast } = useToast();
  const [rating, setRating] = useState(0);
  const [hover, setHover] = useState(0);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);

  if (!isAuthenticated) {
    return (
      <div className="rounded-xl border border-dashed p-5 text-center bg-muted/30">
        <p className="text-sm text-muted-foreground mb-3">Share your experience — sign in to leave a review.</p>
        <Button onClick={() => openAuthModal?.()}>Sign in to write a review</Button>
      </div>
    );
  }

  if (done) {
    return (
      <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-5 text-center text-emerald-800">
        <p className="font-medium">Thanks for your review!</p>
      </div>
    );
  }

  const submit = async () => {
    if (rating < 1) { toast({ title: "Please pick a star rating", variant: "destructive" }); return; }
    setSubmitting(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) { openAuthModal?.(); return; }
      let authorName: string | null = null;
      const { data: prof } = await supabase.from("users").select("first_name,last_name,username").eq("id", user.id).maybeSingle();
      if (prof) authorName = [prof.first_name, prof.last_name].filter(Boolean).join(" ") || prof.username || null;
      const { error } = await supabase.from("reviews").insert({
        business_id: businessId,
        user_id: user.id,
        rating,
        title: title.trim() || null,
        body: body.trim() || null,
        author_name: authorName,
        is_spotlight_review: false,
      });
      if (error) throw error;
      setDone(true);
      onPosted();
      toast({ title: "Review posted!" });
    } catch (e: any) {
      toast({ title: "Couldn't post review", description: e?.message || "Please try again.", variant: "destructive" });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="rounded-xl border p-5 space-y-3 bg-card">
      <p className="font-semibold">Write a review</p>
      <div className="flex items-center gap-1">
        {[1, 2, 3, 4, 5].map((n) => (
          <button key={n} type="button" onClick={() => setRating(n)} onMouseEnter={() => setHover(n)} onMouseLeave={() => setHover(0)} className="p-0.5">
            <Star className={`w-7 h-7 transition-colors ${n <= (hover || rating) ? "fill-amber-400 text-amber-400" : "text-muted-foreground/30"}`} />
          </button>
        ))}
      </div>
      <input
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        placeholder="Title (optional)"
        className="w-full rounded-lg border px-3 py-2 text-sm bg-background"
      />
      <Textarea value={body} onChange={(e) => setBody(e.target.value)} placeholder="Tell others about your experience…" className="rounded-lg min-h-[90px]" />
      <Button onClick={submit} disabled={submitting} className="gap-2">
        {submitting ? <><Loader2 className="w-4 h-4 animate-spin" /> Posting…</> : "Post review"}
      </Button>
    </div>
  );
}

export default function BusinessDetail() {
  const { language } = useLanguage();
  const { id } = useParams();
  const [loading, setLoading] = useState(true);
  const [business, setBusiness] = useState<any | null>(null);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [saveCount, setSaveCount] = useState(0);
  const [nearby, setNearby] = useState<NearbyBusiness[]>([]);
  const [showClaim, setShowClaim] = useState(false);
  const viewedRef = useRef<number | null>(null);

  const loadNearby = useCallback(async (b: any) => {
    try {
      const cols = "id, name, slug, logo_url, cover_url, municipality, address, latitude, longitude, average_rating, review_count, categories(name)";
      const collected: NearbyBusiness[] = [];
      const seen = new Set<number>([b.id]);
      const push = (rows: NearbyBusiness[] | null) => {
        (rows || []).forEach((r) => { if (!seen.has(r.id)) { seen.add(r.id); collected.push(r); } });
      };
      if (b.municipality) {
        const { data } = await supabase.from("businesses").select(cols)
          .eq("status", "approved").eq("municipality", b.municipality).neq("id", b.id).limit(8);
        push(data as NearbyBusiness[]);
      }
      if (collected.length < 6 && b.category_id) {
        const { data } = await supabase.from("businesses").select(cols)
          .eq("status", "approved").eq("category_id", b.category_id).neq("id", b.id).limit(8);
        push(data as NearbyBusiness[]);
      }
      if (collected.length < 3) {
        const { data } = await supabase.from("businesses").select(cols)
          .eq("status", "approved").neq("id", b.id).limit(8);
        push(data as NearbyBusiness[]);
      }
      setNearby(collected.slice(0, 6));
    } catch (e) {
      console.error("Nearby load failed", e);
      setNearby([]);
    }
  }, []);

  const load = useCallback(async (showSpinner = true) => {
    try {
      if (showSpinner) setLoading(true);
      const raw = (id || "").trim();
      const numeric = Number(raw);
      let query = supabase.from("businesses").select(BUSINESS_SELECT).is("archived_at", null).eq("status", "approved");
      query = (!Number.isNaN(numeric) && raw !== "") ? query.eq("id", numeric) : query.eq("slug", raw);
      const { data, error } = await query.maybeSingle();
      if (error) throw error;
      setBusiness(data ?? null);
      if (data?.id) {
        const canonicalHref = `/businesses/${data.slug || data.id}`;
        const [{ data: rv }, { data: savedTotal }] = await Promise.all([
          supabase.from("reviews")
            .select("id, rating, title, body, author_name, created_at, users(first_name,last_name,username)")
            .eq("business_id", data.id)
            .order("created_at", { ascending: false }),
          supabase.rpc("get_saved_item_count", { item_href: canonicalHref }),
        ]);
        setReviews((rv as Review[]) ?? []);
        setSaveCount(Number(savedTotal || 0));
        loadNearby(data);
      }
    } catch (e) {
      console.error("Business detail load failed", e);
      setBusiness(null);
    } finally {
      if (showSpinner) setLoading(false);
    }
  }, [id, loadNearby]);

  useEffect(() => { load(); }, [load]);

  // Count one page view per business per mount.
  useEffect(() => {
    if (business?.id && viewedRef.current !== business.id) {
      viewedRef.current = business.id;
      track(business.id, "page_view");
    }
  }, [business?.id]);

  // Keep the rendered head aligned with the business-specific HTML shell.
  // This also covers client-side navigation from the directory.
  useEffect(() => {
    if (!business) return;
    const category = business.categories?.name || "Local Business";
    const municipality = business.municipality || "Puerto Rico";
    const canonical = `https://spotlightpuertorico.com/businesses/${business.slug || business.id}`;
    const descriptionNode = document.createElement("div");
    descriptionNode.innerHTML = business.description || "";
    const description = descriptionNode.textContent?.replace(/\s+/g, " ").trim() || `${business.name} is a ${category.toLowerCase()} listed in ${municipality}, Puerto Rico. View contact, location, reviews, and listing details.`;
    const title = `${business.name} in ${municipality}, Puerto Rico | Spotlight Puerto Rico`;
    const setMeta = (selector: string, attribute: "name" | "property", key: string, content: string) => {
      let element = document.head.querySelector(selector) as HTMLMetaElement | null;
      if (!element) { element = document.createElement("meta"); element.setAttribute(attribute, key); document.head.appendChild(element); }
      element.content = content;
    };
    document.title = title;
    setMeta('meta[name="description"]', "name", "description", description.slice(0, 160));
    setMeta('meta[property="og:title"]', "property", "og:title", title);
    setMeta('meta[property="og:description"]', "property", "og:description", description.slice(0, 200));
    setMeta('meta[property="og:url"]', "property", "og:url", canonical);
    setMeta('meta[property="og:site_name"]', "property", "og:site_name", "Spotlight Puerto Rico");
    setMeta('meta[property="og:locale"]', "property", "og:locale", "en_US");
    const image = business.cover_url || business.logo_url || "https://spotlightpuertorico.com/opengraph.jpg";
    setMeta('meta[property="og:image"]', "property", "og:image", image);
    setMeta('meta[property="og:image:alt"]', "property", "og:image:alt", `${business.name} in ${municipality}, Puerto Rico`);
    setMeta('meta[name="twitter:title"]', "name", "twitter:title", title);
    setMeta('meta[name="twitter:description"]', "name", "twitter:description", description.slice(0, 200));
    setMeta('meta[name="twitter:image"]', "name", "twitter:image", image);
    let canonicalLink = document.head.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
    if (!canonicalLink) { canonicalLink = document.createElement("link"); canonicalLink.rel = "canonical"; document.head.appendChild(canonicalLink); }
    canonicalLink.href = canonical;
    document.querySelector("#spotlight-business-schema")?.remove();
    const schema = document.createElement("script");
    schema.id = "spotlight-business-schema";
    schema.type = "application/ld+json";
    const sameAs = [business.website, ...Object.values((business.social_links || {}) as Record<string, string>)].filter((value): value is string => typeof value === "string" && /^https?:\/\//i.test(value));
    const localBusiness: Record<string, unknown> = { "@type": "LocalBusiness", "@id": `${canonical}#business`, name: business.name, description, url: canonical, image, logo: business.logo_url || undefined, telephone: business.phone || undefined, email: business.email || undefined, sameAs: sameAs.length ? [...new Set(sameAs)] : undefined, address: { "@type": "PostalAddress", streetAddress: business.address || undefined, addressLocality: business.municipality || undefined, addressRegion: "PR", addressCountry: "US" } };
    if (Number.isFinite(Number(business.latitude)) && Number.isFinite(Number(business.longitude))) localBusiness.geo = { "@type": "GeoCoordinates", latitude: Number(business.latitude), longitude: Number(business.longitude) };
    if (Number(business.average_rating) > 0 && Number(business.review_count) > 0) localBusiness.aggregateRating = { "@type": "AggregateRating", ratingValue: Number(business.average_rating), reviewCount: Number(business.review_count) };
    schema.text = JSON.stringify({ "@context": "https://schema.org", "@graph": [localBusiness, { "@type": "WebPage", "@id": `${canonical}#webpage`, url: canonical, name: title, description, inLanguage: "en", mainEntity: { "@id": `${canonical}#business` }, isPartOf: { "@id": "https://spotlightpuertorico.com/#website" } }] });
    document.head.appendChild(schema);
    return () => { schema.remove(); };
  }, [business]);

  if (loading) {
    return <div className="min-h-screen flex items-center justify-center"><div className="w-10 h-10 border-4 border-primary border-t-transparent rounded-full animate-spin" /></div>;
  }

  if (!business) {
    return (
      <div className="min-h-screen flex items-center justify-center flex-col gap-4">
        <h2 className="text-2xl font-bold">Business not found</h2>
        <Link href="/directory"><Button>Return to Directory</Button></Link>
      </div>
    );
  }

  const b = business;
  const catName = b.categories?.name || "Local Business";
  const social = { ...((b.social_links || {}) as Record<string, string>) };
  const importedSocialPlatform = socialPlatformForUrl(b.website);
  if (importedSocialPlatform && !social[importedSocialPlatform]) social[importedSocialPlatform] = b.website;
  const descHtml = b.description ? DOMPurify.sanitize(b.description) : "";
  const looksHtml = /<[a-z][\s\S]*>/i.test(b.description || "");
  const rating = Number(b.average_rating || 0);
  const hasSocial = social.facebook || social.instagram || social.tiktok || social.twitter || social.youtube;
  const publicWebsite = isStandaloneWebsite(b.website) ? b.website : null;
  const isVerified = !!b.business_verifications?.verified_at;
  const isClaimed = !!b.is_claimed;

  return (
    <div className="container mx-auto px-4 py-8 max-w-6xl">
      <Link href="/directory"><Button variant="outline" className="mb-5">← Back to Directory</Button></Link>

      {/* Hero */}
      <Card className="overflow-hidden">
        <div className="relative h-56 sm:h-72 w-full overflow-hidden bg-muted">
          {b.cover_url
            ? <img src={b.cover_url} alt={b.name} className="w-full h-full object-cover" />
            : <ListingArtwork category={catName} municipality={b.municipality} label={language === "es" ? "Arte de Spotlight, no es una foto del negocio" : "Spotlight artwork, not a business photo"} />}
          <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/45 to-black/10" />
          <div className="absolute inset-x-0 bottom-0 h-2/3 bg-gradient-to-t from-black/80 to-transparent" />
          <div className="absolute top-4 left-4 z-10 flex gap-1.5 flex-wrap">
            {isVerified && (<Badge className="bg-emerald-500 hover:bg-emerald-500 text-white font-semibold shadow-lg flex items-center gap-1"><ShieldCheck className="w-3 h-3" /> Verified</Badge>)}
            {isClaimed && (<Badge className="bg-blue-500 hover:bg-blue-500 text-white font-semibold shadow-lg flex items-center gap-1"><BadgeCheck className="w-3 h-3" /> Claimed</Badge>)}
            {!isVerified && !isClaimed && <Badge variant="outline" className="border-white/45 bg-black/50 text-white">{language === "es" ? "Sin verificar" : "Unverified"}</Badge>}
            {b.featured && (<Badge className="bg-secondary hover:bg-secondary text-white font-semibold shadow-lg">Featured</Badge>)}
          </div>
          {!b.cover_url && <span className="absolute bottom-2 right-3 z-10 hidden rounded bg-black/60 px-2 py-1 text-[10px] text-white sm:block">{language === "es" ? "Arte de Spotlight · No es una foto del local" : "Spotlight artwork · Not a photo of the business"}</span>}
          <div className="absolute bottom-4 left-4 right-4 flex items-end gap-4">
            <div className="w-20 h-20 rounded-xl bg-white p-1 shadow-lg shrink-0 overflow-hidden">
              {b.logo_url
                ? <img src={b.logo_url} alt={`${b.name} logo`} className="w-full h-full object-cover rounded-lg" />
                : <ListingInitials name={b.name} />}
            </div>
            <div className="text-white pb-1 min-w-0" style={{ textShadow: "0 2px 6px rgba(0,0,0,0.75)" }}>
              <h1 className="font-display text-2xl sm:text-3xl font-bold leading-tight truncate text-white">{b.name}</h1>
              <p className="text-white text-sm font-medium">{catName}{b.municipality ? ` · ${b.municipality}` : ""}</p>
              <div className="flex items-center gap-x-3 gap-y-1 mt-1 flex-wrap">
                {b.review_count > 0 && <div className="flex items-center gap-2"><Stars rating={rating} /><span className="text-sm text-white">{rating.toFixed(1)} ({b.review_count} {b.review_count === 1 ? "review" : "reviews"})</span></div>}
                <span className="text-sm text-white flex items-center gap-1"><Bookmark className="w-4 h-4 fill-white/25" /> {saveCount} {saveCount === 1 ? "save" : "saves"}</span>
              </div>
            </div>
          </div>
        </div>
      </Card>

      <div className="grid lg:grid-cols-3 gap-6 mt-6 items-start">
        {/* LEFT — main content */}
        <div className="lg:col-span-2 space-y-6">
          {b.special_offer && (
            <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 flex items-start gap-2 text-amber-800">
              <Tag className="w-4 h-4 mt-0.5 shrink-0" /> <span className="text-sm font-medium">{b.special_offer}</span>
            </div>
          )}

          <Card><CardContent className="p-6">
            <h2 className="font-display text-lg font-bold mb-3">About</h2>
            {b.description ? (
              looksHtml
                ? <div className="prose prose-sm sm:prose max-w-none" dangerouslySetInnerHTML={{ __html: descHtml }} />
                : <p className="text-base leading-relaxed whitespace-pre-line">{b.description}</p>
            ) : <p className="text-sm text-muted-foreground">No description added yet.</p>}
            {b.menu_url && (
              <div className="border-t pt-4 mt-4">
                <h3 className="flex items-center gap-2 font-semibold mb-2"><ExternalLink className="w-4 h-4" /> Menu</h3>
                <a href={b.menu_url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 text-primary font-medium"><ExternalLink className="w-4 h-4" /> {b.menu_title || "View Menu"}</a>
              </div>
            )}
            {hasSocial && (
              <div className="flex items-center gap-3 border-t pt-4 mt-4">
                {social.facebook && <a href={social.facebook} target="_blank" rel="noopener noreferrer" className="text-muted-foreground hover:text-primary"><Facebook className="w-5 h-5" /></a>}
                {social.instagram && <a href={social.instagram} target="_blank" rel="noopener noreferrer" className="text-muted-foreground hover:text-primary"><Instagram className="w-5 h-5" /></a>}
                {social.tiktok && <a href={social.tiktok} target="_blank" rel="noopener noreferrer" aria-label="TikTok" className="text-muted-foreground hover:text-primary font-bold text-xs">TT</a>}
                {social.twitter && <a href={social.twitter} target="_blank" rel="noopener noreferrer" className="text-muted-foreground hover:text-primary"><Twitter className="w-5 h-5" /></a>}
                {social.youtube && <a href={social.youtube} target="_blank" rel="noopener noreferrer" className="text-muted-foreground hover:text-primary"><Youtube className="w-5 h-5" /></a>}
              </div>
            )}
          </CardContent></Card>

          <div>
            <div className="flex items-center justify-between gap-3 mb-4"><h2 className="font-display text-xl font-bold">Reviews {b.review_count > 0 ? `(${b.review_count})` : ""}</h2><span className="text-sm text-muted-foreground flex items-center gap-1"><Bookmark className="w-4 h-4 text-primary" /> Saved by {saveCount}</span></div>
            <div className="mb-6"><ReviewForm businessId={b.id} onPosted={() => load(false)} /></div>
            {reviews.length > 0 ? (
              <div className="space-y-4">
                {reviews.map((r) => {
                  const author = r.author_name || [r.users?.first_name, r.users?.last_name].filter(Boolean).join(" ") || r.users?.username || "Anonymous";
                  return (
                    <Card key={r.id}><CardContent className="p-4">
                      <div className="flex items-center justify-between"><span className="font-semibold">{author}</span><Stars rating={r.rating} /></div>
                      {r.title && <p className="font-medium mt-1">{r.title}</p>}
                      {r.body && <p className="text-sm text-muted-foreground mt-1">{r.body}</p>}
                    </CardContent></Card>
                  );
                })}
              </div>
            ) : (<p className="text-sm text-muted-foreground">No reviews yet — be the first to share your experience.</p>)}
          </div>

          {nearby.length > 0 && <AdSlot placement="business-before-recommendations" />}

          {nearby.length > 0 && (
            <div>
              <h2 className="font-display text-xl font-bold mb-1">You might also like</h2>
              <p className="text-sm text-muted-foreground mb-4">{b.municipality ? `More businesses in and around ${b.municipality}` : "More businesses on Spotlight"}</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">{nearby.map((n) => <NearbyCard key={n.id} b={n} />)}</div>
            </div>
          )}
        </div>

        {/* RIGHT — sidebar */}
        <div className="lg:col-span-1 space-y-4 lg:sticky lg:top-20 self-start">
          <Card><CardContent className="p-5 space-y-3">
            <h3 className="font-display font-bold">Contact &amp; visit</h3>
            <div className="grid gap-2">
              {b.phone && <a href={`tel:${b.phone}`} onClick={() => track(b.id, "phone_click")} className="flex items-center justify-center gap-2 w-full py-2.5 rounded-xl bg-primary text-white font-semibold text-sm hover:bg-primary/90"><Phone className="w-4 h-4" /> Call now</a>}
              {publicWebsite && <a href={publicWebsite} target="_blank" rel="noopener noreferrer" onClick={() => track(b.id, "website_click")} className="flex items-center justify-center gap-2 w-full py-2.5 rounded-xl border font-semibold text-sm hover:bg-muted"><Globe className="w-4 h-4" /> Visit website</a>}
              {b.email && <a href={`mailto:${b.email}`} className="flex items-center justify-center gap-2 w-full py-2.5 rounded-xl border font-semibold text-sm hover:bg-muted"><Mail className="w-4 h-4" /> Email</a>}
            </div>
            {hasSocial && (
              <div className="pt-1">
                <p className="text-xs font-medium text-muted-foreground mb-1.5">Follow on social</p>
                <div className="flex items-center gap-2">
                  {social.facebook && <a href={social.facebook} target="_blank" rel="noopener noreferrer" title="Facebook" className="flex-1 flex items-center justify-center py-2 rounded-xl border hover:bg-blue-50 hover:border-blue-300 hover:text-blue-600 transition-colors"><Facebook className="w-4 h-4" /></a>}
                  {social.instagram && <a href={social.instagram} target="_blank" rel="noopener noreferrer" title="Instagram" className="flex-1 flex items-center justify-center py-2 rounded-xl border hover:bg-pink-50 hover:border-pink-300 hover:text-pink-600 transition-colors"><Instagram className="w-4 h-4" /></a>}
                  {social.tiktok && <a href={social.tiktok} target="_blank" rel="noopener noreferrer" title="TikTok" className="flex-1 flex items-center justify-center py-2 rounded-xl border hover:bg-slate-100 hover:border-slate-400 transition-colors text-xs font-bold">TT</a>}
                  {social.twitter && <a href={social.twitter} target="_blank" rel="noopener noreferrer" title="X (Twitter)" className="flex-1 flex items-center justify-center py-2 rounded-xl border hover:bg-muted hover:border-foreground/30 transition-colors"><Twitter className="w-4 h-4" /></a>}
                  {social.youtube && <a href={social.youtube} target="_blank" rel="noopener noreferrer" title="YouTube" className="flex-1 flex items-center justify-center py-2 rounded-xl border hover:bg-red-50 hover:border-red-300 hover:text-red-600 transition-colors"><Youtube className="w-4 h-4" /></a>}
                </div>
              </div>
            )}
            <SavePremiumButton name={b.name} img={b.cover_url} kind="business" className="w-full" />
            {b.address && <div className="flex items-start gap-2 text-sm text-muted-foreground pt-1"><MapPin className="w-4 h-4 mt-0.5 shrink-0 text-primary" /> <span>{b.address}</span></div>}
            {(b.address || b.municipality) && (
              <div className="grid grid-cols-2 gap-2 pt-1">
                <a href={`https://maps.apple.com/?q=${encodeURIComponent([b.name, b.address, b.municipality, "Puerto Rico"].filter(Boolean).join(", "))}`} target="_blank" rel="noopener noreferrer" onClick={() => track(b.id, "maps_click")} className="flex items-center justify-center gap-1.5 py-2 rounded-xl border text-xs font-semibold hover:bg-muted"><MapPin className="w-3.5 h-3.5 text-primary" /> Apple Maps</a>
                <a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent([b.name, b.address, b.municipality, "Puerto Rico"].filter(Boolean).join(", "))}`} target="_blank" rel="noopener noreferrer" onClick={() => track(b.id, "maps_click")} className="flex items-center justify-center gap-1.5 py-2 rounded-xl border text-xs font-semibold hover:bg-muted"><MapPin className="w-3.5 h-3.5 text-primary" /> Google Maps</a>
              </div>
            )}
          </CardContent></Card>

          {b.hours && <Card><CardContent className="p-5"><HoursBlock hours={b.hours} /></CardContent></Card>}

          {(b.address || b.municipality) && (
            <InteractiveBusinessMap business={b} nearby={nearby} />
          )}

          {!isClaimed && !b.owner_id && (
            <div className="rounded-xl border border-primary/20 bg-primary/5 p-4">
              <div className="flex items-start gap-3 mb-3">
                <ShieldCheck className="w-5 h-5 text-primary mt-0.5 shrink-0" />
                <div>
                  <p className="font-semibold text-sm">Is this your business?</p>
                  <p className="text-sm text-muted-foreground">Claim it to manage your page, add photos, and connect with customers — free.</p>
                </div>
              </div>
              <Button onClick={() => setShowClaim(true)} className="w-full">Claim this business</Button>
            </div>
          )}
        </div>
      </div>

      {showClaim && (
        <ClaimBusinessModal businessId={b.id} businessName={b.name} onClose={() => setShowClaim(false)} />
      )}
    </div>
  );
}
