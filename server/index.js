import express from "express";
import cors from "cors";

import dotenv from "dotenv";
dotenv.config({path: "./server/.env"});

import healthRoutes from "./app/routes/health.route.js";
import answerQuery from "./llm/chain/graph.js";
import { createVectorStore } from "./llm/chain/rag.js";

const app = express();
app.use(express.json());

app.use(cors({
  origin: "http://localhost:3000",
  methods: "GET,POST",
  allowedHeaders: "Content-Type",
  exposedHeaders: "*"
}));

try {
  await createVectorStore();
} catch (err) {
  console.error("Error initializing vector store:", err);
}


// Routes
app.use("/health", healthRoutes);

// Default root
app.get("/", (req, res) => {
  res.send("Backend is running");
});

// app.options("*", cors());

app.post("/answer", async (req, res) => {
  const ques = req.body.message;

  try {
    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache");
    res.setHeader("Connection", "keep-alive");
    res.setHeader("Access-Control-Allow-Origin", "http://localhost:3000");

    const events = await answerQuery(ques);

    for await (const event of events) {

      // *** send ONLY model output events ***
      if (event.event === "on_chat_model_stream") {
        res.write(`data: ${JSON.stringify({ content: event.data?.chunk?.content })}\n\n`);
      }
      if (event.event === "on_chain_end" && event.name === "switchToSimple") {
        res.write(`data: ${JSON.stringify({ content: "Switched to simple mode. I'll answer general questions." })}\n\n`);
      }

      if (event.event === "on_chain_end" && event.name === "switchToTutor") {
        res.write(`data: ${JSON.stringify({ content: "Switched to tutor mode. I'll answer questions based on provided context." })}\n\n`);
      } 
    }

    res.write("data: [DONE]\n\n");
    res.end();

  } catch (err) {
    console.error(err);
    res.write(`data: ${JSON.stringify({ content: "Error: Something went wrong." })}\n\n`);
    res.write("data: [DONE]\n\n");
    res.end();
  }
});



// Start server
const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`🚀 Server running on http://localhost:${PORT}`);
});
