import fs from "fs-extra";
import path from "path";
import { MemoryVectorStore } from "@langchain/classic/vectorstores/memory";
import { CohereEmbeddings } from "@langchain/cohere";
import { Document } from "@langchain/core/documents";
let vectorStoreCache = null;

async function loadDocuments(dir) {
  const files = await fs.readdir(dir);
  const txtFiles = files.filter(f => f.endsWith(".txt"));

  const docs = [];
  for (const f of txtFiles) {
    const content = await fs.readFile(path.join(dir, f), "utf-8");
    docs.push(new Document({pageContent: content,
        metadata: { filename: f } }));
  }
  return docs;
}

async function createVectorStore() {
    if (vectorStoreCache) return vectorStoreCache;
    const documents = await loadDocuments("./server/docs");

    const embeddings = new CohereEmbeddings({
    apiKey: process.env.COHERE_API_KEY,
    model: "embed-english-light-v3.0",
    });

    const vectorStore = await MemoryVectorStore.fromDocuments(documents, embeddings);
    vectorStoreCache = vectorStore;
    return vectorStore;
}

export { createVectorStore };

