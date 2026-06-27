import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import axios from "axios";
import dotenv from "dotenv";

dotenv.config();

const BASE_URL = "https://api.adzuna.com/v1/api";

// Helper to make API requests
export async function makeRequest(endpoint: string, params: Record<string, any> = {}) {
  const ADZUNA_APP_ID = process.env.ADZUNA_APP_ID;
  const ADZUNA_APP_KEY = process.env.ADZUNA_APP_KEY;

  if (!ADZUNA_APP_ID || !ADZUNA_APP_KEY) {
    throw new Error("Missing Adzuna API credentials. Please set ADZUNA_APP_ID and ADZUNA_APP_KEY in your .env file.");
  }

  const queryParams = new URLSearchParams({
    app_id: ADZUNA_APP_ID,
    app_key: ADZUNA_APP_KEY,
    ...Object.fromEntries(
      Object.entries(params)
        .filter(([_, v]) => v !== undefined && v !== null)
        .map(([k, v]) => [k, String(v)])
    ),
  });

  try {
    const response = await axios.get(`${BASE_URL}/${endpoint}?${queryParams.toString()}`);
    return response.data;
  } catch (error: any) {
    const errorData = error.response?.data;
    throw new Error(`API Error ${error.response?.status || 'Unknown'}: ${errorData?.display || error.message || 'Unknown error'}`);
  }
}

const server = new McpServer({
  name: "Adzuna Jobs",
  version: "0.1.0",
});

const instructions = `Adzuna Jobs API - Search jobs and access labour market data across 12 countries.

IMPORTANT NOTES:
- All salary figures are ANNUAL amounts in LOCAL CURRENCY (GBP for UK, USD for US, EUR for Germany/France, etc.)
- Country codes use ISO 3166-1 alpha-2 standard (e.g., "gb", "us", "de")

SUPPORTED COUNTRIES:
- gb: United Kingdom (GBP £)
- us: United States (USD $)
- de: Germany (EUR €)
- fr: France (EUR €)
- au: Australia (AUD $)
- nz: New Zealand (NZD $)
- ca: Canada (CAD $)
- in: India (INR ₹)
- pl: Poland (PLN zł)
- br: Brazil (BRL R$)
- at: Austria (EUR €)
- za: South Africa (ZAR R)

RECOMMENDED WORKFLOWS:
1. Job Search: get_categories → search_jobs (get valid category tags first)
2. Salary Research: get_salary_histogram + get_geodata + get_salary_history
3. Company Research: get_top_companies`;

server.tool(
  "search_jobs",
  "Search for jobs on Adzuna across 12 supported countries.",
  {
    country: z.string().describe('ISO 3166-1 alpha-2 country code. Supported: "gb", "us", "de", "fr", "au", "nz", "ca", "in", "pl", "br", "at", "za"'),
    keywords: z.string().optional().describe("Space-separated search terms matched against job title and description."),
    location: z.string().optional().describe("Geographic filter with fuzzy matching. Accepts: city names, regions, postal code prefixes."),
    page: z.number().default(1).describe("Page number for pagination (starts at 1, not 0)."),
    results_per_page: z.number().default(10).describe("Results per page (default 10, max 50)."),
    salary_min: z.number().optional().describe("Minimum ANNUAL salary filter in LOCAL CURRENCY."),
    salary_max: z.number().optional().describe("Maximum ANNUAL salary filter in LOCAL CURRENCY."),
    full_time: z.boolean().optional().describe("Set true to show ONLY full-time jobs."),
    part_time: z.boolean().optional().describe("Set true to show ONLY part-time jobs."),
    contract: z.boolean().optional().describe("Set true to show ONLY contract/freelance jobs."),
    permanent: z.boolean().optional().describe("Set true to show ONLY permanent positions."),
    category: z.string().optional().describe("Job category tag from get_categories tool."),
    sort_by: z.string().optional().describe('Sort order - "date", "salary", "relevance".'),
    max_days_old: z.number().optional().describe("Maximum age of listings in days."),
  },
  async (args) => {
    const params: Record<string, any> = { results_per_page: args.results_per_page };
    
    if (args.keywords) params.what = args.keywords;
    if (args.location) params.where = args.location;
    if (args.salary_min) params.salary_min = args.salary_min;
    if (args.salary_max) params.salary_max = args.salary_max;
    if (args.full_time) params.full_time = "1";
    if (args.part_time) params.part_time = "1";
    if (args.contract) params.contract = "1";
    if (args.permanent) params.permanent = "1";
    if (args.category) params.category = args.category;
    if (args.sort_by) params.sort_by = args.sort_by;
    if (args.max_days_old) params.max_days_old = args.max_days_old;

    const data = await makeRequest(`jobs/${args.country}/search/${args.page}`, params);
    return {
      content: [{ type: "text", text: JSON.stringify(data, null, 2) }]
    };
  }
);

