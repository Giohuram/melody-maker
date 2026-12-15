export const MOODS = ["joyeux", "melancolique", "energique", "romantique", "sombre", "festif"] as const;
export const GENRES = ["pop", "rap", "rnb", "afro", "rock", "folk"] as const;
export const LANGUAGES = ["fr", "en"] as const;

export type Mood = (typeof MOODS)[number];
export type Genre = (typeof GENRES)[number];
export type Language = (typeof LANGUAGES)[number];

export interface LyricsRequest {
  theme: string;
  title?: string;
  mood: Mood;
  genre: Genre;
  language: Language;
  seed: number;
}

export interface LyricsResult {
  text: string;
  lines: string[];
  seed: number;
  mood: Mood;
  genre: Genre;
  language: Language;
}

interface LineContext {
  theme: string;
  hook: string;
}

interface VerseBank {
  plain: Array<(ctx: LineContext) => string>;
  themed: Array<(ctx: LineContext) => string>;
}

interface MoodBank {
  verses: VerseBank;
  chorus: [string, string];
  bridges: Array<[string, string]>;
}

const asMember = <T extends string>(value: unknown, allowed: readonly T[]): T | undefined => {
  if (typeof value !== "string") return undefined;
  return allowed.find((item) => item === value);
};

const clipWords = (value: string, maxWords: number): string => {
  const words = value.replace(/\s+/g, " ").trim().split(" ").filter(Boolean);
  return words.slice(0, maxWords).join(" ");
};

const motifFrom = (value: string, maxWords: number): string => {
  const words = value.replace(/[.,!?;:]+/g, "").replace(/\s+/g, " ").trim().split(" ").filter(Boolean);
  const trailing = new Set([
    "à", "a", "au", "aux", "de", "du", "des", "le", "la", "les", "un", "une",
    "sans", "dans", "sur", "pour", "avec", "et", "ou", "en", "the", "of", "to",
    "in", "on", "for", "and", "with", "from",
  ]);
  let count = Math.min(maxWords, words.length);
  while (count > 1 && trailing.has((words[count - 1] ?? "").toLowerCase())) count -= 1;
  return words.slice(0, count).join(" ");
};

const sentenceCase = (value: string): string => {
  const trimmed = value.trim();
  if (!trimmed) return trimmed;
  return trimmed.charAt(0).toUpperCase() + trimmed.slice(1);
};

const lowerFirst = (value: string): string => {
  const trimmed = value.trim();
  if (!trimmed) return trimmed;
  return trimmed.charAt(0).toLowerCase() + trimmed.slice(1);
};

export const parseLyricsRequest = (
  body: unknown
): { ok: true; value: LyricsRequest } | { ok: false; error: string } => {
  if (!body || typeof body !== "object") {
    return { ok: false, error: "Requête invalide" };
  }

  const raw = body as Record<string, unknown>;
  const theme = typeof raw.theme === "string" ? raw.theme.replace(/\s+/g, " ").trim() : "";
  if (theme.length < 3 || theme.length > 180) {
    return { ok: false, error: "Le sujet doit faire entre 3 et 180 caractères" };
  }

  let title: string | undefined;
  if (raw.title !== undefined && raw.title !== null && raw.title !== "") {
    if (typeof raw.title !== "string") return { ok: false, error: "Titre invalide" };
    title = clipWords(raw.title, 8);
    if (!title || title.length > 80) return { ok: false, error: "Titre invalide" };
  }

  const mood = asMember(raw.mood, MOODS) ?? "joyeux";
  const genre = asMember(raw.genre, GENRES) ?? "pop";
  const language = asMember(raw.language, LANGUAGES) ?? "fr";

  if (raw.mood !== undefined && raw.mood !== mood) return { ok: false, error: "Ambiance inconnue" };
  if (raw.genre !== undefined && raw.genre !== genre) return { ok: false, error: "Genre inconnu" };
  if (raw.language !== undefined && raw.language !== language) return { ok: false, error: "Langue inconnue" };

  const seed = typeof raw.seed === "number" && Number.isFinite(raw.seed)
    ? Math.abs(Math.floor(raw.seed))
    : Date.now();

  return { ok: true, value: { theme, title, mood, genre, language, seed } };
};

