import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";

async function run() {
  console.log("Connecting to the MCP server...");
  const transport = new StdioClientTransport({
    command: "bun",
    args: ["run", "src/index.ts"]
  });

  const client = new Client(
    { name: "test-client", version: "1.0.0" },
    { capabilities: {} }
  );

  await client.connect(transport);
  
  console.log("Successfully connected!");
  console.log("Searching for 'frontend nextjs' jobs in India (country code 'in')...");
  
  const result = await client.callTool({
    name: "search_jobs",
    arguments: {
      country: "in",
      keywords: "frontend nextjs"
    }
  });

  console.log("\n--- SERVER RESPONSE ---\n");
  console.log(JSON.stringify(result, null, 2));
  process.exit(0);
}

run().catch(console.error);
