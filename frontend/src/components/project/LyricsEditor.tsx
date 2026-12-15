import { useState, useRef } from "react";
import { motion } from "framer-motion";
import { AlignLeft, Check, Copy, FileText, Hash, Loader2, Sparkles, Trash2, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { api } from "@/lib/api";

interface LyricsEditorProps {
  lyrics: string[];
  onChange: (lines: string[]) => void;
  title?: string;
  artist?: string;
}

const MOODS = [
  { id: "joyeux", label: "Joyeux" },
  { id: "melancolique", label: "Mélancolique" },
  { id: "energique", label: "Énergique" },
  { id: "romantique", label: "Romantique" },
  { id: "sombre", label: "Sombre" },
  { id: "festif", label: "Festif" },
] as const;

const GENRES = [
  { id: "pop", label: "Pop" },
  { id: "rap", label: "Rap" },
  { id: "rnb", label: "R&B" },
  { id: "afro", label: "Afro" },
  { id: "rock", label: "Rock" },
  { id: "folk", label: "Folk" },
] as const;

const selectClass = "h-10 w-full rounded-md border border-border/60 bg-muted/40 px-3 text-sm text-foreground";

const linesFromText = (value: string): string[] =>
  value.split("\n").map((line) => line.trim()).filter((line) => line.length > 0);

const LyricsEditor = ({ lyrics, onChange, title, artist }: LyricsEditorProps) => {
  const [rawText, setRawText] = useState(lyrics.join("\n"));
  const [theme, setTheme] = useState("");
  const [mood, setMood] = useState<(typeof MOODS)[number]["id"]>("joyeux");
  const [genre, setGenre] = useState<(typeof GENRES)[number]["id"]>("pop");
  const [language, setLanguage] = useState<"fr" | "en">("fr");
  const [isGenerating, setIsGenerating] = useState(false);
  const [generateError, setGenerateError] = useState("");
  const [copied, setCopied] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const applyText = (value: string) => {
    setRawText(value);
    onChange(linesFromText(value));
  };

  const handleFileImport = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (loadEvent) => {
      const content = String(loadEvent.target?.result ?? "").replace(/\[\d+:\d+\.\d+\]/g, "").trim();
      applyText(content);
    };
    reader.readAsText(file);
  };

  const generate = async () => {
    const subject = theme.trim();
    if (subject.length < 3) {
      setGenerateError("Décris le sujet en quelques mots (3 caractères minimum).");
      return;
    }

    setGenerateError("");
    setIsGenerating(true);
    try {
      const result = await api.lyrics.generate({
        theme: subject,
        title: title?.trim() || undefined,
        mood,
        genre,
        language,
        seed: Date.now(),
      });
      applyText(result.text);
    } catch (error) {
      setGenerateError(error instanceof Error ? error.message : "Génération impossible");
    } finally {
      setIsGenerating(false);
    }
  };

  const copyLyrics = async () => {
    if (!rawText.trim()) return;
    try {
      await navigator.clipboard.writeText(rawText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setGenerateError("Impossible de copier. Sélectionne le texte à la main.");
    }
  };

  const lines = rawText.split("\n");
  const wordCount = lyrics.reduce((acc, line) => acc + line.split(" ").filter(Boolean).length, 0);
  const exampleLyrics = `Couplet 1:
Les lumières restent allumées
On range nos voix dans les poches
Chaque mesure cherche sa place
Le refrain connaît déjà la route

Refrain:
On part quand même
Même si la ville se tait
On part quand même
Le couplet nous suit des pas`;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-heading text-xl font-bold mb-1">Paroles</h2>
        <p className="text-sm text-muted-foreground">
          Génère un brouillon à partir d'un sujet, ou colle tes propres paroles. Tu pourras tout modifier avant de partager.
        </p>
      </div>

      <div className="rounded-xl border border-border/40 bg-muted/20 p-4 space-y-3">
        <div className="flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-primary" />
          <p className="text-sm font-semibold">Générer un brouillon</p>
        </div>
        <p className="text-xs text-muted-foreground">
          {title?.trim() ? `Le refrain reprend « ${title.trim()} ».` : "Ajoute un titre en haut pour qu'il devienne le refrain."}
          {artist?.trim() ? ` Artiste : ${artist.trim()}.` : ""}
        </p>
        <Textarea
          value={theme}
          onChange={(event) => setTheme(event.target.value)}
          placeholder="Sujet de la chanson — ex. partir à l'aube, un été à Dakar, une rupture dans le RER"
          className="min-h-[72px] bg-background/60 border-border/50"
        />
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          <label className="space-y-1">
            <span className="text-xs text-muted-foreground">Ambiance</span>
            <select className={selectClass} value={mood} onChange={(event) => setMood(event.target.value as typeof mood)}>
              {MOODS.map((option) => (
                <option key={option.id} value={option.id}>{option.label}</option>
              ))}
            </select>
          </label>
          <label className="space-y-1">
            <span className="text-xs text-muted-foreground">Genre</span>
            <select className={selectClass} value={genre} onChange={(event) => setGenre(event.target.value as typeof genre)}>
              {GENRES.map((option) => (
                <option key={option.id} value={option.id}>{option.label}</option>
              ))}
            </select>
          </label>
          <label className="space-y-1">
            <span className="text-xs text-muted-foreground">Langue</span>
            <select className={selectClass} value={language} onChange={(event) => setLanguage(event.target.value as "fr" | "en")}>
              <option value="fr">Français</option>
              <option value="en">Anglais</option>
            </select>
          </label>
        </div>
        {generateError && <p className="text-sm text-destructive">{generateError}</p>}
        <Button
          type="button"
          onClick={() => { void generate(); }}
          disabled={isGenerating}
          className="gap-2 bg-gradient-primary text-primary-foreground border-0 hover:opacity-90"
        >
          {isGenerating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
          {lyrics.length > 0 ? "Nouvelle version" : "Générer les paroles"}
        </Button>
      </div>

      <div className="flex items-center gap-3 flex-wrap">
        <Button variant="outline" size="sm" onClick={() => fileRef.current?.click()} className="gap-2 border-border/60">
          <Upload className="w-4 h-4" />
          Importer .txt / .lrc
        </Button>
        <input ref={fileRef} type="file" accept=".txt,.lrc" className="hidden" onChange={handleFileImport} />
        <Button
          variant="outline"
          size="sm"
          onClick={() => applyText("")}
          className="gap-2 border-border/60 text-muted-foreground"
        >
          <Trash2 className="w-4 h-4" />
          Effacer
        </Button>
        <Button
          variant="outline"
          size="sm"
          onClick={() => { void copyLyrics(); }}
          disabled={!rawText.trim()}
          className="gap-2 border-border/60"
        >
          {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
          {copied ? "Copié" : "Copier"}
        </Button>
        {rawText.length === 0 && (
          <Button variant="ghost" size="sm" onClick={() => applyText(exampleLyrics)} className="gap-2 text-primary">
            Exemple
          </Button>
        )}
        <div className="ml-auto flex items-center gap-4 text-xs text-muted-foreground">
          <span className="flex items-center gap-1"><Hash className="w-3.5 h-3.5" />{lyrics.length} lignes</span>
          <span className="flex items-center gap-1"><AlignLeft className="w-3.5 h-3.5" />{wordCount} mots</span>
        </div>
      </div>

      <div className="flex gap-0 glass rounded-xl border border-border/40 overflow-hidden">
        <div className="py-3 px-3 bg-muted/20 border-r border-border/30 select-none min-w-[48px]">
          {(lines.length > 0 ? lines : [""]).map((_, index) => (
            <div key={index} className="font-mono text-xs text-muted-foreground/50 leading-6 text-right">
              {index + 1}
            </div>
          ))}
        </div>
        <Textarea
          value={rawText}
          onChange={(event) => applyText(event.target.value)}
          placeholder={"Couplet 1:\nLes lumières restent allumées\nOn range nos voix dans les poches\n\nRefrain:\nOn part quand même"}
          className="flex-1 border-0 rounded-none bg-transparent font-mono text-sm leading-6 resize-none min-h-[280px] focus-visible:ring-0 focus-visible:ring-offset-0 py-3"
          spellCheck
        />
      </div>

      {lyrics.length > 0 && (
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="glass rounded-xl p-4 border border-border/40">
          <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-3 flex items-center gap-2">
            <FileText className="w-3.5 h-3.5" />
            Lignes détectées ({lyrics.length})
          </p>
          <div className="space-y-1 max-h-40 overflow-y-auto pr-1">
            {lyrics.map((line, index) => (
              <div key={`${line}-${index}`} className="flex items-start gap-3 text-sm py-1">
                <span className="font-mono text-xs text-muted-foreground/60 w-6 shrink-0 mt-0.5">{index + 1}</span>
                <span className="text-foreground/80">{line}</span>
              </div>
            ))}
          </div>
        </motion.div>
      )}

      <div className="glass rounded-xl p-4 border border-border/30">
        <p className="text-xs font-semibold text-muted-foreground mb-2 uppercase tracking-wide">Conseils</p>
        <ul className="text-xs text-muted-foreground space-y-1">
          <li>Le titre saisi en haut devient le refrain s'il est rempli.</li>
          <li>Chaque ligne non vide devient un carton dans la vidéo. Retire « Couplet » ou « Refrain » si tu ne veux pas les afficher.</li>
          <li>Garde des lignes courtes, environ 3 à 8 mots, pour l'écran.</li>
          <li>Les fichiers .lrc sont acceptés : les timestamps sont retirés.</li>
        </ul>
      </div>
    </div>
  );
};

export default LyricsEditor;
