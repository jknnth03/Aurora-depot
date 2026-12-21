import { MODULES } from "../../config/Modules.jsx";
import { extractUserPermissions, hasPermission } from "../../utils/permissions";

// Understands "bring me to Units", "open Users" or "punta sa Areas" in the
// browser, so opening a page never uses up an AI question.

const POLITE =
  /^(?:(?:hey|hi|hello|aurora|please|pls|kindly|can you|could you|can i|i want to|i need to|let me|(?:pwede|puwede|pede)(?: mo| ko)?(?: ba| bang)?(?: akong| ako)?|gusto kong?)\s+)+/;

const COMMAND =
  /^(?:(?:bring|take|get) (?:me|us) (?:back )?to|go(?: back)? to|goto|navigate to|open(?: up)?|show(?: me)?|(?:punta|pumunta|balik|bumalik)(?: na)?(?: tayo| ako| mo ako)? sa|(?:dalhin|dalin) (?:mo )?(?:ako )?sa|(?:paki ?)?(?:buksan|bukas|open)(?: mo)?(?: nga)?)\s+/;

const FILLER = new Set(
  "the a my page pages module screen tab section list of in to me for now please pls po nga naman ba na ang yung ung ng sa mo ko".split(
    " ",
  ),
);

const SYNONYMS = {
  home: "dashboard",
  grade: "grading",
  master: "masterlist",
  setting: "settings",
};

// "Units" and "Unit" are the same word here, and so on.
const toKey = (word) => {
  const singular = word.replace(/s$/, "");
  return (SYNONYMS[singular] ?? singular).replace(/s$/, "");
};
const toKeys = (text) => text.toLowerCase().split(/[\s-]+/).map(toKey);

const PAGES = Object.values(MODULES)
  .filter((m) => m.permissionId !== "LOGIN")
  .flatMap((m) =>
    m.children
      ? Object.values(m.children).map((c) => ({
          id: c.permissionId,
          label: c.name,
          permissionKey: c.permissionKey,
          path: `${m.path}/${c.path}`,
          keys: toKeys(c.name),
          groupKeys: toKeys(m.name),
        }))
      : [
          {
            id: m.permissionId,
            label: m.name,
            permissionKey: m.permissionKey,
            path: m.path,
            keys: toKeys(m.name),
            groupKeys: [],
          },
        ],
  );

const sameKeys = (a, b) =>
  a.length === b.length && a.every((key) => b.includes(key));

const findPages = (pages, keys) => {
  const exact = pages.filter((p) => sameKeys(p.keys, keys));
  if (exact.length) return exact;
  const group = pages.filter((p) => sameKeys(p.groupKeys, keys));
  if (group.length) return group;
  return pages.filter((p) =>
    keys.every((key) => p.keys.includes(key) || p.groupKeys.includes(key)),
  );
};

/**
 * Returns null when the text isn't a request to open a page (it then goes to
 * the AI). Otherwise returns the matching pages this user may open; an empty
 * list means the page exists but their role has no access to it.
 */
export const findPageCommand = (text, user) => {
  const clean = text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s-]/gu, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(POLITE, "");
  if (!COMMAND.test(clean)) return null;

  const words = clean
    .replace(COMMAND, "")
    .split(/[\s-]+/)
    .filter((w) => w && !FILLER.has(w));
  const keys = [...new Set(words.map(toKey))];
  if (!keys.length || !findPages(PAGES, keys).length) return null;

  const permissions = extractUserPermissions(user);
  return findPages(
    PAGES.filter((p) => hasPermission(permissions, p.permissionKey)),
    keys,
  );
};