const mulberry32 = (seed: number): (() => number) => {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

const shuffle = <T>(items: readonly T[], rand: () => number): T[] => {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1));
    const current = copy[i];
    copy[i] = copy[j] as T;
    copy[j] = current as T;
  }
  return copy;
};

const genreLine = (genre: Genre, language: Language, theme: string): string => {
  if (language === "fr") {
    switch (genre) {
      case "pop":
        return `Tout le monde peut reprendre ${theme}`;
      case "rap":
        return `Je pose ${theme} sans faire de détour`;
      case "rnb":
        return `Ma voix dépose ${theme} contre toi`;
      case "afro":
        return `Le rythme emmène ${theme} jusqu'au jour`;
      case "rock":
        return `Les guitares poussent ${theme} plus fort`;
      case "folk":
        return `La guitare sèche raconte ${theme}`;
      default: {
        const unreachable: never = genre;
        throw new Error(`Genre non géré: ${String(unreachable)}`);
      }
    }
  }

  switch (genre) {
    case "pop":
      return `Everybody can sing along to ${theme}`;
    case "rap":
      return `I lay ${theme} down, no detour`;
    case "rnb":
      return `My voice sets ${theme} against your skin`;
    case "afro":
      return `The rhythm carries ${theme} into morning`;
    case "rock":
      return `The guitars push ${theme} louder`;
    case "folk":
      return `A dry guitar tells ${theme} slowly`;
    default: {
      const unreachable: never = genre;
      throw new Error(`Genre non géré: ${String(unreachable)}`);
    }
  }
};

