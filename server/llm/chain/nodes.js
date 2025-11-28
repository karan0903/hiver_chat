import { END } from "@langchain/langgraph";


import { searchTool } from "../tools/search.js";
import { ToolMessage, HumanMessage } from "@langchain/core/messages";
import llm from "../client.js";
import { createVectorStore } from "./rag.js";

const llmWithTools = llm.bindTools([searchTool]);
const modelNode = async (state) => {
    const result = await llmWithTools.invoke(state.messages);
    return {
        messages: [result],
    };
}

async function ragNode(state) {
    const vectorStore = await createVectorStore();
    const lastMessage = state.messages[state.messages.length - 1];
    const query = lastMessage.content;
    
    const retriever = vectorStore.asRetriever({ k: 3 });
    const docs = await retriever.invoke(query);
    
    const context = docs.map(doc => doc.pageContent).join("\n\n");
    
    const ragPrompt = `You are a helpful tutor. Answer the question based on the following context.
    
        Context:
        ${context}

        Question: ${query}

        Answer based only on the context provided above.`;
            
    const response = await llm.invoke([new HumanMessage(ragPrompt)]);
    return { messages: [response] };
}

const toolNode = async (state) => {
    const latestMessage = state.messages[state.messages.length - 1];
    const toolMsgs = [];

    for (const toolCall of latestMessage.tool_calls || []) {
        const toolName = toolCall.name;
        const toolId = toolCall.id;
        const toolArgs = toolCall.args;

        if (toolName === "tavily_search") {
            const searchResults = await searchTool.invoke(toolArgs);

            const toolMsg = new ToolMessage(JSON.stringify(searchResults), toolId);
            toolMsgs.push(toolMsg);
        }

    }

    return {
        messages: toolMsgs,
    };
  };

const toolRouter = (state) => {
    const latestMessage = state.messages[state.messages.length - 1];
    if (latestMessage.tool_calls?.length > 0) {
        return "toolNode"
    }
    return END
  }

export {
  modelNode,
  toolNode,
  toolRouter,
  ragNode
};