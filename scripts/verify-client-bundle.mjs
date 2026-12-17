import fs from "node:fs"
import path from "node:path"

const staticDir = path.resolve(process.cwd(), ".next", "static")
if (!fs.existsSync(staticDir)) {
  console.error("Build output .next/static not found. Run npm run build first.")
  process.exit(1)
}

const forbiddenMarkers = [
  "SUPABASE_SERVICE_ROLE_KEY",
  "RESEND_API_KEY",
  "GROQ_API_KEY",
  "GROQ_API1",
  "GROQ_API2",
  "GROQ_API3",
  "GROQ_API4",
  "GROQ_API5",
  "GROQ_API6",
  "GROQ_API7",
  "SESSION_HMAC_SECRET",
  "service_role",
]

const hits = []

function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      walk(full)
    } else if (/\.(js|mjs|css|map)$/.test(entry.name)) {
      const content = fs.readFileSync(full, "utf8")
      for (const marker of forbiddenMarkers) {
        if (content.includes(marker)) {
          hits.push({ file: path.relative(process.cwd(), full), marker })
        }
      }
    }
  }
}

walk(staticDir)

if (hits.length > 0) {
  console.error("Control C4 FAILED: Found forbidden server secret references in client bundle:")
  for (const h of hits) {
    console.error(`  - ${h.file} contains ${h.marker}`)
  }
  process.exit(1)
}

console.log("Control C4 PASSED: Zero server secret identifiers found in .next/static client bundle.")
