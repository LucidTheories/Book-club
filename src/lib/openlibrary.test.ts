import { describe, expect, it } from "vitest";
import { editionToDetails, normalizeIsbn, parseSearch, parseToc, pickBestEdition } from "./openlibrary";

describe("normalizeIsbn", () => {
  it("accepts ISBN-10 and ISBN-13 with dashes or spaces", () => {
    expect(normalizeIsbn("978-0-441-17271-9")).toBe("9780441172719");
    expect(normalizeIsbn("0 441 17271 7")).toBe("0441172717");
    expect(normalizeIsbn("080442957x")).toBe("080442957X");
  });
  it("rejects titles", () => {
    expect(normalizeIsbn("Dune")).toBeNull();
    expect(normalizeIsbn("1984")).toBeNull();
  });
});

describe("parseToc", () => {
  it("reads a simple list and skips front matter", () => {
    expect(
      parseToc([
        { level: 0, title: "Contents" },
        { level: 0, label: "1", title: "The Boy Who Lived", pagenum: "1" },
        { level: 0, label: "2", title: "The Vanishing Glass", pagenum: "18" },
        { level: 0, title: "Acknowledgments" },
      ]),
    ).toEqual(["The Boy Who Lived", "The Vanishing Glass"]);
  });

  it("keeps chapters, not part headings, when nested", () => {
    expect(
      parseToc([
        { level: 0, title: "Part One" },
        { level: 1, title: "Chapter 1" },
        { level: 1, title: "Chapter 2" },
        { level: 0, title: "Part Two" },
        { level: 1, title: "Chapter 3" },
      ]),
    ).toEqual(["Chapter 1", "Chapter 2", "Chapter 3"]);
  });

  it("uses the label when there is no title, and accepts old string entries", () => {
    expect(parseToc([{ label: "I" }, { label: "II" }])).toEqual(["I", "II"]);
    expect(parseToc(["One", "Two"] as never)).toEqual(["One", "Two"]);
  });

  it("returns nothing for missing or useless lists", () => {
    expect(parseToc(undefined)).toEqual([]);
    expect(parseToc([{ title: "" }, { title: "Contents" }])).toEqual([]);
    expect(parseToc([{ title: "Only one" }])).toEqual([]);
  });
});

describe("parseSearch", () => {
  it("maps search results", () => {
    expect(
      parseSearch({
        docs: [
          {
            key: "/works/OL893415W",
            title: "Dune",
            author_name: ["Frank Herbert"],
            cover_i: 11481354,
            number_of_pages_median: 604,
            first_publish_year: 1965,
          },
          { title: "No key" },
        ],
      }),
    ).toEqual([
      {
        workKey: "OL893415W",
        title: "Dune",
        author: "Frank Herbert",
        coverUrl: "https://covers.openlibrary.org/b/id/11481354-M.jpg",
        pages: 604,
        year: 1965,
      },
    ]);
  });
});

describe("pickBestEdition / editionToDetails", () => {
  const plain = { key: "/books/OL1M", title: "Dune", number_of_pages: 412 };
  const withToc = {
    key: "/books/OL2M",
    title: "Dune",
    covers: [42],
    number_of_pages: 535,
    works: [{ key: "/works/OL893415W" }],
    table_of_contents: [{ title: "Book One: Dune" }, { title: "Book Two: Muad'Dib" }, { title: "Book Three: The Prophet" }],
  };

  it("prefers an edition with a chapter list", () => {
    expect(pickBestEdition([plain, withToc])).toBe(withToc);
    expect(pickBestEdition([{ key: "/books/OL3M" }, plain])).toBe(plain);
    expect(pickBestEdition([])).toBeNull();
  });

  it("builds details", () => {
    expect(editionToDetails(withToc, { author: "Frank Herbert" })).toEqual({
      workKey: "OL893415W",
      editionKey: "OL2M",
      title: "Dune",
      author: "Frank Herbert",
      coverUrl: "https://covers.openlibrary.org/b/id/42-M.jpg",
      pages: 535,
      chapters: ["Book One: Dune", "Book Two: Muad'Dib", "Book Three: The Prophet"],
    });
  });
});
