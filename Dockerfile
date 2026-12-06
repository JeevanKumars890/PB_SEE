FROM node:22-alpine AS frontend-builder
WORKDIR /app
COPY backend/data ./backend/data
COPY frontend/package*.json ./frontend/
RUN npm --prefix frontend ci
COPY frontend ./frontend
RUN npm --prefix frontend run build

FROM alpine:3.21
ARG PB_VERSION=0.25.9
RUN apk add --no-cache ca-certificates curl unzip
WORKDIR /pb
RUN ARCH=$(uname -m) && \
    if [ "$ARCH" = "aarch64" ]; then PB_ARCH="arm64"; else PB_ARCH="amd64"; fi && \
    curl -fsSL "https://github.com/pocketbase/pocketbase/releases/download/v${PB_VERSION}/pocketbase_${PB_VERSION}_linux_${PB_ARCH}.zip" -o /tmp/pb.zip && \
    unzip /tmp/pb.zip pocketbase -d /pb && rm /tmp/pb.zip && chmod +x /pb/pocketbase

COPY backend/pb_migrations /pb/pb_migrations
COPY backend/pb_hooks /pb/pb_hooks
COPY backend/data /pb/data
COPY --from=frontend-builder /app/frontend/dist /pb/pb_public

EXPOSE 8090
CMD ["/pb/pocketbase", "serve", "--http=0.0.0.0:8090", "--dir=/pb/pb_data", "--hooksDir=/pb/pb_hooks", "--migrationsDir=/pb/pb_migrations", "--publicDir=/pb/pb_public"]
