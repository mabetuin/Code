import { describe, expect, it } from "vitest";
import {
  XliffError,
  buildXliff,
  parseXliff,
  type XliffDocument,
} from "./xliff";

const doc: XliffDocument = {
  srcLang: "fr",
  trgLang: "de",
  files: [
    {
      itemId: "0b7f6c1e-6a39-4c3e-9d0e-2f1b7a4c9e11",
      original: "lesson/fr/priorites",
      sourceHash: "a".repeat(64),
      units: [
        { id: "title", source: "Priorités & <règles>", target: "Vorfahrt" },
        { id: "summary", source: 'Qui passe "d\'abord"', target: null },
        {
          id: "sections.0.paragraphs.1",
          source: "{{rule:speed.urban}} km/h",
          target: "{{rule:speed.urban}} km/h",
        },
      ],
    },
  ],
};

describe("XLIFF 2.0 (export and import of translations)", () => {
  it("writes a standard document and reads it back", () => {
    const xml = buildXliff(doc);
    expect(xml).toContain(
      '<xliff xmlns="urn:oasis:names:tc:xliff:document:2.0"',
    );
    expect(xml).toContain('version="2.0" srcLang="fr" trgLang="de"');
    expect(xml).toContain("Priorités &amp; &lt;règles&gt;");
    expect(parseXliff(xml)).toEqual(doc);
  });

  it("reads what a translation tool typically adds", () => {
    const xml = `<?xml version="1.0" encoding="UTF-8"?>
<!-- edited -->
<xliff xmlns="urn:oasis:names:tc:xliff:document:2.0" xmlns:mda="urn:oasis:names:tc:xliff:metadata:2.0" version="2.0" srcLang="fr" trgLang="de">
  <file id="f1" original="lesson/fr/priorites">
    <mda:metadata><mda:metaGroup category="code-route">
      <mda:meta type="itemId">0b7f6c1e-6a39-4c3e-9d0e-2f1b7a4c9e11</mda:meta>
      <mda:meta type="sourceHash">${"b".repeat(64)}</mda:meta>
    </mda:metaGroup></mda:metadata>
    <unit id="title" name="title">
      <notes><note>Titre court</note></notes>
      <segment state="final"><source>Priorités</source><target><![CDATA[Vorfahrt & Co]]></target></segment>
    </unit>
    <unit id="summary"><segment><source>Résumé</source><target>Gr&#252;n &#x2192; ok</target></segment></unit>
  </file>
</xliff>`;
    const parsed = parseXliff(xml);
    expect(parsed.files[0]?.sourceHash).toBe("b".repeat(64));
    expect(parsed.files[0]?.units).toEqual([
      { id: "title", source: "Priorités", target: "Vorfahrt & Co" },
      { id: "summary", source: "Résumé", target: "Grün → ok" },
    ]);
  });

  it("refuses what it cannot import faithfully", () => {
    expect(() => parseXliff('<xliff version="1.2"></xliff>')).toThrow(
      XliffError,
    );
    expect(() =>
      parseXliff('<!DOCTYPE x [<!ENTITY e "x">]><xliff version="2.0"/>'),
    ).toThrow(/DOCTYPE/);
    const inline = buildXliff(doc).replace(
      "<target>Vorfahrt</target>",
      '<target>Vor<ph id="1"/>fahrt</target>',
    );
    expect(() => parseXliff(inline)).toThrow(/title/);
    expect(() => parseXliff(buildXliff(doc).replace("</xliff>", ""))).toThrow(
      XliffError,
    );
    const noId = buildXliff(doc).replace(
      /<mda:meta type="itemId">[^<]+<\/mda:meta>/,
      "",
    );
    expect(() => parseXliff(noId)).toThrow(/itemId/);
  });
});
