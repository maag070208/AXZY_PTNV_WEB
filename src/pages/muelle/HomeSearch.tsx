import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { FaBook, FaBullhorn, FaSearch, FaTh, FaUser } from "react-icons/fa";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import { APP_SCREENS, isScreenVisible, type AppScreen } from "@entities/permission";
import { muelleApi, muelleV3Api, type MuelleAnnouncement, type MuelleManual } from "@entities/muelle";
import { useCurrentRole, usePermissions } from "@entities/user";
import { normalizeText } from "@shared/lib/normalizeText";
import { dyn } from "@shared/i18n/dyn";

interface Props {
  signedIn: boolean;
  /** Lo que ya trajo la portada; con sesión se completa al empezar a escribir. */
  announcements: MuelleAnnouncement[];
  manuals: MuelleManual[];
  onOpenAnnouncement: (row: MuelleAnnouncement) => void;
  onOpenManual: (row: MuelleManual) => void;
}

interface Hit {
  id: string;
  title: string;
  detail: string;
  onOpen: () => void;
}

const MAX_PER_GROUP = 5;

const leavesOf = (screen: AppScreen): AppScreen[] =>
  screen.children?.length ? screen.children.flatMap(leavesOf) : [screen];

/** Buscador de Inicio: los resultados salen debajo, sin bajar por la página. */
export function HomeSearch({ signedIn, announcements, manuals, onOpenAnnouncement, onOpenManual }: Props) {
  const { t } = useTranslation(["muelle", "common"]);
  const tr = useMemo(() => dyn(t), [t]);
  const navigate = useNavigate();
  const permissions = usePermissions();
  const role = useCurrentRole();
  const box = useRef<HTMLDivElement>(null);
  const requested = useRef(false);
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [library, setLibrary] = useState<MuelleManual[] | null>(null);
  const [people, setPeople] = useState<{ id: string; name: string; detail: string }[]>([]);
  const [found, setFound] = useState<{ query: string; rows: MuelleAnnouncement[] } | null>(null);

  const needle = normalizeText(query);

  useEffect(() => {
    const close = (event: PointerEvent) => {
      if (!box.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, []);

  // La biblioteca y el directorio se piden una sola vez, al usar el buscador.
  const loadOnce = () => {
    if (!signedIn || requested.current) return;
    requested.current = true;
    muelleApi.manuals().then(setLibrary).catch(() => undefined);
    muelleV3Api
      .directory()
      .then((rows) =>
        setPeople(
          rows.map((row) => ({
            id: row.id,
            name: row.name,
            detail: [row.jobTitle, row.departmentName].filter(Boolean).join(" · "),
          }))
        )
      )
      .catch(() => undefined);
  };

  // Los avisos anteriores los busca el servidor (la portada solo trae los recientes).
  useEffect(() => {
    const text = query.trim();
    if (!signedIn || text.length < 2) return;
    let alive = true;
    const timer = window.setTimeout(() => {
      muelleApi
        .announcements({ q: text, pageSize: MAX_PER_GROUP })
        .then((page) => alive && setFound({ query: text, rows: page.items }))
        .catch(() => undefined);
    }, 300);
    return () => {
      alive = false;
      window.clearTimeout(timer);
    };
  }, [query, signedIn]);

  const groups = useMemo(() => {
    if (needle.length < 2) return [];
    const has = (...values: (string | null | undefined)[]) => {
      const text = normalizeText(values.filter(Boolean).join(" "));
      return needle.split(/\s+/).every((word) => text.includes(word));
    };
    const recent = announcements.filter((row) => has(row.title, row.body, row.departmentName));
    const older = found?.query === query.trim() ? found.rows : [];
    const news = [...recent, ...older.filter((row) => !recent.some((item) => item.id === row.id))];
    const screens = signedIn
      ? APP_SCREENS.filter((screen) => isScreenVisible(permissions, screen, role ?? undefined))
          .flatMap(leavesOf)
          .filter((screen) => screen.path && isScreenVisible(permissions, screen, role ?? undefined))
      : [];
    const rows: { key: string; icon: ReactNode; hits: Hit[] }[] = [
      {
        key: "manuals",
        icon: <FaBook size={14} />,
        hits: (library ?? manuals)
          .filter((row) => has(row.title, row.description, row.departmentName, row.fileName, tr(`manuals.topics.${row.topic}`)))
          .map((row) => ({
            id: row.id,
            title: row.title,
            detail: [tr(`kind.${row.kind}`), row.departmentName].filter(Boolean).join(" · "),
            onOpen: () => onOpenManual(row),
          })),
      },
      {
        key: "announcements",
        icon: <FaBullhorn size={14} />,
        hits: news.map((row) => ({
          id: row.id,
          title: row.title,
          detail: row.departmentName ?? t("home.allHotel"),
          onOpen: () => onOpenAnnouncement(row),
        })),
      },
      {
        key: "people",
        icon: <FaUser size={14} />,
        hits: people
          .filter((row) => has(row.name, row.detail))
          .map((row) => ({
            id: row.id,
            title: row.name,
            detail: row.detail,
            onOpen: () => navigate(`/muelle/directory?person=${row.id}`),
          })),
      },
      {
        key: "screens",
        icon: <FaTh size={14} />,
        hits: screens
          .filter((screen) => has(tr(`common:${screen.labelKey}`)))
          .map((screen) => ({
            id: screen.id,
            title: tr(`common:${screen.labelKey}`),
            detail: t("home.search.openScreen"),
            onOpen: () => navigate(screen.path!),
          })),
      },
    ];
    return rows
      .filter((group) => group.hits.length > 0)
      .map((group) => ({ ...group, hits: group.hits.slice(0, MAX_PER_GROUP) }));
  }, [needle, query, announcements, manuals, library, people, found, permissions, role, signedIn, navigate, onOpenAnnouncement, onOpenManual, t, tr]);

  const pick = (hit: Hit) => {
    setOpen(false);
    hit.onOpen();
  };
  const showList = open && needle.length >= 2;

  return (
    <div ref={box} className="relative order-3 w-full min-w-0 md:order-none md:w-auto md:flex-1">
      <form
        role="search"
        onSubmit={(event) => {
          event.preventDefault();
          const first = groups[0]?.hits[0];
          if (first) pick(first);
        }}
        className="flex min-h-11 items-center gap-3 rounded-xl bg-white/10! px-4 text-white/70 ring-1 ring-white/20 focus-within:ring-white/60"
      >
        <FaSearch size={14} aria-hidden />
        <input
          value={query}
          onFocus={() => {
            loadOnce();
            setOpen(true);
          }}
          onChange={(event) => {
            setQuery(event.target.value);
            setOpen(true);
          }}
          onKeyDown={(event) => event.key === "Escape" && setOpen(false)}
          placeholder={t("home.searchPlaceholder")}
          aria-label={t("home.searchPlaceholder")}
          className="min-h-11 w-full bg-transparent text-[16px] text-white outline-none placeholder:text-white/70"
        />
      </form>
      {showList && (
        <div className="absolute inset-x-0 top-full z-40 mt-2 max-h-[70vh] overflow-y-auto rounded-2xl border border-slate-200! bg-white p-2 shadow-2xl">
          {groups.length === 0 && <p className="px-3 py-4 text-[16px] text-slate-600">{t("home.noResults")}</p>}
          {groups.map((group) => (
            <section key={group.key} aria-label={tr(`home.search.${group.key}`)}>
              <h3 className="flex items-center gap-2 px-3 pb-1 pt-3 text-[14px]! font-bold text-slate-500!">
                {group.icon} {tr(`home.search.${group.key}`)}
              </h3>
              {group.hits.map((hit) => (
                <button
                  key={hit.id}
                  type="button"
                  onClick={() => pick(hit)}
                  className="block min-h-11 w-full cursor-pointer rounded-xl bg-transparent! px-3 py-2 text-left hover:bg-slate-100! focus-visible:bg-slate-100!"
                >
                  <span className="block text-[16px] font-semibold text-slate-900">{hit.title}</span>
                  {hit.detail && <span className="block text-[14px] text-slate-600">{hit.detail}</span>}
                </button>
              ))}
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
