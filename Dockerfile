FROM oven/bun:latest

WORKDIR /app

# Copy dependency files
COPY package.json bun.lock ./

# Install dependencies
RUN bun install --frozen-lockfile

# Copy application code
COPY src/ ./src/

# Run the server
CMD ["bun", "run", "src/index.ts"]
