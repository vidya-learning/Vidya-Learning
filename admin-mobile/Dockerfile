FROM node:22-bookworm-slim
WORKDIR /app
COPY package*.json ./
RUN npm config set fetch-retries 5 \
  && npm config set fetch-retry-mintimeout 20000 \
  && npm config set fetch-retry-maxtimeout 120000 \
  && npm ci
COPY . .
EXPOSE 8083
CMD ["npx", "expo", "start", "--web", "--host", "lan", "--port", "8083"]
