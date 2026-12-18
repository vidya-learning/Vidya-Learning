FROM node:22-bookworm-slim
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
EXPOSE 8083
CMD ["npx", "expo", "start", "--web", "--host", "lan", "--port", "8083"]
