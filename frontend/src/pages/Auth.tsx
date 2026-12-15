import { useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { ArrowRight, Eye, EyeOff, Headphones, Lock, Mail, Mic2, Music2, User, Zap } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { useAuth } from "@/contexts/AuthContext";
import logoImg from "@/assets/lyricwave-logo.png";

interface GooglePromptMoment {
  isNotDisplayed: () => boolean;
  isSkippedMoment: () => boolean;
}

interface GoogleIdentity {
  initialize: (config: {
    client_id: string;
    callback: (response: { credential: string }) => void;
  }) => void;
  prompt: (callback: (notification: GooglePromptMoment) => void) => void;
  renderButton: (parent: HTMLElement, options: { theme: string; size: string; width: string }) => void;
}

const FloatingNote = ({ x, y, delay, symbol }: { x: string; y: string; delay: number; symbol: string }) => (
  <motion.div
    className="absolute text-primary/20 font-heading font-black select-none pointer-events-none"
    style={{ left: x, top: y, fontSize: "clamp(1.2rem, 3vw, 2rem)" }}
    initial={{ opacity: 0, y: 20 }}
    animate={{ opacity: [0, 0.4, 0], y: [-10, -40, -70] }}
    transition={{ duration: 4, delay, repeat: Infinity, ease: "easeOut" }}
  >
    {symbol}
  </motion.div>
);

const WaveBar = ({ delay, height }: { delay: number; height: number }) => (
  <div
    className="w-0.5 bg-gradient-primary rounded-full wave-bar opacity-40"
    style={{ height: `${height}px`, animationDelay: `${delay}s` }}
  />
);

const Auth = () => {
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [showPassword, setShowPassword] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const [showNewUserModal, setShowNewUserModal] = useState(false);
  const [pendingGoogleUser, setPendingGoogleUser] = useState<{ name: string; email: string } | null>(null);

  const navigate = useNavigate();
  const location = useLocation();
  const { login, signup, loginWithGoogle } = useAuth();
  const loginWithGoogleRef = useRef(loginWithGoogle);
  loginWithGoogleRef.current = loginWithGoogle;
  const googleInitialized = useRef(false);
  const destination = (location.state as { from?: { pathname?: string } } | null)?.from?.pathname || "/dashboard";

  const finishAuth = () => navigate(destination, { replace: true });

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError("");
    setIsLoading(true);
    try {
      if (mode === "signup") await signup(name.trim(), email.trim(), password);
      else await login(email.trim(), password);
      finishAuth();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Connexion impossible");
    } finally {
      setIsLoading(false);
    }
  };

  const handleDemo = async () => {
    setError("");
    setIsLoading(true);
    try {
      await login("test@test.com", "password123");
      finishAuth();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Compte démo indisponible");
    } finally {
      setIsLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID;
    if (!clientId) {
      setError("Google n'est pas configuré en local. Utilise l'email ou le compte démo.");
      return;
    }

    setError("");
    setIsLoading(true);
    try {
      if (!(window as Window & { google?: { accounts?: { id?: GoogleIdentity } } }).google?.accounts?.id) {
        await new Promise<void>((resolve, reject) => {
          const script = document.createElement("script");
          script.src = "https://accounts.google.com/gsi/client";
          script.async = true;
          script.defer = true;
          script.onload = () => resolve();
          script.onerror = () => reject(new Error("Chargement Google impossible"));
          document.head.appendChild(script);
        });
      }

      const google = (window as Window & { google?: { accounts?: { id?: GoogleIdentity } } }).google?.accounts?.id;
      if (!google) throw new Error("Google indisponible");

      if (!googleInitialized.current) {
        google.initialize({
          client_id: clientId,
          callback: (response) => {
            void (async () => {
              try {
                const result = await loginWithGoogleRef.current(response.credential);
                if (result.isNewUser) {
                  setPendingGoogleUser({ name: result.user.name, email: result.user.email });
                  setShowNewUserModal(true);
                } else {
                  finishAuth();
                }
              } catch (err) {
                setError(err instanceof Error ? err.message : "Authentification Google impossible");
              } finally {
                setIsLoading(false);
              }
            })();
          },
        });
        googleInitialized.current = true;
      }

      google.prompt((notification) => {
        if (notification.isNotDisplayed() || notification.isSkippedMoment()) {
          const host = document.getElementById("google-signin-btn");
          if (host) google.renderButton(host, { theme: "outline", size: "large", width: "100%" });
          setIsLoading(false);
        }
      });
    } catch (err) {
      setIsLoading(false);
      setError(err instanceof Error ? err.message : "Connexion Google impossible");
    }
  };

  const handleNewUserConfirm = () => {
    setShowNewUserModal(false);
    finishAuth();
  };

  const floatingNotes = [
    { x: "5%", y: "15%", delay: 0, symbol: "♪" },
    { x: "90%", y: "20%", delay: 0.8, symbol: "♫" },
    { x: "15%", y: "75%", delay: 1.5, symbol: "🎵" },
    { x: "85%", y: "65%", delay: 0.4, symbol: "♬" },
    { x: "50%", y: "8%", delay: 1.2, symbol: "♩" },
    { x: "70%", y: "85%", delay: 0.6, symbol: "🎶" },
    { x: "30%", y: "90%", delay: 1.8, symbol: "🎤" },
    { x: "95%", y: "50%", delay: 2.1, symbol: "🎸" },
  ];

  return (
    <div className="min-h-screen bg-background flex overflow-hidden relative">
      {/* Floating musical notes */}
      {floatingNotes.map((note, i) => (
        <FloatingNote key={i} {...note} />
      ))}

      {/* Ambient glows */}
      <div className="absolute top-0 left-0 w-[500px] h-[500px] bg-primary/10 rounded-full blur-[120px] pointer-events-none" />
      <div className="absolute bottom-0 right-0 w-[500px] h-[500px] bg-secondary/10 rounded-full blur-[120px] pointer-events-none" />
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[300px] h-[300px] bg-accent/5 rounded-full blur-[80px] pointer-events-none" />

      {/* Left panel — branding (hidden on mobile) */}
      <div className="hidden lg:flex lg:flex-1 relative flex-col items-center justify-center p-12 overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-br from-primary/5 via-background to-secondary/5" />

        {/* Wave visualizer */}
        <div className="absolute bottom-0 left-0 right-0 flex items-end justify-center gap-0.5 h-32 px-4 overflow-hidden">
          {Array.from({ length: 60 }, (_, i) => (
            <WaveBar key={i} delay={i * 0.04} height={Math.random() * 60 + 10} />
          ))}
        </div>

        <div className="relative z-10 text-center max-w-md">
          <motion.div
            initial={{ scale: 0.8, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ duration: 0.7 }}
            className="w-20 h-20 mx-auto mb-6 relative"
          >
            <div className="absolute inset-0 bg-gradient-primary rounded-2xl blur-xl opacity-60 animate-pulse" />
            <div className="relative w-20 h-20 bg-gradient-primary rounded-2xl flex items-center justify-center animate-float">
              <img src={logoImg} alt="LyricWave" className="w-12 h-12 object-contain" />
            </div>
          </motion.div>

          <motion.h1
            initial={{ y: 30, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ delay: 0.2 }}
            className="font-heading text-5xl font-black mb-4"
          >
            <span className="gradient-text">LyricWave</span>
          </motion.h1>

          <motion.p
            initial={{ y: 20, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ delay: 0.3 }}
            className="text-muted-foreground text-lg leading-relaxed mb-8"
          >
            Transformez votre musique en vidéos lyrics virales pour TikTok, YouTube, Instagram et plus.
          </motion.p>

          <motion.div
            initial={{ y: 20, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ delay: 0.4 }}
            className="grid grid-cols-2 gap-4"
          >
            {[
              { icon: Headphones, label: "Sync automatique", sub: "Algorithme IA" },
              { icon: Music2, label: "Multi-formats", sub: "TikTok, YouTube…" },
              { icon: Mic2, label: "Mode karaoké", sub: "Mot par mot" },
              { icon: Zap, label: "Export rapide", sub: "HD qualité" },
            ].map(({ icon: Icon, label, sub }) => (
              <div key={label} className="glass rounded-xl p-4 border border-border/40 text-left">
                <Icon className="w-5 h-5 text-primary mb-2" />
                <p className="text-sm font-semibold">{label}</p>
                <p className="text-xs text-muted-foreground">{sub}</p>
              </div>
            ))}
          </motion.div>
        </div>
      </div>

      {/* Right panel — form */}
      <div className="flex-1 flex items-center justify-center p-6 sm:p-10 relative z-10">
        <div className="w-full max-w-md">
          {/* Mobile logo */}
          <div className="lg:hidden flex items-center gap-2 justify-center mb-8">
            <img src={logoImg} alt="LyricWave" className="w-8 h-8 object-contain" />
            <span className="font-heading font-black text-2xl gradient-text">LyricWave</span>
          </div>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="glass-heavy rounded-2xl p-8 border border-border/40"
          >
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.2 }}
              className="space-y-4"
            >
              <div className="mb-2">
                <h2 className="font-heading text-2xl font-black mb-1">
                  {mode === "login" ? "Connexion" : "Créer un compte"}
                </h2>
                <p className="text-muted-foreground text-sm">
                  {mode === "login"
                    ? "Retrouve tes projets et génère les paroles de ta prochaine chanson."
                    : "Un compte suffit pour enregistrer tes paroles et tes vidéos."}
                </p>
              </div>

              <form onSubmit={(event) => { void handleSubmit(event); }} className="space-y-3">
                {mode === "signup" && (
                  <div className="relative">
                    <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                    <Input
                      value={name}
                      onChange={(event) => setName(event.target.value)}
                      placeholder="Ton nom"
                      autoComplete="name"
                      className="pl-10 h-11 bg-muted/40 border-border/50"
                    />
                  </div>
                )}
                <div className="relative">
                  <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                  <Input
                    type="email"
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    placeholder="Email"
                    autoComplete="email"
                    required
                    className="pl-10 h-11 bg-muted/40 border-border/50"
                  />
                </div>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                  <Input
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    placeholder="Mot de passe"
                    autoComplete={mode === "login" ? "current-password" : "new-password"}
                    required
                    minLength={8}
                    className="pl-10 pr-10 h-11 bg-muted/40 border-border/50"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((current) => !current)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground"
                    aria-label={showPassword ? "Masquer le mot de passe" : "Afficher le mot de passe"}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                {error && <p className="text-sm text-destructive">{error}</p>}
                <Button
                  type="submit"
                  disabled={isLoading}
                  className="w-full h-11 bg-gradient-primary text-primary-foreground border-0 font-semibold gap-2"
                >
                  {isLoading ? "Connexion..." : mode === "login" ? "Se connecter" : "Créer mon compte"}
                  {!isLoading && <ArrowRight className="w-4 h-4" />}
                </Button>
              </form>

              <Button
                type="button"
                variant="outline"
                onClick={() => { void handleDemo(); }}
                disabled={isLoading}
                className="w-full border-border/60"
              >
                Essayer le compte démo
              </Button>

              <button
                type="button"
                onClick={() => {
                  setMode((current) => current === "login" ? "signup" : "login");
                  setError("");
                }}
                className="w-full text-sm text-muted-foreground hover:text-foreground"
              >
                {mode === "login" ? "Pas encore de compte ? Inscription" : "Déjà un compte ? Connexion"}
              </button>

              <div id="google-signin-btn" className="w-full" />
              <Button
                type="button"
                onClick={() => { void handleGoogleSignIn(); }}
                disabled={isLoading}
                variant="outline"
                className="w-full h-11 border-border/60 font-semibold gap-2"
              >
                Continuer avec Google
              </Button>
            </motion.div>

            <p className="text-center text-xs text-muted-foreground mt-6">
              En continuant, vous acceptez nos{" "}
              <a href="/terms" className="hover:text-foreground">Conditions d'utilisation</a>{" "}
              et notre{" "}
              <a href="/privacy" className="hover:text-foreground">Politique de confidentialité</a>.
            </p>
          </motion.div>
        </div>
      </div>

      {/* New User Modal */}
      <Dialog open={showNewUserModal} onOpenChange={setShowNewUserModal}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Bienvenue sur LyricWave ! 🎉</DialogTitle>
            <DialogDescription>
              {pendingGoogleUser && (
                <div className="py-4">
                  <p className="text-sm text-muted-foreground mb-4">
                    Bonjour <strong>{pendingGoogleUser.name}</strong> ! Nous sommes ravis de vous accueillir.
                  </p>
                  <p className="text-sm text-muted-foreground">
                    Votre compte Google ({pendingGoogleUser.email}) a été connecté avec succès.
                    Vous pouvez maintenant commencer à créer des vidéos lyrics incroyables.
                  </p>
                </div>
              )}
            </DialogDescription>
          </DialogHeader>
          <div className="flex gap-3 mt-4">
            <Button
              variant="outline"
              onClick={handleNewUserConfirm}
              className="flex-1"
            >
              Plus tard
            </Button>
            <Button
              onClick={handleNewUserConfirm}
              className="flex-1 bg-gradient-primary text-primary-foreground border-0"
            >
              Commencer
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default Auth;
