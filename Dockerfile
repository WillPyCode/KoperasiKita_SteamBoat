# Build frontend lalu jalankan server
FROM node:22-alpine

WORKDIR /app

# Dependensi (butuh devDependencies untuk build Vite)
COPY package*.json ./
RUN npm ci

# Kode sumber
COPY . .

# Build frontend ke frontend-web/dist
RUN npm run build

ENV NODE_ENV=production
EXPOSE 3000

CMD ["node", "server.js"]
