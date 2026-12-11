# Use uma imagem base oficial do Node.js LTS (Long Term Support)
FROM node:22-alpine AS builder

# Defina o diretório de trabalho dentro do container
WORKDIR /app

# Instale Git no estágio builder e redirecione SSH do GitHub para HTTPS
RUN apk add --no-cache git && \
    git config --global url."https://github.com/".insteadOf "ssh://git@github.com/" && \
    git config --global url."https://github.com/".insteadOf "git@github.com:"

# Evita download desnecessário do Chromium (Puppeteer não é utilizado em src/)
ENV PUPPETEER_SKIP_CHROMIUM_DOWNLOAD=true

# Copie os arquivos de definição de pacotes
COPY package.json package-lock.json* ./

# Instale todas as dependências (incluindo devDependencies para compilar TypeScript)
RUN npm ci

# Copie o restante do código da aplicação
COPY . .

# Compile o código TypeScript para JavaScript
RUN npm run build

# Remova devDependencies antes de copiar para a imagem final
RUN npm prune --omit=dev

# --- Estágio de Produção ---
FROM node:22-alpine

WORKDIR /app

# Copie as dependências de produção do estágio de build
COPY --from=builder /app/node_modules ./node_modules

# Copie a aplicação compilada do estágio de build
COPY --from=builder /app/dist ./dist

# Copie package.json e .sequelizerc (necessário para migrations/seeds)
COPY package.json .
COPY .sequelizerc .

# Crie as pastas mínimas necessárias para uploads e logs
RUN mkdir -p public/uploads public/chat-media private logs

# Exponha a porta padrão (sobrescrita em runtime pela variável PORT da hospedagem)
EXPOSE 4010

# Defina variáveis de ambiente padrão (podem ser sobrescritas pela hospedagem)
ENV NODE_ENV=production
ENV PORT=4010

# Comando para iniciar a aplicação
CMD ["node", "dist/server.js"]
