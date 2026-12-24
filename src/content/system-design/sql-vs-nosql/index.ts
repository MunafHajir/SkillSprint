import type { TopicContent } from "@/content/types";
import Knowledge from "./knowledge.mdx";
import Scene from "./Scene";

export const sqlVsNosql: TopicContent = {
  knowledge: {
    type: "knowledge",
    Content: Knowledge,
    check: [
      {
        id: "k1",
        prompt: "In a relational database, what is the schema?",
        options: [
          "The list of servers the database runs on",
          "The fixed set of tables and columns that every row must fit",
          "A backup copy of the data",
          "The query language",
        ],
        answer: 1,
        explain: "Every row in a table has the same columns. Changing them means a migration.",
      },
      {
        id: "k2",
        prompt: "Snip stores each user's shopping cart and always reads it by user ID. Which kind of store fits best?",
        options: ["A graph database", "A key-value store", "A wide-column store", "A spreadsheet"],
        answer: 1,
        explain: "One lookup by one key, very often: exactly what key-value stores are built for.",
      },
      {
        id: "k3",
        prompt: "What's a sensible default database for a new app with users, orders and lots of relationships?",
        options: [
          "A relational database such as PostgreSQL",
          "A graph database",
          "Files on the server's disk",
          "A different NoSQL store for every table",
        ],
        answer: 0,
        explain: "Relational is the safe default. Add specialised stores when a specific access pattern needs one.",
      },
    ],
  },
  concept: {
    type: "concept",
    Scene,
    check: [
      {
        id: "c1",
        prompt: "Showing one photo with all its comments: which version reads fewer things?",
        options: [
          "Tables: one row",
          "Documents: the whole photo, comments included, is one document",
          "They read exactly the same",
          "Neither can do it",
        ],
        answer: 1,
        explain: "The document was shaped for exactly this page. The tables need a join across three tables.",
      },
      {
        id: "c2",
        prompt: "Why does renaming Mo take more writes in the document version?",
        options: [
          "Documents are slower to write",
          "Mo's name was copied into every document that mentions Mo",
          "Documents can't be changed, only replaced",
          "The rename needs a join",
        ],
        answer: 1,
        explain: "Copying data makes reads cheap and updates expensive. Each copy must be kept in sync.",
      },
      {
        id: "c3",
        prompt: "Comments are stored inside photo documents. How do you list every comment Mo wrote?",
        options: [
          "One quick lookup",
          "Open every photo document and search its comments, or keep a second copy organised by user",
          "It's impossible",
          "Ask the tables version instead",
        ],
        answer: 1,
        explain: "Documents are fast for the questions you designed them for, and awkward for new ones.",
      },
    ],
  },
};
