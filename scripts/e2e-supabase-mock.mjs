import { createServer } from "node:http";

const server = createServer((request, response) => {
  response.setHeader("Access-Control-Allow-Origin", "*");
  response.setHeader("Access-Control-Allow-Methods", "GET, HEAD, POST, PATCH, DELETE, OPTIONS");
  response.setHeader(
    "Access-Control-Allow-Headers",
    "authorization, apikey, content-type, prefer, x-client-info",
  );
  response.setHeader("Cache-Control", "no-store");

  if (request.method === "OPTIONS") {
    response.writeHead(204).end();
    return;
  }

  if (request.url === "/health") {
    response.writeHead(200, { "Content-Type": "text/plain" }).end("ok");
    return;
  }

  if (request.url?.startsWith("/auth/v1/user")) {
    response.writeHead(401, { "Content-Type": "application/json" });
    response.end(
      JSON.stringify({ message: "E2E has no authenticated user", code: "invalid_token" }),
    );
    return;
  }

  if (request.url?.startsWith("/rest/v1/")) {
    response.writeHead(200, {
      "Content-Type": "application/json",
      "Content-Range": "0-0/0",
    });
    response.end("[]");
    return;
  }

  response.writeHead(404, { "Content-Type": "application/json" });
  response.end(JSON.stringify({ message: "Not found in E2E mock" }));
});

server.listen(54321, "127.0.0.1", () => {
  console.log("E2E Supabase mock listening at http://127.0.0.1:54321");
});