const frenchBanks: Record<Mood, MoodBank> = {
  joyeux: {
    verses: {
      plain: [
        () => "Le jour se pose sans prévenir",
        () => "On ouvre grand toutes les fenêtres",
        () => "Les voisins reprennent en souriant",
        () => "Le soleil oublie de se coucher",
        () => "On danse pieds nus sur le carrelage",
      ],
      themed: [
        ({ theme }) => `${sentenceCase(theme)}, et ça suffit`,
        ({ hook }) => `Je crie ${lowerFirst(hook)} dans la rue`,
        ({ theme }) => `Il reste ${theme} sur nos lèvres`,
        ({ theme }) => `On emporte ${theme} dans le refrain`,
        ({ hook }) => `${hook} revient avec le soleil`,
      ],
    },
    chorus: ["On le chante plus fort que la ville", "Et le refrain nous tient éveillés"],
    bridges: [
      ["Si demain recommence trop tôt", "On aura déjà ce refrain"],
      ["Garde la fenêtre entrouverte", "Le couplet connaît le chemin"],
    ],
  },
  melancolique: {
    verses: {
      plain: [
        () => "La lumière baisse avant la fin",
        () => "Tes affaires restent sur la chaise",
        () => "Je compte les trains sans monter",
        () => "Le café refroidit entre les phrases",
        () => "On se quitte sans claquer la porte",
      ],
      themed: [
        ({ theme }) => `${sentenceCase(theme)}, dit tout bas`,
        ({ hook }) => `${hook}, et personne ne répond`,
        ({ theme }) => `J'ai laissé ${theme} sur le quai`,
        ({ theme }) => `Le silence répète ${theme}`,
        ({ hook }) => `Je relis ${lowerFirst(hook)} quand ça se tait`,
      ],
    },
    chorus: ["Même quand la voix se casse", "On le garde pour plus tard"],
    bridges: [
      ["Je n'efface pas le message", "Je le relis quand la ville dort"],
      ["Le manteau reste sur le dossier", "Comme si tu revenais ce soir"],
    ],
  },
  energique: {
    verses: {
      plain: [
        () => "Pas le temps de ranger la voix",
        () => "Les basses poussent les murs",
        () => "On court avant que ça s'éteigne",
        () => "Le cœur tape plus vite que le kick",
        () => "Personne ne demande la permission",
      ],
      themed: [
        ({ theme }) => `${sentenceCase(theme)} claque comme un départ`,
        ({ hook }) => `${hook}, encore une fois`,
        ({ theme }) => `On lance ${theme} dans le premier beat`,
        ({ theme }) => `Chaque mesure accélère ${theme}`,
        ({ hook }) => `${hook} ne tient plus en place`,
      ],
    },
    chorus: ["Encore, plus vite, plus haut", "Jusqu'à perdre le compte"],
    bridges: [
      ["Une mesure, et on repart", "Le souffle accroché au tempo"],
      ["Si le sol tremble, tant mieux", "On était venus pour ça"],
    ],
  },
  romantique: {
    verses: {
      plain: [
        () => "Ta main trouve la mienne sans chercher",
        () => "La chambre garde notre chaleur",
        () => "Je dis ton prénom plus doucement",
        () => "On reste quand la chanson finit",
        () => "Le souffle se cale sur le tempo",
      ],
      themed: [
        ({ theme }) => `${sentenceCase(theme)} entre deux silences`,
        ({ hook }) => `${hook}, tout près de l'oreille`,
        ({ theme }) => `Je garde ${theme} contre moi`,
        ({ theme }) => `Cette nuit rime avec ${theme}`,
        ({ hook }) => `Redis-moi ${lowerFirst(hook)} sans te presser`,
      ],
    },
    chorus: ["Tout bas, pour que tu l'entendes", "Rien que nous dans le refrain"],
    bridges: [
      ["La lumière baisse, on ne bouge pas", "Le couplet reste entre nos mains"],
      ["Si le monde parle trop fort", "On a encore cette phrase"],
    ],
  },
  sombre: {
    verses: {
      plain: [
        () => "Les couloirs gardent nos pas",
        () => "Une ampoule clignote trop longtemps",
        () => "On baisse la voix par habitude",
        () => "Le noir connaît déjà les paroles",
        () => "Personne n'allume en entrant",
      ],
      themed: [
        ({ theme }) => `${sentenceCase(theme)} sans issue apparente`,
        ({ hook }) => `${hook} derrière la porte`,
        ({ theme }) => `On traîne ${theme} jusqu'au bout`,
        ({ theme }) => `Le refrain cache ${theme}`,
        ({ hook }) => `Ne répète pas ${lowerFirst(hook)} trop haut`,
      ],
    },
    chorus: ["Dans le noir, ça reste vrai", "On ne l'éteint pas"],
    bridges: [
      ["Quelqu'un écoute de l'autre côté", "On fait comme si de rien"],
      ["La dernière marche grince encore", "On s'arrête avant le palier"],
    ],
  },
  festif: {
    verses: {
      plain: [
        () => "Les verres se lèvent avant le drop",
        () => "La piste est trop petite pour nous",
        () => "On crie le titre, on recommence",
        () => "Les lumières coupent au bon moment",
        () => "Minuit arrive en avance",
      ],
      themed: [
        ({ theme }) => `${sentenceCase(theme)} sur toutes les bouches`,
        ({ hook }) => `${hook}, toute la salle`,
        ({ theme }) => `On signe la nuit avec ${theme}`,
        ({ theme }) => `Le chœur entier reprend ${theme}`,
        ({ hook }) => `${hook} jusqu'à la dernière lumière`,
      ],
    },
    chorus: ["Toute la salle le reprend", "Jusqu'à perdre la voix ensemble"],
    bridges: [
      ["Garde encore un refrain", "La nuit n'a pas dit stop"],
      ["Si les voisins frappent au mur", "On leur laisse le couplet"],
    ],
  },
};

