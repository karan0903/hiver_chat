import { StateGraph, START, MemorySaver, Annotation, END } from "@langchain/langgraph";
import { modelNode, toolNode, toolRouter, ragNode } from "./nodes.js";
import { HumanMessage, AIMessage } from "@langchain/core/messages";

const memory = new MemorySaver();

const StateAnnotation = Annotation.Root({
    messages: Annotation({
        reducer: (current, update) => current.concat(update),
        default: () => []
    }),
    currentAgent: Annotation({
        reducer: (current, update) => update ?? current,
        default: () => "simple"
    })
});

function routeAgent(state) {
    const lastMessage = state.messages[state.messages.length - 1];
    
    if (!lastMessage || !lastMessage.content) {
        return state.currentAgent === "tutor" ? "tutorAgent" : "simpleAgent";
    }
    
    const content = typeof lastMessage.content === 'string' 
        ? lastMessage.content.toLowerCase() 
        : '';
    
    if (content.includes("switch to tutor") || content.includes("tutor mode")) {
        return "switchToTutor";
    }
    
    if (content.includes("switch to simple") || content.includes("normal mode")) {
        return "switchToSimple";
    }
    
    const agent = state.currentAgent || "simple";
    return agent === "tutor" ? "tutorAgent" : "simpleAgent";
}

function updateAgentNode(state, agentType) {
    const confirmMessage = agentType === "tutor"
        ? "Switched to tutor mode. Ask me questions about the documents."
        : "Switched to simple mode. I'll answer general questions.";
    
    return {
        currentAgent: agentType,
        messages: [new AIMessage(confirmMessage)]
    };
}

function switchToTutor(state) {
    return updateAgentNode(state, "tutor");
}

function switchToSimple(state) {
    return updateAgentNode(state, "simple");
}

const graph = new StateGraph(StateAnnotation)
    .addNode("simpleAgent", modelNode)
    .addNode("tutorAgent", ragNode)
    .addNode("toolNode", toolNode)
    .addNode("switchToTutor", switchToTutor)
    .addNode("switchToSimple", switchToSimple)
    .addConditionalEdges(START, routeAgent, {
        "simpleAgent": "simpleAgent",
        "tutorAgent": "tutorAgent",
        "switchToTutor": "switchToTutor",
        "switchToSimple": "switchToSimple"
    })
    .addConditionalEdges("simpleAgent", toolRouter, {
        "toolNode": "toolNode",
        "__end__": END
    })
    .addEdge("toolNode", "simpleAgent")
    .addEdge("tutorAgent", END)
    .addEdge("switchToTutor", END)
    .addEdge("switchToSimple", END)
    
    .compile({ checkpointer: memory });

const answerQuery = async (query, threadId = "1") => {  
    const config = { configurable: { thread_id: "1" } };
    
    let currentAgent = "simple";
    let existingMessages = [];
    
    try {
        const currentState = await graph.getState(config);
        currentAgent = currentState.values?.currentAgent || "simple";
        existingMessages = currentState.values?.messages || [];
    } catch (err) {
        console.log("New thread, using default agent");
    }
    
    const initialState = {
        messages: [...existingMessages, new HumanMessage(query)],
    };

    const result = await graph.streamEvents(initialState, {
        ...config,
        version: "v2"
    });
    
    return result;
}

export default answerQuery;