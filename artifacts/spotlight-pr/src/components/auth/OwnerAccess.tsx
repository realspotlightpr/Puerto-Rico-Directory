import { useAuth } from "@workspace/replit-auth-web";
import { Link } from "wouter";
import { LockKeyhole, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useLanguage } from "@/contexts/LanguageContext";

export function OwnerAccess({ denied = false }: { denied?: boolean }) {
  const { openAuthModal } = useAuth();
  const { language } = useLanguage();
  const es = language === "es";

  return (
    <section className="container mx-auto px-4 py-16 sm:py-24">
      <div className="mx-auto max-w-lg rounded-3xl border bg-card p-6 shadow-sm sm:p-10">
        <LockKeyhole className="mb-4 h-8 w-8 text-primary" aria-hidden="true" />
        <h1 className="text-3xl font-display font-bold tracking-tight">
          {denied ? (es ? "No tienes acceso a este negocio" : "You don’t have access to this listing") : (es ? "Administra tu negocio" : "Manage your business")}
        </h1>
        <p className="mt-3 text-muted-foreground leading-relaxed">
          {denied
            ? (es ? "Solo las cuentas autorizadas pueden editar este perfil. Puedes buscar tu negocio o volver a tu panel." : "Only authorized accounts can edit this listing. You can find your business or return to your dashboard.")
            : (es ? "Inicia sesión con la cuenta que usas para tu negocio. Volverás a esta página después de entrar." : "Sign in with the account you use for your business. You’ll return to this page after signing in.")}
        </p>
        <div className="mt-6 flex flex-col gap-3 sm:flex-row">
          {denied
            ? <Button asChild><Link href="/dashboard">{es ? "Ir a mi panel" : "Go to my dashboard"}</Link></Button>
            : <Button onClick={openAuthModal}>{es ? "Iniciar sesión" : "Sign in"}</Button>}
          <Button asChild variant="outline">
            <Link href="/claim-your-business"><Search className="mr-2 h-4 w-4" aria-hidden="true" />{es ? "Buscar mi negocio" : "Find my business"}</Link>
          </Button>
        </div>
      </div>
    </section>
  );
}