const englishBanks: Record<Mood, MoodBank> = {
  joyeux: {
    verses: {
      plain: [
        () => "The day shows up without a warning",
        () => "We open every window wide",
        () => "The neighbors sing it back and smile",
        () => "The sun forgets to leave the roof",
        () => "We dance barefoot across the floor",
      ],
      themed: [
        ({ theme }) => `${sentenceCase(theme)}, and that's enough`,
        ({ hook }) => `I shout ${lowerFirst(hook)} down the street`,
        ({ theme }) => `${sentenceCase(theme)} stays on our mouths`,
        ({ theme }) => `We carry ${theme} into the chorus`,
        ({ hook }) => `${hook} comes back with the sun`,
      ],
    },
    chorus: ["We sing it louder than the city", "And the chorus keeps us awake"],
    bridges: [
      ["If morning comes around too soon", "We'll already know this hook"],
      ["Leave the window cracked tonight", "The verse remembers the way"],
    ],
  },
  melancolique: {
    verses: {
      plain: [
        () => "The light drops out before the end",
        () => "Your jacket stays across the chair",
        () => "I count the trains and miss them all",
        () => "The coffee cools between the lines",
        () => "We leave without a slammed door",
      ],
      themed: [
        ({ theme }) => `${sentenceCase(theme)}, said under our breath`,
        ({ hook }) => `${hook}, and nobody answers`,
        ({ theme }) => `I left ${theme} on the platform`,
        ({ theme }) => `The quiet keeps repeating ${theme}`,
        ({ hook }) => `I reread ${lowerFirst(hook)} when it goes still`,
      ],
    },
    chorus: ["Even when the voice gives out", "We keep it for a later night"],
    bridges: [
      ["I don't delete the message", "I read it when the block goes dark"],
      ["The coat stays on the back of the chair", "Like you might still come through"],
    ],
  },
  energique: {
    verses: {
      plain: [
        () => "No time to put the vocal down",
        () => "The bass is pushing at the walls",
        () => "We run before the lights cut out",
        () => "My heart is faster than the kick",
        () => "Nobody stops to ask permission",
      ],
      themed: [
        ({ theme }) => `${sentenceCase(theme)} hits like a starting gun`,
        ({ hook }) => `${hook}, one more time`,
        ({ theme }) => `We throw ${theme} on the first beat`,
        ({ theme }) => `Every bar speeds up ${theme}`,
        ({ hook }) => `${hook} won't stay in one place`,
      ],
    },
    chorus: ["Again, faster, higher", "Until we lose the count"],
    bridges: [
      ["One bar and we take off", "Breath caught on the tempo"],
      ["If the floor shakes, good", "That's what we came here for"],
    ],
  },
  romantique: {
    verses: {
      plain: [
        () => "Your hand finds mine without looking",
        () => "The room keeps hold of all our heat",
        () => "I say your name a little softer",
        () => "We stay after the record ends",
        () => "Our breathing locks onto the tempo",
      ],
      themed: [
        ({ theme }) => `${sentenceCase(theme)} between two silences`,
        ({ hook }) => `${hook}, right against your ear`,
        ({ theme }) => `I keep ${theme} close tonight`,
        ({ theme }) => `This night rhymes with ${theme}`,
        ({ hook }) => `Say ${lowerFirst(hook)} again, slower`,
      ],
    },
    chorus: ["Quiet, so you hear it", "Just us inside the chorus"],
    bridges: [
      ["The light goes down, we don't move", "The verse stays in our hands"],
      ["If the world gets too loud", "We still have this one line"],
    ],
  },
  sombre: {
    verses: {
      plain: [
        () => "The hallway keeps a map of our steps",
        () => "One bulb flickers past its time",
        () => "We lower our voices out of habit",
        () => "The dark already knows the words",
        () => "Nobody hits the switch walking in",
      ],
      themed: [
        ({ theme }) => `${sentenceCase(theme)} with no clear way out`,
        ({ hook }) => `${hook} behind the door`,
        ({ theme }) => `We drag ${theme} all the way`,
        ({ theme }) => `The chorus hides ${theme}`,
        ({ hook }) => `Don't say ${lowerFirst(hook)} too loud`,
      ],
    },
    chorus: ["In the dark, it still holds", "We don't turn it off"],
    bridges: [
      ["Somebody listens through the wall", "We act like we don't hear"],
      ["The last stair still complains", "We stop before the landing"],
    ],
  },
  festif: {
    verses: {
      plain: [
        () => "The glasses rise before the drop",
        () => "The floor was never built for this",
        () => "We yell the title, start again",
        () => "The lights cut out right on the one",
        () => "Midnight shows up way too early",
      ],
      themed: [
        ({ theme }) => `${sentenceCase(theme)} on every mouth`,
        ({ hook }) => `${hook}, the whole room`,
        ({ theme }) => `We sign the night with ${theme}`,
        ({ theme }) => `Every voice comes back with ${theme}`,
        ({ hook }) => `${hook} until the last light`,
      ],
    },
    chorus: ["The whole room sings it back", "Until we lose the voice together"],
    bridges: [
      ["Keep one chorus in your pocket", "The night has not called time"],
      ["If the neighbors hit the wall", "We'll leave them with the verse"],
    ],
  },
};

