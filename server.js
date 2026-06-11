const http = require("http");
const https = require("https");

const PORT = process.env.PORT || 3000;
const GEMINI_API_KEY = process.env.GEMINI_API_KEY || "";

function corsHeaders() {
  return {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Content-Type": "application/json"
  };
}

const server = http.createServer(function(req, res) {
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
        res.end(JSON.stringify({error: "No query", results: []}));
        return;
      }

      var prompt = "Eres un experto en planes familiares con ninos en Cataluna y Espana. " +
        "Busco planes para: " + query + ". " +
        "Dame entre 3 y 5 planes reales, concretos y verificados. " +
        "Si mencionan una ciudad busca planes en esa ciudad. " +
        "Responde SOLO con un array JSON valido, sin texto adicional, sin backticks, sin markdown. " +
        "Cada objeto tiene: title, tagline, desc, categoria, precio, zona, web (URL real o null).";

      var payload = JSON.stringify({
        contents: [{
          parts: [{ text: prompt }]
        }],
        generationConfig: {
          temperature: 0.3,
          maxOutputTokens: 1000
        }
      });

      var path = "/v1beta/models/gemini-1.5-flash:generateContent?key=" + GEMINI_API_KEY;

      var options = {
        hostname: "generativelanguage.googleapis.com",
        path: path,
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Content-Length": Buffer.byteLength(payload)
        }
      };

      var apiReq = https.request(options, function(apiRes) {
        var data = "";
        apiRes.on("data", function(chunk) { data += chunk; });
        apiRes.on("end", function() {
          try {
            var parsed = JSON.parse(data);
            var text = parsed.candidates[0].content.parts[0].text;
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

      apiReq.on("error", function() {
        res.writeHead(500, corsHeaders());
        res.end(JSON.stringify({results: []}));
      });

      apiReq.write(payload);
      apiReq.end();
    });
    return;
  }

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
