import { TavilySearch } from "@langchain/tavily";
import dotenv from "dotenv";
dotenv.config({path: "./server/.env"});

const searchTool = new TavilySearch({
    maxResults: 3,
});

export {searchTool} ;