const bankFor = (mood: Mood, language: Language): MoodBank => {
  switch (language) {
    case "fr":
      switch (mood) {
        case "joyeux":
          return frenchBanks.joyeux;
        case "melancolique":
          return frenchBanks.melancolique;
        case "energique":
          return frenchBanks.energique;
        case "romantique":
          return frenchBanks.romantique;
        case "sombre":
          return frenchBanks.sombre;
        case "festif":
          return frenchBanks.festif;
        default: {
          const unreachable: never = mood;
          throw new Error(`Ambiance non gérée: ${String(unreachable)}`);
        }
      }
    case "en":
      switch (mood) {
        case "joyeux":
          return englishBanks.joyeux;
        case "melancolique":
          return englishBanks.melancolique;
        case "energique":
          return englishBanks.energique;
        case "romantique":
          return englishBanks.romantique;
        case "sombre":
          return englishBanks.sombre;
        case "festif":
          return englishBanks.festif;
        default: {
          const unreachable: never = mood;
          throw new Error(`Ambiance non gérée: ${String(unreachable)}`);
        }
      }
    default: {
      const unreachable: never = language;
      throw new Error(`Langue non gérée: ${String(unreachable)}`);
    }
  }
};

const sectionLabels = (language: Language): { verse: string; chorus: string; bridge: string } => {
  switch (language) {
    case "fr":
      return { verse: "Couplet", chorus: "Refrain", bridge: "Pont" };
    case "en":
      return { verse: "Verse", chorus: "Chorus", bridge: "Bridge" };
    default: {
      const unreachable: never = language;
      throw new Error(`Langue non gérée: ${String(unreachable)}`);
    }
  }
};

const renderVerse = (
  bank: VerseBank,
  ctx: LineContext,
  rand: () => number,
  closingLine?: string
): string[] => {
  const plain = shuffle(bank.plain, rand);
  const themed = shuffle(bank.themed, rand);
  const lines = [
    plain[0]?.(ctx) ?? ctx.hook,
    themed[0]?.(ctx) ?? ctx.theme,
    plain[1]?.(ctx) ?? ctx.hook,
    closingLine ?? themed[1]?.(ctx) ?? ctx.theme,
  ];
  return lines;
};

export const composeLyrics = (request: LyricsRequest): LyricsResult => {
  const rand = mulberry32(request.seed);
  const theme = motifFrom(request.theme, 4);
  const hook = sentenceCase(request.title ? clipWords(request.title, 6) : clipWords(request.theme, 5));
  const ctx: LineContext = { theme, hook };
  const bank = bankFor(request.mood, request.language);
  const labels = sectionLabels(request.language);

  const verseOnePlain = shuffle(bank.verses.plain, rand);
  const verseOneThemed = shuffle(bank.verses.themed, rand);
  const verse1 = [
    verseOnePlain[0]?.(ctx) ?? hook,
    verseOneThemed[0]?.(ctx) ?? theme,
    verseOnePlain[1]?.(ctx) ?? hook,
    verseOneThemed[1]?.(ctx) ?? theme,
  ];

  const usedPlain = new Set(verse1);
  const usedThemed = new Set(verse1);
  const verseTwoBank: VerseBank = {
    plain: bank.verses.plain.filter((line) => !usedPlain.has(line(ctx))),
    themed: bank.verses.themed.filter((line) => !usedThemed.has(line(ctx))),
  };
  const verse2 = renderVerse(verseTwoBank, ctx, rand, genreLine(request.genre, request.language, theme));

  const chorus = [hook, bank.chorus[0], hook, bank.chorus[1]];
  const bridgePair = bank.bridges[Math.floor(rand() * bank.bridges.length)] ?? bank.bridges[0];

  const blocks = [
    [`${labels.verse} 1:`, ...verse1],
    [`${labels.chorus}:`, ...chorus],
    [`${labels.verse} 2:`, ...verse2],
    [`${labels.bridge}:`, ...bridgePair],
    [`${labels.chorus}:`, ...chorus],
  ];

  const text = blocks.map((block) => block.join("\n")).join("\n\n");
  const lines = text.split("\n").map((line) => line.trim()).filter((line) => line.length > 0);

  return {
    text,
    lines,
    seed: request.seed,
    mood: request.mood,
    genre: request.genre,
    language: request.language,
  };
};
