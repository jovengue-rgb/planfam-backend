const http = require("http");
const https = require("https");

const PORT = process.env.PORT || 3000;
const ANTHROPIC_API_KEY = process.env.ANTHROPIC_API_KEY || "";

function corsHeaders() {
  return {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Content-Type": "application/json"
  };
}

const server = http.createServer(function(req, res) {
  // CORS preflight
  if (req.method === "OPTIONS") {
    res.writeHead(204, corsHeaders());
    res.end();
    return;
  }

  if (req.method === "POST" && req.url === "/search") {
    var body = "";
    req.on("data", function(chunk) { body += chunk; });
    req.on("end", function() {
      var query = "";
      try { query = JSON.parse(body).query || ""; } catch(e) {}
      if (!query) {
        res.writeHead(400, corsHeaders());
        res.end(JSON.stringify({error: "No query provided"}));
        return;
      }

      var payload = JSON.stringify({
        model: "claude-sonnet-4-20250514",
        max_tokens: 1000,
        system: "Eres un experto en planes familiares con ninos en Cataluna y Espana. Cuando el usuario busque algo devuelve un JSON array con planes reales y verificados. Cada plan tiene estos campos: title (nombre del lugar o actividad), tagline (frase corta y directa), desc (descripcion de 2-3 frases util para padres), categoria (uno de: Parque, Interior, Cultura, Deporte, Evento, Fiesta), precio (texto corto ej: Gratis o 5-12 euros), zona (ciudad o barrio), web (URL oficial real si existe, sino null). Responde SOLO con el array JSON valido, sin texto adicional, sin backticks, sin markdown.",
        messages: [{
          role: "user",
          content: "Busco planes familiares para ninos: " + query + ". Dame entre 3 y 5 planes reales, concretos y verificados. Si mencionan una ciudad catalana o espanola busca planes en esa ciudad. Solo planes que existan de verdad."
        }]
      });

      var options = {
        hostname: "api.anthropic.com",
        path: "/v1/messages",
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-api-key": ANTHROPIC_API_KEY,
          "anthropic-version": "2023-06-01",
          "Content-Length": Buffer.byteLength(payload)
        }
      };

      var apiReq = https.request(options, function(apiRes) {
        var data = "";
        apiRes.on("data", function(chunk) { data += chunk; });
        apiRes.on("end", function() {
          try {
            var parsed = JSON.parse(data);
            var text = parsed.content && parsed.content[0] ? parsed.content[0].text : "[]";
            var clean = text.replace(/```json|```/g, "").trim();
            var results = JSON.parse(clean);
            res.writeHead(200, corsHeaders());
            res.end(JSON.stringify({results: results}));
          } catch(e) {
            res.writeHead(200, corsHeaders());
            res.end(JSON.stringify({results: []}));
          }
        });
      });

      apiReq.on("error", function(e) {
        res.writeHead(500, corsHeaders());
        res.end(JSON.stringify({error: "API error", results: []}));
      });

      apiReq.write(payload);
      apiReq.end();
    });
    return;
  }

  // Health check
  if (req.method === "GET" && req.url === "/") {
    res.writeHead(200, corsHeaders());
    res.end(JSON.stringify({status: "ok", service: "PlanFam API"}));
    return;
  }

  res.writeHead(404, corsHeaders());
  res.end(JSON.stringify({error: "Not found"}));
});

server.listen(PORT, function() {
  console.log("PlanFam backend running on port " + PORT);
});
