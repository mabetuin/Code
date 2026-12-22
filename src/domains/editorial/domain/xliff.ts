/**
 * XLIFF 2.0 (OASIS) for the translation of contents, one <file> per content
 * item and one <unit> per text (see texts.ts). The item and the fingerprint
 * of the source text it was exported from travel in the standard metadata
 * module, so an import made from an older source is detected as stale (F23).
 *
 * Rule references stay plain text ("{{rule:key}}"): inline markup such as
 * <ph> or <pc> in a target is refused rather than guessed. The reader is
 * small on purpose: no DOCTYPE, so no external entities.
 */
export type XliffUnit = { id: string; source: string; target: string | null };
export type XliffFile = {
  itemId: string;
  original: string;
  sourceHash: string;
  units: XliffUnit[];
};
export type XliffDocument = {
  srcLang: string;
  trgLang: string;
  files: XliffFile[];
};

export class XliffError extends Error {
  override name = "XliffError";
}

const XLIFF_NS = "urn:oasis:names:tc:xliff:document:2.0";
const MDA_NS = "urn:oasis:names:tc:xliff:metadata:2.0";

function escapeText(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function escapeAttr(value: string): string {
  return escapeText(value).replace(/"/g, "&quot;");
}

export function buildXliff(doc: XliffDocument): string {
  const lines = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    `<xliff xmlns="${XLIFF_NS}" xmlns:mda="${MDA_NS}" version="2.0" srcLang="${escapeAttr(doc.srcLang)}" trgLang="${escapeAttr(doc.trgLang)}">`,
  ];
  doc.files.forEach((file, i) => {
    lines.push(
      `  <file id="f${i + 1}" original="${escapeAttr(file.original)}">`,
      '    <mda:metadata><mda:metaGroup category="code-route">',
      `      <mda:meta type="itemId">${escapeText(file.itemId)}</mda:meta>`,
      `      <mda:meta type="sourceHash">${escapeText(file.sourceHash)}</mda:meta>`,
      "    </mda:metaGroup></mda:metadata>",
    );
    for (const unit of file.units) {
      const target =
        unit.target === null
          ? ""
          : `<target>${escapeText(unit.target)}</target>`;
      lines.push(
        `    <unit id="${escapeAttr(unit.id)}"><segment><source>${escapeText(unit.source)}</source>${target}</segment></unit>`,
      );
    }
    lines.push("  </file>");
  });
  lines.push("</xliff>", "");
  return lines.join("\n");
}

// ---------------------------------------------------------------- Reader

type Element = {
  name: string;
  attrs: Record<string, string>;
  children: (Element | string)[];
};

const ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
};

