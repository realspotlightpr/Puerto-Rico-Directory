import { useEffect, useState } from "react";
import { useLocation } from "wouter";
import { useAuth } from "@workspace/replit-auth-web";
import { supabase } from "@/lib/supabase";
import { X, Mail, Lock, User, Phone, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useLanguage } from "@/contexts/LanguageContext";

type Mode = "sign-in" | "sign-up";

export function AuthModal() {
  const { showAuthModal, closeAuthModal } = useAuth();
  const { language } = useLanguage();
  const tr = (en: string, es: string) => language === "es" ? es : en;
  const [, setLocation] = useLocation();
  const [mode, setMode] = useState<Mode>("sign-in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [smsTransactionalConsent, setSmsTransactionalConsent] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [smsMode, setSmsMode] = useState(false);
  const [smsPhone, setSmsPhone] = useState("");

  useEffect(() => {
    if (!showAuthModal) return;
    const params = new URLSearchParams(window.location.search);
    if (params.get("auth") === "signup") {
      setMode("sign-up");
      params.delete("auth");
      const query = params.toString();
      window.history.replaceState({}, "", `${window.location.pathname}${query ? `?${query}` : ""}${window.location.hash}`);
    }
  }, [showAuthModal]);

  if (!showAuthModal) return null;

  function reset() {
    setError(null);
    setSuccess(null);
  }

  function switchMode(m: Mode) {
    setMode(m);
    reset();
  }

  async function handleForgotPassword() {
    reset();
    if (!email.trim()) {
      setError(tr("Enter your email above, then tap “Forgot password”.", "Escribe tu correo y luego toca «¿Olvidaste tu contraseña?»."));
      return;
    }
    setLoading(true);
    try {
      const redirectTo = `${window.location.origin}${import.meta.env.BASE_URL}`;
      const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo });
      if (error) throw error;
      setSuccess(tr("Password reset link sent! Check your email and follow the link to set a new password.", "Si el correo está registrado, recibirás un enlace para establecer una contraseña nueva."));
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : tr("Couldn't send the reset link. Please try again.", "No pudimos enviar el enlace. Intenta de nuevo."));
    } finally {
      setLoading(false);
    }
  }

  async function handlePhoneLogin() {
    reset();
    if (!smsPhone.trim()) {
      setError(tr("Enter your phone number to get a login link by text.", "Escribe tu teléfono para recibir un enlace de acceso por texto."));
      return;
    }
    setLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke("phone-login", { body: { phone: smsPhone.trim() } });
      if (error) throw error;
      setSuccess((data as any)?.message || tr("If that number is registered, a login link is on its way by text. Tap it to sign in.", "Si ese número está registrado, recibirás un enlace por texto para iniciar sesión."));
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : tr("Couldn't send the text link. Please try again.", "No pudimos enviar el enlace por texto. Intenta de nuevo."));
    } finally {
      setLoading(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    reset();

    try {
      if (mode === "sign-in") {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
      } else {
        const nameParts = fullName.trim().split(" ");
        const firstName = nameParts[0] ?? "";
        const lastName = nameParts.slice(1).join(" ") || undefined;
        const redirectUrl = `${window.location.origin}${import.meta.env.BASE_URL}verify-email`;
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            emailRedirectTo: redirectUrl,
            // email_confirmed:false drives the soft "verify your email" reminder in-app.
            data: {
              first_name: firstName,
              last_name: lastName,
              full_name: fullName,
              phone: phone.trim() || undefined,
              signup_via: "web",
              email_confirmed: false,
              sms_transactional_consent: !!phone.trim() && smsTransactionalConsent,
              sms_consent_policy_version: "2026-11-02",
            },
          },
        });
        if (error) throw error;
        // Supabase Auth owns the single confirmation email for self-service signup.
        // Avoid sending a second branded verification message here.
        // Attribute the signup to a referring creator, if any.
        try { const ref = localStorage.getItem("sp_ref"); if (ref && data.user) void supabase.functions.invoke("track-referral", { body: { code: ref, user_id: data.user.id, kind: "signup" } }); } catch { /* ignore */ }
        // With email confirmation disabled, signUp returns a session — log them straight in
        // and take them to onboarding. (If confirmation is still required, fall back to a message.)
        if (data.session) {
          setLoading(false);
          closeAuthModal();
          setLocation("/welcome");
          return;
        }
        setSuccess(tr("Account created! Check your email to confirm your address, then sign in.", "¡Cuenta creada! Confirma tu correo y luego inicia sesión."));
        setLoading(false);
        return;
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : tr("Something went wrong. Please try again.", "Algo salió mal. Intenta de nuevo."));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={closeAuthModal} />
      <div role="dialog" aria-modal="true" aria-label={tr("Spotlight sign in", "Inicio de sesión de Spotlight")} className="relative bg-white rounded-2xl shadow-2xl w-full max-w-md mx-4 max-h-[90dvh] overflow-y-auto">
        {/* Header */}
        <div className="bg-gradient-to-br from-primary to-primary/80 p-6 text-white">
          <button
            onClick={closeAuthModal}
            aria-label={tr("Close sign-in form", "Cerrar inicio de sesión")}
            className="absolute top-4 right-4 text-white/70 hover:text-white transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
          <div className="flex items-center gap-2 mb-1">
            <span className="text-2xl font-bold">Spotlight</span>
            <span className="text-xl">🇵🇷</span>
          </div>
          <p className="text-white/80 text-sm">
            {mode === "sign-in" ? tr("Welcome back! Sign in to your account.", "Inicia sesión en tu cuenta.") : tr("Create your account to get started.", "Crea tu cuenta para empezar.")}
          </p>
        </div>

        {/* Body */}
        <div className="p-6">
          {/* Mode toggle */}
          <div className="flex rounded-lg bg-muted p-1 mb-6">
            <button
              type="button"
              onClick={() => switchMode("sign-in")}
              className={`flex-1 py-1.5 rounded-md text-sm font-medium transition-all ${
                mode === "sign-in"
                  ? "bg-white text-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {tr("Sign In", "Iniciar sesión")}
            </button>
            <button
              type="button"
              onClick={() => switchMode("sign-up")}
              className={`flex-1 py-1.5 rounded-md text-sm font-medium transition-all ${
                mode === "sign-up"
                  ? "bg-white text-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {tr("Create Account", "Crear cuenta")}
            </button>
          </div>

          {error && (
            <div role="alert" className="mb-4 p-3 rounded-lg bg-destructive/10 border border-destructive/20 text-destructive text-sm">
              {error}
            </div>
          )}

          {success && (
            <div role="status" className="mb-4 p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm">
              {success}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === "sign-up" && (
              <div className="space-y-1.5">
                <Label htmlFor="fullName">{tr("Full Name", "Nombre completo")}</Label>
                <div className="relative">
                  <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                  <Input
                    id="fullName"
                    type="text"
                    placeholder="Ana García"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="pl-9"
                    required
                  />
                </div>
              </div>
            )}

            {mode === "sign-up" && (
              <div className="space-y-1.5">
                <Label htmlFor="phone">{tr("Phone", "Teléfono")} <span className="text-muted-foreground font-normal">{tr("(optional — for quick login)", "(opcional, para iniciar sesión por texto)")}</span></Label>
                <div className="relative">
                  <Phone className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                  <Input
                    id="phone"
                    type="tel"
                    placeholder="(787) 555-1234"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="pl-9"
                  />
                </div>
                {phone.trim() && (
                  <label className="mt-2 flex items-start gap-2 rounded-lg border border-border bg-muted/30 p-3 text-xs leading-relaxed text-muted-foreground">
                    <input
                      type="checkbox"
                      checked={smsTransactionalConsent}
                      onChange={(event) => setSmsTransactionalConsent(event.target.checked)}
                      className="mt-0.5 h-4 w-4 rounded border-border accent-primary"
                    />
                    <span>
                      {tr("Text me essential account and service updates. Message frequency varies; message and data rates may apply. Reply STOP to opt out or HELP for help. Consent is optional and is not a condition of using Spotlight.", "Envíame actualizaciones esenciales de mi cuenta y del servicio por texto. La frecuencia varía y pueden aplicar cargos de mensajes y datos. Responde STOP para cancelar o HELP para recibir ayuda. El consentimiento es opcional y no es requisito para usar Spotlight.")}
                    </span>
                  </label>
                )}
              </div>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="email">{tr("Email", "Correo electrónico")}</Label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input
                  id="email"
                  type="email"
                  autoComplete="email"
                  placeholder="ana@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="pl-9"
                  required
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="password">{tr("Password", "Contraseña")}</Label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input
                  id="password"
                  type="password"
                  autoComplete={mode === "sign-up" ? "new-password" : "current-password"}
                  placeholder={mode === "sign-up" ? tr("At least 6 characters", "Al menos 6 caracteres") : tr("Your password", "Tu contraseña")}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="pl-9"
                  required
                  minLength={mode === "sign-up" ? 6 : undefined}
                />
              </div>
            </div>

            {mode === "sign-in" && (
              <div className="text-right -mt-2">
                <button type="button" onClick={handleForgotPassword} className="text-xs font-medium text-primary hover:underline">
                  {tr("Forgot password?", "¿Olvidaste tu contraseña?")}
                </button>
              </div>
            )}

            <Button type="submit" className="w-full" disabled={loading}>
              {loading && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              {mode === "sign-in" ? tr("Sign In", "Iniciar sesión") : tr("Create Account", "Crear cuenta")}
            </Button>

            {mode === "sign-in" && (
              <div className="pt-1">
                <div className="relative my-3 text-center">
                  <div className="absolute inset-x-0 top-1/2 border-t border-border" />
                  <span className="relative z-10 text-xs text-muted-foreground bg-white px-2">{tr("or", "o")}</span>
                </div>
                {!smsMode ? (
                  <button type="button" onClick={() => { reset(); setSmsMode(true); }} className="w-full text-sm font-medium text-primary hover:underline">
                    {tr("📱 Log in with a text link instead", "Inicia sesión con un enlace por texto")}
                  </button>
                ) : (
                  <div className="space-y-2">
                    <Label htmlFor="smsPhone">{tr("Phone number", "Número de teléfono")}</Label>
                    <div className="relative">
                      <Phone className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                      <Input id="smsPhone" type="tel" placeholder="(787) 555-1234" value={smsPhone} onChange={(e) => setSmsPhone(e.target.value)} className="pl-9" />
                    </div>
                    <Button type="button" variant="outline" className="w-full" disabled={loading} onClick={handlePhoneLogin}>
                      {loading && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                      Text me a login link
                    </Button>
                  </div>
                )}
              </div>
            )}
          </form>

          <p className="mt-4 text-center text-xs text-muted-foreground">
            {tr("By continuing, you agree to our Terms of Service and Privacy Policy.", "Al continuar, aceptas nuestros Términos de servicio y la Política de privacidad.")}
          </p>
        </div>
      </div>
    </div>
  );
}
