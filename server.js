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

      var prompt = "Dame un array JSON con 3 planes familiares reales para: " + query + ". " +
        "Cada objeto tiene exactamente estos campos: title, tagline, desc, categoria, precio, zona, web. " +
        "Responde UNICAMENTE con el array JSON. Sin texto antes ni despues. Sin backticks. Ejemplo: [{\"title\":\"Ejemplo\",\"tagline\":\"frase\",\"desc\":\"descripcion\",\"categoria\":\"Parque\",\"precio\":\"Gratis\",\"zona\":\"Barcelona\",\"web\":null}]";

      var payload = JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: { temperature: 0.1, maxOutputTokens: 1000 }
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
          console.log("Gemini raw response:", data.substring(0, 500));
          try {
            var parsed = JSON.parse(data);
            var text = parsed.candidates[0].content.parts[0].text;
            console.log("Gemini text:", text.substring(0, 300));
            // Try to extract JSON array from text
            var match = text.match(/\[[\s\S]*\]/);
            if (!match) throw new Error("No JSON array found");
            var results = JSON.parse(match[0]);
            res.writeHead(200, corsHeaders());
            res.end(JSON.stringify({results: results}));
          } catch(e) {
            console.log("Parse error:", e.message);
            res.writeHead(200, corsHeaders());
            res.end(JSON.stringify({results: [], error: e.message}));
          }
        });
      });

      apiReq.on("error", function(e) {
        console.log("Request error:", e.message);
        res.writeHead(500, corsHeaders());
        res.end(JSON.stringify({results: [], error: e.message}));
      });

      apiReq.write(payload);
      apiReq.end();
    });
    return;
  }

  if (req.method === "GET" && req.url === "/") {
    res.writeHead(200, corsHeaders());
    res.end(JSON.stringify({status: "ok", service: "PlanFam API", key: GEMINI_API_KEY ? "set" : "missing"}));
    return;
  }

  res.writeHead(404, corsHeaders());
  res.end(JSON.stringify({error: "Not found"}));
});

server.listen(PORT, function() {
  console.log("PlanFam backend running on port " + PORT);
});