server.tool(
  "get_categories",
  "Get valid job category tags for a specific country.",
  {
    country: z.string().describe('ISO 3166-1 alpha-2 country code.')
  },
  async (args) => {
    const data = await makeRequest(`jobs/${args.country}/categories`);
    return {
      content: [{ type: "text", text: JSON.stringify(data, null, 2) }]
    };
  }
);

server.tool(
  "get_salary_histogram",
  "Get salary distribution histogram for jobs matching search criteria.",
  {
    country: z.string().describe('ISO 3166-1 alpha-2 country code.'),
    keywords: z.string().optional().describe("Search terms to filter jobs."),
    location: z.string().optional().describe("Location filter."),
    category: z.string().optional().describe("Category tag from get_categories."),
  },
  async (args) => {
    const params: Record<string, any> = {};
    if (args.keywords) params.what = args.keywords;
    if (args.location) params.where = args.location;
    if (args.category) params.category = args.category;

    const data = await makeRequest(`jobs/${args.country}/histogram`, params);
    return {
      content: [{ type: "text", text: JSON.stringify(data, null, 2) }]
    };
  }
);

server.tool(
  "get_top_companies",
  "Get top employers currently hiring, ranked by number of open positions.",
  {
    country: z.string().describe('ISO 3166-1 alpha-2 country code.'),
    keywords: z.string().optional().describe("Search terms to filter jobs."),
    location: z.string().optional().describe("Location filter."),
    category: z.string().optional().describe("Category tag from get_categories."),
  },
  async (args) => {
    const params: Record<string, any> = {};
    if (args.keywords) params.what = args.keywords;
    if (args.location) params.where = args.location;
    if (args.category) params.category = args.category;

    const data = await makeRequest(`jobs/${args.country}/top_companies`, params);
    return {
      content: [{ type: "text", text: JSON.stringify(data, null, 2) }]
    };
  }
);

server.tool(
  "get_geodata",
  "Get salary and job count data broken down by geographic region.",
  {
    country: z.string().describe('ISO 3166-1 alpha-2 country code.'),
    keywords: z.string().optional().describe("Search terms to filter jobs."),
    location: z.string().optional().describe("Location filter."),
    category: z.string().optional().describe("Category tag from get_categories."),
  },
  async (args) => {
    const params: Record<string, any> = {};
    if (args.keywords) params.what = args.keywords;
    if (args.location) params.where = args.location;
    if (args.category) params.category = args.category;

    const data = await makeRequest(`jobs/${args.country}/geodata`, params);
    return {
      content: [{ type: "text", text: JSON.stringify(data, null, 2) }]
    };
  }
);

server.tool(
  "get_salary_history",
  "Get historical salary trends over time for matching jobs.",
  {
    country: z.string().describe('ISO 3166-1 alpha-2 country code.'),
    keywords: z.string().optional().describe("Search terms to filter jobs."),
    location: z.string().optional().describe("Location filter."),
    category: z.string().optional().describe("Category tag from get_categories."),
    months: z.number().optional().describe("Number of months of history (default 12, max ~24).")
  },
  async (args) => {
    const params: Record<string, any> = {};
    if (args.keywords) params.what = args.keywords;
    if (args.location) params.where = args.location;
    if (args.category) params.category = args.category;
    if (args.months) params.months = args.months;

    const data = await makeRequest(`jobs/${args.country}/history`, params);
    return {
      content: [{ type: "text", text: JSON.stringify(data, null, 2) }]
    };
  }
);

server.tool(
  "get_api_version",
  "Get the current Adzuna API version.",
  {},
  async () => {
    const data = await makeRequest("version");
    return {
      content: [{ type: "text", text: JSON.stringify(data, null, 2) }]
    };
  }
);

// Start the server
async function main() {
  const ADZUNA_APP_ID = process.env.ADZUNA_APP_ID;
  const ADZUNA_APP_KEY = process.env.ADZUNA_APP_KEY;
  if (!ADZUNA_APP_ID || !ADZUNA_APP_KEY) {
    console.error("Missing Adzuna API credentials. Please set ADZUNA_APP_ID and ADZUNA_APP_KEY in your .env file.");
    process.exit(1);
  }

  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error("Adzuna MCP Server running on stdio");
}

if (import.meta.main) {
  main().catch((error) => {
    console.error("Failed to start server:", error);
    process.exit(1);
  });
}
