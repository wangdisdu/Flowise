# Build local monorepo image
# docker build --no-cache -t  flowise .

# Run image
# docker run -d -p 3000:3000 flowise

FROM node:22-alpine

# Use Alibaba Cloud Alpine mirror
RUN sed -i 's|dl-cdn.alpinelinux.org|mirrors.aliyun.com|g' /etc/apk/repositories

# Install system dependencies and build tools
RUN apk update && \
    apk add --no-cache \
        libc6-compat \
        python3 \
        py3-setuptools \
        make \
        g++ \
        build-base \
        cairo-dev \
        pango-dev \
        chromium \
        curl \
        git && \
    npm config set registry https://registry.npmmirror.com && \
    npm install -g pnpm@10

ENV PUPPETEER_SKIP_DOWNLOAD=true
ENV PUPPETEER_EXECUTABLE_PATH=/usr/bin/chromium-browser

# Use npmmirror for npm/pnpm packages and node-gyp node headers
ENV NODE_OPTIONS=--max-old-space-size=8192
ENV npm_config_registry=https://registry.npmmirror.com
ENV npm_config_disturl=https://npmmirror.com/mirrors/node
# Mirror sqlite3 prebuilt binary to avoid GitHub timeouts
ENV npm_config_sqlite3_binary_host_mirror=https://registry.npmmirror.com/-/binary/sqlite3

WORKDIR /usr/src/flowise

# Preload prebuild tarballs into prebuild-install's cache to avoid GitHub downloads.
# File names follow prebuild-install cache format: <sha256(url)[:6]>-<tarball>.
# Bump filenames when upgrading the corresponding package (currently faiss-node v0.5.1).
COPY docker-prebuilds/ /root/.npm/_prebuilds/

# Copy app source
COPY . .

# Install dependencies and build
RUN pnpm install && \
    pnpm build

# Give the node user ownership of the application files
RUN chown -R node:node .

# Switch to non-root user (node user already exists in node:20-alpine)
USER node

EXPOSE 3000

CMD [ "pnpm", "start" ]