function decode(text: string): string {
  return text.replace(
    /&(#x[0-9a-fA-F]+|#[0-9]+|[a-z]+);/g,
    (whole, ref: string) => {
      if (ref.startsWith("#x"))
        return String.fromCodePoint(parseInt(ref.slice(2), 16));
      if (ref.startsWith("#"))
        return String.fromCodePoint(parseInt(ref.slice(1), 10));
      const named = ENTITIES[ref];
      if (named === undefined)
        throw new XliffError(`Entité inconnue : ${whole}`);
      return named;
    },
  );
}

const localName = (name: string) => name.slice(name.indexOf(":") + 1);

function parseTree(xml: string): Element {
  if (/<!DOCTYPE/i.test(xml)) throw new XliffError("DOCTYPE refusé.");
  const root: Element = { name: "#root", attrs: {}, children: [] };
  const stack: Element[] = [root];
  const top = () => stack[stack.length - 1] as Element;
  let i = 0;
  while (i < xml.length) {
    const lt = xml.indexOf("<", i);
    if (lt === -1) {
      top().children.push(decode(xml.slice(i)));
      break;
    }
    if (lt > i) top().children.push(decode(xml.slice(i, lt)));
    if (xml.startsWith("<!--", lt)) {
      const end = xml.indexOf("-->", lt);
      if (end === -1) throw new XliffError("Commentaire non fermé.");
      i = end + 3;
    } else if (xml.startsWith("<![CDATA[", lt)) {
      const end = xml.indexOf("]]>", lt);
      if (end === -1) throw new XliffError("Section CDATA non fermée.");
      top().children.push(xml.slice(lt + 9, end));
      i = end + 3;
    } else if (xml.startsWith("<?", lt)) {
      const end = xml.indexOf("?>", lt);
      if (end === -1) throw new XliffError("Instruction non fermée.");
      i = end + 2;
    } else if (xml.startsWith("</", lt)) {
      const end = xml.indexOf(">", lt);
      const name = xml.slice(lt + 2, end).trim();
      const open = stack.pop();
      if (!open || open.name !== name || stack.length === 0) {
        throw new XliffError(`Balise fermante inattendue : </${name}>`);
      }
      i = end + 1;
    } else {
      const match =
        /^<([A-Za-z_][\w.:-]*)((?:\s+[\w.:-]+\s*=\s*(?:"[^"]*"|'[^']*'))*)\s*(\/?)>/.exec(
          xml.slice(lt),
        );
      if (!match) throw new XliffError("Balise mal formée.");
      const attrs: Record<string, string> = {};
      for (const a of (match[2] ?? "").matchAll(
        /([\w.:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g,
      )) {
        attrs[a[1] as string] = decode(a[2] ?? a[3] ?? "");
      }
      const element: Element = {
        name: match[1] as string,
        attrs,
        children: [],
      };
      top().children.push(element);
      if (match[3] !== "/") stack.push(element);
      i = lt + match[0].length;
    }
  }
  if (stack.length !== 1)
    throw new XliffError("Document incomplet : une balise n'est pas fermée.");
  return root;
}

const elements = (e: Element, name: string) =>
  e.children.filter(
    (c): c is Element => typeof c !== "string" && localName(c.name) === name,
  );

function textOf(e: Element, where: string): string {
  return e.children
    .map((c) => {
      if (typeof c === "string") return c;
      throw new XliffError(
        `${where} : balise <${localName(c.name)}> non prise en charge dans le texte.`,
      );
    })
    .join("");
}

function readUnit(unit: Element): XliffUnit {
  const id = unit.attrs.id;
  if (!id) throw new XliffError("Unité sans identifiant.");
  let source = "";
  let target: string | null = null;
  for (const part of unit.children) {
    if (typeof part === "string") continue;
    const kind = localName(part.name);
    if (kind !== "segment" && kind !== "ignorable") continue;
    const s = elements(part, "source")[0];
    if (s) source += textOf(s, `Unité ${id}`);
    const t = elements(part, "target")[0];
    if (t) target = (target ?? "") + textOf(t, `Unité ${id}`);
  }
  return { id, source, target };
}

export function parseXliff(xml: string): XliffDocument {
  const [xliff] = elements(parseTree(xml), "xliff");
  if (!xliff || xliff.attrs.version !== "2.0") {
    throw new XliffError("Seul XLIFF 2.0 est accepté.");
  }
  const { srcLang, trgLang } = xliff.attrs;
  if (!srcLang || !trgLang)
    throw new XliffError("srcLang et trgLang sont requis.");
  const files = elements(xliff, "file").map((file): XliffFile => {
    const metas = new Map<string, string>();
    for (const metadata of elements(file, "metadata"))
      for (const group of elements(metadata, "metaGroup"))
        for (const meta of elements(group, "meta"))
          metas.set(meta.attrs.type ?? "", textOf(meta, "Métadonnée").trim());
    const itemId = metas.get("itemId");
    const sourceHash = metas.get("sourceHash");
    if (!itemId || !sourceHash) {
      throw new XliffError(
        `Fichier ${file.attrs.id ?? "?"} : métadonnées itemId et sourceHash requises.`,
      );
    }
    return {
      itemId,
      original: file.attrs.original ?? "",
      sourceHash,
      units: elements(file, "unit").map(readUnit),
    };
  });
  return { srcLang, trgLang, files };
}
